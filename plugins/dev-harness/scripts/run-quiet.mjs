#!/usr/bin/env node
// Runs a command and prints a compact result, to keep tool output (and tokens) small.
// Usage: node ~/.claude/harness/bin/run-quiet.mjs [--tail N] [--label name] -- <command...>
//        node ~/.claude/harness/bin/run-quiet.mjs --stats
// Success: "✓ label (12s)" plus detected counts; warning lines are counted and sampled, never hidden.
// Failure: "✗ label exit=1 (12s)", detected counts, the lines matching failure patterns, and the
// last raw lines whatever they say, so an unrecognized error format is still visible.
// The full output is always saved; its path is printed whenever something is worth reading.
// Each run appends one line to a stats file, so the savings can be measured instead of assumed.
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const USAGE = "usage: run-quiet.mjs [--tail N] [--label name] -- <command>  |  run-quiet.mjs --stats";
const SUMMARY_RE = /^(Tests|Test Suites|Snapshots):|^\s*\d+ (passed|failed|flaky|skipped)\b|Found \d+ errors?|\d+ problems? \(|error TS\d+|found \d+ vulnerabilit/i;
const FAIL_RE = /●|✕|✗|×|FAIL\b|error|Error:|expected|received|assert|panic|Traceback|exception/i;
const WARN_RE = /\bwarn(ing)?s?\b/i;
const RAW_TAIL = 15;
// a line that is only a file path: eslint prints it once, above its line:column errors
const PATH_RE = /^(?:[A-Za-z]:)?[^:*?"<>|]*[\\/][^:*?"<>|\\/]+\.\w{1,5}$/;

export function parseArgs(argv) {
  const args = [...argv];
  const opts = { tail: 40, label: null, stats: false, command: "" };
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

// Pure formatter: takes the cleaned output lines and returns the lines to print.
export function summarize({ ok, status, label, secs, lines, tail, logPath }) {
  const summary = lines.filter((l) => SUMMARY_RE.test(l));
  if (ok) {
    const out = [`✓ ${label} (${secs}s)`];
    for (const l of summary.filter((l) => !/error TS/.test(l)).slice(0, 5)) out.push("  " + l.trim());
    const warnings = lines.filter((l) => WARN_RE.test(l));
    if (warnings.length) {
      out.push(`  ${warnings.length} warning lines, e.g.:`);
      for (const l of warnings.slice(0, 3)) out.push("    " + l.trim().slice(0, 300));
      out.push(`  full log: ${logPath}`);
    }
    return out;
  }
  const out = [`✗ ${label} ${status} (${secs}s)`];
  for (const l of summary.slice(0, 8)) out.push("  " + l.trim());
  // keep failure lines; at most 2 consecutive stack frames, no node_modules or node internals
  let frames = 0;
  let header = -1;
  const relevant = [];
  lines.forEach((l, i) => {
    if (/^\s+at /.test(l)) {
      if (/node_modules|node:internal/.test(l) || ++frames > 2) return;
      relevant.push(i);
      return;
    }
    frames = 0;
    if (PATH_RE.test(l)) header = i;
    if (!FAIL_RE.test(l)) return;
    if (header >= 0 && /^\s+\d+:\d+\s/.test(l)) {
      if (!relevant.includes(header)) relevant.push(header);
    }
    if (!relevant.includes(i)) relevant.push(i);
  });
  const shown = new Set(relevant.slice(-tail));
  if (shown.size) {
    out.push("  --- relevant lines ---");
    for (const i of shown) out.push("  " + lines[i].slice(0, 300));
  }
  // always show the raw end of the output (minus lines already shown): the cause may match no pattern
  const rawTail = [];
  for (let i = Math.max(0, lines.length - RAW_TAIL); i < lines.length; i++) if (!shown.has(i)) rawTail.push(lines[i]);
  if (rawTail.length) {
    out.push("  --- last lines ---");
    for (const l of rawTail) out.push("  " + l.slice(0, 300));
  }
  out.push(`  full log: ${logPath}`);
  return out;
}

function statsFile() {
  return process.env.RUN_QUIET_STATS_FILE || path.join(os.homedir(), ".claude", "harness", "stats.jsonl");
}

function printStats() {
  let rows;
  try {
    rows = fs.readFileSync(statsFile(), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
  } catch {
    console.log("no stats recorded yet");
    return;
  }
  const raw = rows.reduce((s, r) => s + r.rawChars, 0);
  const shown = rows.reduce((s, r) => s + r.shownChars, 0);
  const failed = rows.filter((r) => !r.ok).length;
  console.log(`${rows.length} runs, ${failed} failed, since ${rows[0]?.t ?? "-"}`);
  console.log(`output: ${raw} chars raw -> ${shown} shown (~${Math.round((raw - shown) / 4)} tokens avoided, estimate at 4 chars/token)`);
  console.log("not counted: reruns without the wrapper and full-log reads, which give part of the savings back");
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

  const label = opts.label ?? (opts.command.length > 60 ? opts.command.slice(0, 57) + "..." : opts.command);
  const logDir = process.env.RUN_QUIET_LOG_DIR || path.join(os.tmpdir(), "run-quiet");
  const slug = label.replace(/[^a-z0-9_-]+/gi, "-").slice(0, 40) || "run";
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
    try {
      fs.mkdirSync(logDir, { recursive: true });
      fs.writeFileSync(logPath, clean, { mode: 0o600 });
    } catch (e) {
      process.stderr.write(`run-quiet: could not save the full log: ${e.message}\n`);
    }
    const lines = clean.split(/\r?\n/).filter((l) => l.trim());
    const printed = summarize({ ok, status, label, secs, lines, tail: opts.tail, logPath }).join("\n");
    console.log(printed);
    try {
      fs.mkdirSync(path.dirname(statsFile()), { recursive: true });
      const row = { t: new Date().toISOString(), label, ok, secs, rawChars: clean.length, shownChars: printed.length };
      fs.appendFileSync(statsFile(), JSON.stringify(row) + "\n");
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
