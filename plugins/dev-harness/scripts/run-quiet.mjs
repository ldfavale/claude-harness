#!/usr/bin/env node
// Runs a command and prints a compact result, to keep tool output (and tokens) small.
// Usage: node ~/.claude/harness/bin/run-quiet.mjs [--tail N] [--label name] -- <command...>
//        node ~/.claude/harness/bin/run-quiet.mjs --stats
// Success: "✓ label (12s)" plus detected counts; warning lines are counted and sampled, never hidden.
// Failure: "✗ label exit=1 (12s)", detected counts, the lines matching failure patterns, and the
// last raw lines whatever they say, so an unrecognized error format is still visible.
// --tail N caps each of those two blocks at N lines. Without it: 40 matching lines, and 15 raw lines
// (40 when nothing matched).
// Whenever the summary may not be enough, the full output is saved and its path printed. Logs live in
// ~/.claude/harness/logs and are pruned by age and count.
// Each run appends one line to a stats file, so the savings can be measured instead of assumed.
// Without --label, stats and log names record only the program name, never its arguments.
// When the same command (same text, same directory) fails again within 30 minutes of its last run,
// which also failed, the summary is replaced by the whole output (last 400 lines): the short form
// already proved not to be enough. If that same output (timings ignored) was already shown in full,
// one line says so instead of repeating it.
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const USAGE = "usage: run-quiet.mjs [--tail N] [--label name] -- <command>  |  run-quiet.mjs --stats\n  --tail N  max lines per output block (default: 40 matching lines, 15 raw; 40 raw if nothing matched)";
const SUMMARY_RE = /^(Tests|Test Suites|Snapshots):|^\s*\d+ (passed|failed|flaky|skipped)\b|Found \d+ errors?|\d+ problems? \(|error TS\d+|found \d+ vulnerabilit/i;
const FAIL_RE = /●|✕|✗|×|FAIL\b|error|Error:|expected|received|assert|panic|Traceback|exception/i;
const WARN_RE = /\bwarn(ing)?s?\b/i;
// "0 warnings", "no warnings", "warnings: 0": reports of no warnings, removed before testing WARN_RE
const NO_WARN_RE = /\b(0|no) warn(ing)?s?\b|\bwarn(ing)?s?\s*[:=]\s*0\b/gi;
const MATCH_TAIL = 40;
const RAW_TAIL = 15;
const LOG_LIMITS = { maxAgeDays: 7, maxFiles: 50 };
const LOG_NAME_RE = /-\d+-\d+\.log$/;
const STATS_MAX_BYTES = 1024 * 1024;
const REPEAT_WINDOW_MS = 30 * 60 * 1000;
const FULL_TAIL = 400;
// a line that is only a file path: eslint prints it once, above its line:column errors
const PATH_RE = /^(?:[A-Za-z]:)?[^:*?"<>|]*[\\/][^:*?"<>|\\/]+\.\w{1,5}$/;
const POSITION_RE = /^\s+\d+:\d+\s/;
// the end of one tool's report or the start of the next npm script: a file header stops applying
const SECTION_END_RE = /\d+ problems? \(|^> /;

export function parseArgs(argv) {
  const args = [...argv];
  const opts = { tail: null, label: null, stats: false, command: "" };
  while (args.length && args[0] !== "--") {
    const a = args.shift();
    if (a === "--tail") {
      const n = Number(args.shift());
      if (!Number.isInteger(n) || n < 1) throw new Error("--tail needs a positive integer");
      opts.tail = n;
    } else if (a === "--label") opts.label = args.shift() ?? null;
    else if (a === "--stats") opts.stats = true;
    else if (!a.startsWith("-")) throw new Error(`missing -- before the command (got "${a}")`);
    else throw new Error(`unknown option ${a}`);
  }
  if (opts.stats) return opts;
  if (args.shift() !== "--") throw new Error("missing -- before the command");
  opts.command = args.join(" ");
  if (!opts.command) throw new Error("missing command after --");
  return opts;
}

// The only part of a command that is safe to persist: arguments and env assignments may be secrets.
export function safeLabel(command) {
  const rest = command.replace(/^\s*(?:[A-Za-z_]\w*=(?:"[^"]*"|'[^']*'|\S*)(?:\s+|$))*/, "");
  const program = rest.match(/^(?:"([^"]*)"|'([^']*)'|(\S+))/);
  const name = program && (program[1] ?? program[2] ?? program[3]);
  return (name && name.split(/[\\/]/).pop()) || "command";
}

// Identifies a command run without storing it: a hash of the directory and the command text.
export function commandKey(command, cwd) {
  return createHash("sha256").update(`${cwd}\0${command}`).digest("hex").slice(0, 16);
}

// Durations, clock times and ISO timestamps change on every run; they are left out when comparing outputs.
const TIMING_RE = /\b\d+(?:\.\d+)?\s?(?:ms|s|sec|seconds?|min)\b|\b\d{1,2}:\d{2}:\d{2}(?:\.\d+)?\b|\b\d{4}-\d{2}-\d{2}T[\d:.]+Z?/g;

// Fingerprint of an output, to tell whether a rerun printed anything new. The output itself is not stored.
export function outputHash(text) {
  return createHash("sha256").update(text.replace(TIMING_RE, "#")).digest("hex").slice(0, 16);
}

// How much of a failing run to print: "summary" unless the latest run of this command also failed
// within windowMs; then "full", or "unchanged" when this exact output was already shown in full.
export function failureMode(rows, key, outHash, now = Date.now(), windowMs = REPEAT_WINDOW_MS) {
  const last = rows.findLast((r) => r.key === key);
  if (!last || last.ok !== false || now - Date.parse(last.t) > windowMs) return "summary";
  return last.fullHash === outHash ? "unchanged" : "full";
}

// Indices, in output order, of the lines matching failure patterns, capped to the last `limit`.
// A kept line:column error also keeps the file header it belongs to.
function relevantLines(lines, limit) {
  const matched = [];
  const headerOf = new Map();
  let frames = 0;
  let header = -1;
  lines.forEach((l, i) => {
    // at most 2 consecutive stack frames, no node_modules or node internals
    if (/^\s+at /.test(l)) {
      if (!/node_modules|node:internal/.test(l) && ++frames <= 2) matched.push(i);
      return;
    }
    frames = 0;
    if (PATH_RE.test(l)) header = i;
    else if (SECTION_END_RE.test(l)) header = -1;
    if (!FAIL_RE.test(l)) return;
    matched.push(i);
    if (header >= 0 && POSITION_RE.test(l)) headerOf.set(i, header);
  });
  const kept = new Set(matched.slice(-limit));
  for (const i of [...kept]) if (headerOf.has(i)) kept.add(headerOf.get(i));
  return new Set([...kept].sort((a, b) => a - b));
}

// Pure formatter: takes the cleaned output lines and returns the lines to print.
export function summarize({ ok, status, label, secs, lines, tail, logPath, mode = "summary" }) {
  const summary = lines.filter((l) => SUMMARY_RE.test(l));
  if (ok) {
    const out = [`✓ ${label} (${secs}s)`];
    for (const l of summary.filter((l) => !/error TS/.test(l)).slice(0, 5)) out.push("  " + l.trim());
    const warnings = lines.filter((l) => WARN_RE.test(l.replace(NO_WARN_RE, "")));
    if (warnings.length) {
      out.push(`  ${warnings.length} warning lines, e.g.:`);
      for (const l of warnings.slice(0, 3)) out.push("    " + l.trim().slice(0, 300));
      out.push(`  full log: ${logPath}`);
    }
    return out;
  }
  const out = [`✗ ${label} ${status} (${secs}s)`];
  for (const l of summary.slice(0, 8)) out.push("  " + l.trim());
  if (mode === "unchanged") {
    out.push("  same output as the previous run (timings ignored): the last change did not affect this failure");
    out.push(`  full log: ${logPath}`);
    return out;
  }
  if (mode === "full") {
    const full = lines.slice(-Math.max(tail ?? 0, FULL_TAIL));
    const count = full.length === lines.length ? `${lines.length} of ${lines.length}` : `last ${full.length} of ${lines.length}`;
    out.push(`  --- repeated failure: full output (${count} lines) ---`);
    for (const l of full) out.push("  " + l.slice(0, 300));
    out.push(`  full log: ${logPath}`);
    return out;
  }
  const shown = relevantLines(lines, tail ?? MATCH_TAIL);
  if (shown.size) {
    out.push("  --- relevant lines ---");
    for (const i of shown) out.push("  " + lines[i].slice(0, 300));
  }
  // always show the raw end of the output (minus lines already shown): the cause may match no pattern
  const rawLimit = tail ?? (shown.size ? RAW_TAIL : MATCH_TAIL);
  const rawTail = [];
  for (let i = Math.max(0, lines.length - rawLimit); i < lines.length; i++) if (!shown.has(i)) rawTail.push(lines[i]);
  if (rawTail.length) {
    out.push("  --- last lines ---");
    for (const l of rawTail) out.push("  " + l.slice(0, 300));
  }
  out.push(`  full log: ${logPath}`);
  return out;
}

// Deletes this tool's logs that are too old or beyond the newest maxFiles. Other files are left alone.
export function pruneLogs(dir, { maxAgeDays, maxFiles } = LOG_LIMITS) {
  const logs = [];
  for (const name of fs.readdirSync(dir)) {
    if (!LOG_NAME_RE.test(name)) continue;
    const file = path.join(dir, name);
    try {
      logs.push({ file, time: fs.statSync(file).mtimeMs });
    } catch {
      // removed by a parallel run
    }
  }
  const oldest = Date.now() - maxAgeDays * 86400000;
  logs.sort((a, b) => b.time - a.time);
  logs.forEach((log, i) => {
    if (i >= maxFiles || log.time < oldest) fs.rmSync(log.file, { force: true });
  });
}

// Once the stats file passes maxBytes, keeps the newest half of its rows.
export function trimStats(file, maxBytes = STATS_MAX_BYTES) {
  if (fs.statSync(file).size <= maxBytes) return;
  const rows = fs.readFileSync(file, "utf8").split("\n").filter(Boolean);
  const temp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(temp, rows.slice(Math.ceil(rows.length / 2)).join("\n") + "\n");
  fs.renameSync(temp, file);
}

function statsFile() {
  return process.env.RUN_QUIET_STATS_FILE || path.join(os.homedir(), ".claude", "harness", "stats.jsonl");
}

// The recorded runs that previous runs may read; empty when there are none yet or the file is unreadable.
function readRows() {
  try {
    return fs.readFileSync(statsFile(), "utf8").split("\n").filter(Boolean).map(parseRow).filter(Boolean);
  } catch {
    return [];
  }
}

function parseRow(line) {
  try {
    const row = JSON.parse(line);
    return Number.isFinite(row?.rawChars) && Number.isFinite(row?.shownChars) ? row : null;
  } catch {
    return null;
  }
}

function printStats() {
  let text;
  try {
    text = fs.readFileSync(statsFile(), "utf8");
  } catch (e) {
    if (e.code === "ENOENT") return console.log("no stats recorded yet");
    console.error(`run-quiet: could not read stats: ${e.message}`);
    process.exit(1);
  }
  const parsed = text.split("\n").filter(Boolean).map(parseRow);
  const rows = parsed.filter(Boolean);
  const raw = rows.reduce((s, r) => s + r.rawChars, 0);
  const shown = rows.reduce((s, r) => s + r.shownChars, 0);
  const failed = rows.filter((r) => !r.ok).length;
  console.log(`${rows.length} runs, ${failed} failed, since ${rows[0]?.t ?? "-"}`);
  console.log(`output: ${raw} chars raw -> ${shown} shown (~${Math.round((raw - shown) / 4)} tokens avoided, estimate at 4 chars/token)`);
  console.log("not counted: reruns without the wrapper and full-log reads, which give part of the savings back");
  if (parsed.length > rows.length) console.log(`${parsed.length - rows.length} unreadable lines skipped`);
}

function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (e) {
    console.error(`run-quiet: ${e.message}\n${USAGE}`);
    process.exit(64);
  }
  if (opts.stats) return printStats();

  // the printed label may show the command (it is already in the transcript); the persisted one may not
  const label = opts.label ?? (opts.command.length > 60 ? opts.command.slice(0, 57) + "..." : opts.command);
  const storedLabel = opts.label ?? safeLabel(opts.command);
  const key = commandKey(opts.command, process.cwd());
  const logDir = process.env.RUN_QUIET_LOG_DIR || path.join(os.homedir(), ".claude", "harness", "logs");
  const slug = storedLabel.replace(/[^a-z0-9_-]+/gi, "-").slice(0, 40) || "run";
  const logPath = path.join(logDir, `${slug}-${Date.now()}-${process.pid}.log`);
  const start = Date.now();
  let out = "";
  let finished = false;

  const finish = (ok, status) => {
    if (finished) return;
    finished = true;
    const secs = Math.round((Date.now() - start) / 1000);
    // eslint-disable-next-line no-control-regex
    const clean = out.replace(/\x1b\[[0-9;]*[A-Za-z]/g, "");
    const lines = clean.split(/\r?\n/).filter((l) => l.trim());
    const outHash = outputHash(clean);
    const mode = ok ? "summary" : failureMode(readRows(), key, outHash);
    const printed = summarize({ ok, status, label, secs, lines, tail: opts.tail, logPath, mode }).join("\n");
    // a log is written only when the summary points to it
    if (printed.endsWith(`full log: ${logPath}`)) {
      try {
        fs.mkdirSync(logDir, { recursive: true, mode: 0o700 });
        fs.writeFileSync(logPath, clean, { mode: 0o600 });
      } catch (e) {
        process.stderr.write(`run-quiet: could not save the full log: ${e.message}\n`);
      }
    }
    console.log(printed);
    try {
      pruneLogs(logDir);
    } catch {
      // nothing to prune yet; pruning never changes the result
    }
    try {
      fs.mkdirSync(path.dirname(statsFile()), { recursive: true });
      // fullHash: the output this command has already shown in full, so an identical rerun prints one line
      const fullHash = mode === "summary" ? undefined : outHash;
      const row = { t: new Date().toISOString(), label: storedLabel, key, fullHash, ok, secs, rawChars: clean.length, shownChars: printed.length };
      fs.appendFileSync(statsFile(), JSON.stringify(row) + "\n");
      trimStats(statsFile());
    } catch {
      // stats are best effort and never change the result
    }
  };

  const child = spawn(opts.command, { shell: true, env: { ...process.env, CI: "1", FORCE_COLOR: "0" } });
  child.stdout.on("data", (d) => (out += d));
  child.stderr.on("data", (d) => (out += d));
  child.on("error", (e) => {
    out += `\nrun-quiet: could not start the command: ${e.message}\n`;
    finish(false, "start-error");
    process.exit(127);
  });
  child.on("close", (code, signal) => {
    const ok = code === 0;
    finish(ok, signal ? `signal=${signal}` : `exit=${code}`);
    process.exit(ok ? 0 : code || 1);
  });
}

// Node loads the main module by its real path, so argv[1] must be resolved through symlinks too.
// Without this, a symlinked ~/.claude would skip main() and exit 0 without doing anything.
function isMainModule() {
  if (!process.argv[1]) return false;
  try {
    return fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isMainModule()) main();
