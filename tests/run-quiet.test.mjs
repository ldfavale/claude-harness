import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs, summarize, safeLabel, pruneLogs, trimStats, commandKey, failureMode, outputHash } from "../plugins/dev-harness/scripts/run-quiet.mjs";

const script = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "plugins", "dev-harness", "scripts", "run-quiet.mjs");
const tempDir = (name) => fs.mkdtempSync(path.join(os.tmpdir(), `run-quiet-${name}-`));

function run(args, extraEnv = {}) {
  const dir = tempDir("test");
  const env = { ...process.env, RUN_QUIET_STATS_FILE: path.join(dir, "stats.jsonl"), RUN_QUIET_LOG_DIR: dir, ...extraEnv };
  const r = spawnSync(process.execPath, [script, ...args], { env, encoding: "utf8" });
  return { ...r, dir };
}

// A node one-liner as a shell command; JSON.stringify gives valid double-quoting on sh and cmd.
const nodeCmd = (code) => `"${process.execPath}" -e ${JSON.stringify(code)}`;
const logPathOf = (r) => r.stdout.match(/full log: (.+)/)[1].trim();
const readStat = (r) => JSON.parse(fs.readFileSync(path.join(r.dir, "stats.jsonl"), "utf8").trim());
const failure = (lines, tail = null) => summarize({ ok: false, status: "exit=1", label: "t", secs: 0, lines, tail, logPath: "l" }).join("\n");
const success = (lines) => summarize({ ok: true, status: "", label: "w", secs: 0, lines, tail: null, logPath: "l" });
const numbered = (n) => Array.from({ length: n }, (_, i) => `row-${i};`);
const beforeRawTail = (out) => out.split("--- last lines ---")[0];

test("parseArgs reads flags and the command after --", () => {
  assert.deepEqual(parseArgs(["--tail", "5", "--label", "x", "--", "npm", "test"]), { tail: 5, label: "x", stats: false, command: "npm test" });
  assert.deepEqual(parseArgs(["--stats"]), { tail: null, label: null, stats: true, command: "" });
});

test("parseArgs rejects unknown flags, a bad --tail and a missing --", () => {
  assert.throws(() => parseArgs(["--nope", "--", "x"]), /unknown option/);
  assert.throws(() => parseArgs(["--tail", "abc", "--", "x"]), /--tail/);
  assert.throws(() => parseArgs(["npm", "test"]), /--/);
});

test("failure keeps the raw tail even when no line matches the failure patterns", () => {
  const out = failure(["compiling", "step 2", "Segmentation fault in worker 3"]);
  assert.match(out, /✗ t exit=1/);
  assert.match(out, /Segmentation fault in worker 3/);
  assert.match(out, /full log: l/);
});

test("--tail controls the raw tail; without it 40 lines when nothing matches and 15 otherwise", () => {
  const count = (out) => out.split("\n").filter((l) => /row-\d+;/.test(l)).length;
  assert.equal(count(failure(numbered(100))), 40);
  assert.equal(count(failure(numbered(100), 60)), 60);
  assert.equal(count(failure(numbered(100), 5)), 5);
  assert.equal(count(failure(["Error: x", ...numbered(100)])), 15);
  assert.equal(count(failure(["Error: x", ...numbered(100)], 60)), 60);
});

test("failure caps consecutive stack frames and drops node_modules frames", () => {
  const lines = ["Error: boom", "    at a (src/a.js:1)", "    at b (node_modules/x/b.js:2)", "    at c (src/c.js:3)", "    at d (src/d.js:4)", "    at e (src/e.js:5)"];
  const relevant = beforeRawTail(failure(lines));
  assert.match(relevant, /at a/);
  assert.doesNotMatch(relevant, /node_modules/);
  assert.doesNotMatch(relevant, /at e/);
});

test("failure keeps the file header above eslint-style line:column errors", () => {
  const lines = ["/repo/app/page.tsx", "  3:1  warning  unused", "  9:5  error  bad thing", "C:\\repo\\hooks\\use-x.ts", "  14:5  error  other thing", ...numbered(30)];
  const out = failure(lines);
  assert.match(out, /page\.tsx\n\s+9:5/);
  assert.match(out, /use-x\.ts\n\s+14:5/);
});

test("relevant lines keep source order and the file header survives truncation", () => {
  const out = beforeRawTail(failure(["src/a.ts", "Error: first", "  9:5  error  bad", ...numbered(20)]));
  assert.ok(out.indexOf("src/a.ts") < out.indexOf("Error: first"), out);
  const cut = failure(["src/b.ts", "  1:1  error  one", "  2:2  error  two", "  3:3  error  three", ...numbered(20)], 1);
  assert.match(beforeRawTail(cut), /src\/b\.ts\n\s+3:3/);
});

test("a file header does not leak past the end of a tool's output", () => {
  const out = failure(["src/old.ts", "✖ 1 problem (0 errors, 1 warning)", "> app@1.0.0 other", "  7:7  error  unrelated", ...numbered(20)]);
  assert.doesNotMatch(beforeRawTail(out), /old\.ts/);
});

test("a large failing log is summarized quickly", () => {
  const lines = Array.from({ length: 200000 }, (_, i) => `error ${i}`);
  const start = Date.now();
  failure(lines);
  assert.ok(Date.now() - start < 3000, `took ${Date.now() - start}ms`);
});

test("success reports warnings instead of hiding them", () => {
  const out = success(["Compiled", "Warning: React version not specified", "warning  'x' is unused  no-unused-vars", "done"]).join("\n");
  assert.match(out, /✓ w \(0s\)/);
  assert.match(out, /2 warning lines/);
  assert.match(out, /React version not specified/);
  assert.match(out, /full log: l/);
});

test("zero-warning summaries are not counted as warnings", () => {
  assert.deepEqual(success(["0 warnings", "Done with no warnings", "warnings: 0", "Warnings=0, errors=0"]), ["✓ w (0s)"]);
  assert.match(success(["10 warnings", "0 errors, 2 warnings"]).join("\n"), /2 warning lines/);
});

test("clean success prints one line and no log path", () => {
  assert.deepEqual(success(["ok"]), ["✓ w (0s)"]);
});

test("safeLabel keeps only the program name, never arguments or assignments", () => {
  assert.equal(safeLabel("npm run build"), "npm");
  assert.equal(safeLabel("TOKEN=abc123 API_KEY='x y' npx deploy --key=zzz"), "npx");
  assert.equal(safeLabel('"C:\\Program Files\\nodejs\\node.exe" -e secret'), "node.exe");
  assert.equal(safeLabel("TOKEN=abc123"), "command");
});

test("end to end: exit code is preserved, full log is written, stats are recorded", () => {
  const r = run(["--label", "boom", "--", nodeCmd("console.log('a'.repeat(50)); console.error('weird crash'); process.exit(3)")]);
  assert.equal(r.status, 3, r.stderr);
  assert.match(r.stdout, /✗ boom exit=3/);
  assert.match(r.stdout, /weird crash/);
  assert.match(fs.readFileSync(logPathOf(r), "utf8"), /weird crash/);
  const stat = readStat(r);
  assert.equal(stat.label, "boom");
  assert.equal(stat.ok, false);

  const s = run(["--stats"], { RUN_QUIET_STATS_FILE: path.join(r.dir, "stats.jsonl") });
  assert.equal(s.status, 0, s.stderr);
  assert.match(s.stdout, /1 runs/);
  assert.match(s.stdout, /1 failed/);
});

test("end to end: recorded savings match the real output sizes", () => {
  const r = run(["--label", "big", "--", nodeCmd("process.stdout.write('x'.repeat(5000))")]);
  const stat = readStat(r);
  assert.equal(stat.rawChars, 5000);
  assert.equal(stat.shownChars, r.stdout.trimEnd().length);
});

test("end to end: without --label no argument reaches the stats file or the log name", () => {
  // short on purpose: a long command would be truncated before the secret and pass by accident
  const r = run(["--", 'node -e "process.exit(1)" sk-secret-123']);
  assert.equal(r.status, 1);
  assert.doesNotMatch(fs.readFileSync(path.join(r.dir, "stats.jsonl"), "utf8"), /sk-secret/);
  assert.ok(!fs.readdirSync(r.dir).some((f) => f.includes("secret")));
});

test("end to end: a clean success leaves no log behind", () => {
  const r = run(["--label", "clean", "--", nodeCmd("console.log('fine')")]);
  assert.equal(r.status, 0, r.stdout);
  assert.deepEqual(fs.readdirSync(r.dir).filter((f) => f.endsWith(".log")), []);
});

test("end to end: logs default to a private folder under the home directory", () => {
  const home = tempDir("home");
  const r = run(["--label", "h", "--", nodeCmd("process.exit(1)")], { HOME: home, USERPROFILE: home, RUN_QUIET_LOG_DIR: "" });
  assert.equal(path.dirname(logPathOf(r)), path.join(home, ".claude", "harness", "logs"));
});

test("end to end: a command that cannot start fails with a clear message", () => {
  const r = run(["--label", "missing", "--", "definitely-not-a-real-command-xyz"]);
  assert.notEqual(r.status, 0);
  assert.match(r.stdout, /✗ missing/);
});

test("end to end: two runs with the same label never share a log file", () => {
  const dir = tempDir("same");
  const logOf = (word) => logPathOf(run(["--label", "build", "--", nodeCmd(`console.log('${word}'); process.exit(1)`)], { RUN_QUIET_LOG_DIR: dir }));
  const first = logOf("alpha");
  const second = logOf("bravo");
  assert.notEqual(first, second);
  assert.match(fs.readFileSync(first, "utf8"), /alpha/);
});

test("end to end: the CLI still runs when reached through a symlinked directory", () => {
  const dir = tempDir("link");
  const link = path.join(dir, "linked");
  // a junction needs no extra privileges on Windows; the type is ignored elsewhere
  fs.symlinkSync(path.dirname(script), link, "junction");
  const env = { ...process.env, RUN_QUIET_STATS_FILE: path.join(dir, "s.jsonl"), RUN_QUIET_LOG_DIR: dir };
  const r = spawnSync(process.execPath, [path.join(link, "run-quiet.mjs"), "--label", "linked", "--", nodeCmd("process.exit(5)")], { env, encoding: "utf8" });
  assert.equal(r.status, 5);
  assert.match(r.stdout, /✗ linked exit=5/);
});

test("pruneLogs removes old and excess run logs and nothing else", () => {
  const dir = tempDir("prune");
  const make = (name, daysOld) => {
    const p = path.join(dir, name);
    fs.writeFileSync(p, "x");
    const t = new Date(Date.now() - daysOld * 86400000);
    fs.utimesSync(p, t, t);
  };
  make("old-1-1.log", 8);
  make("notes.log", 30);
  for (let i = 0; i < 5; i++) make(`new-${100 + i}-1.log`, (5 - i) / 100);
  pruneLogs(dir, { maxAgeDays: 7, maxFiles: 3 });
  assert.deepEqual(fs.readdirSync(dir).sort(), ["new-102-1.log", "new-103-1.log", "new-104-1.log", "notes.log"]);
});

test("--stats skips unreadable rows and says how many", () => {
  const file = path.join(tempDir("stats"), "s.jsonl");
  const row = JSON.stringify({ t: "2026-01-01", label: "a", ok: false, secs: 1, rawChars: 4000, shownChars: 400 });
  fs.writeFileSync(file, [row, '{"t":"trunc', "{}", "null", row, ""].join("\n"));
  const r = run(["--stats"], { RUN_QUIET_STATS_FILE: file });
  assert.match(r.stdout, /2 runs, 2 failed/);
  assert.match(r.stdout, /8000 chars raw -> 800 shown \(~1800 tokens/);
  assert.match(r.stdout, /3 unreadable lines skipped/);
});

test("--stats tells a missing file apart from one it cannot read", () => {
  const dir = tempDir("stats");
  assert.match(run(["--stats"], { RUN_QUIET_STATS_FILE: path.join(dir, "none") }).stdout, /no stats recorded yet/);
  const r = run(["--stats"], { RUN_QUIET_STATS_FILE: dir });
  assert.match(r.stderr, /could not read stats/);
  assert.equal(r.status, 1);
});

test("trimStats keeps the newest whole rows once the file is too big", () => {
  const file = path.join(tempDir("trim"), "s.jsonl");
  fs.writeFileSync(file, Array.from({ length: 100 }, (_, i) => JSON.stringify({ i })).join("\n") + "\n");
  trimStats(file, 100);
  const kept = fs.readFileSync(file, "utf8").trim().split("\n").map((l) => JSON.parse(l).i);
  assert.equal(kept.length, 50);
  assert.equal(kept.at(-1), 99);
});

test("a repeated failure shows the whole output unfiltered, capped at the last 400 lines", () => {
  const lines = ["Error: boom", ...numbered(100)];
  const out = summarize({ ok: false, status: "exit=1", label: "t", secs: 0, lines, tail: null, logPath: "l", mode: "full" }).join("\n");
  assert.match(out, /repeated failure: full output \(101 of 101 lines\)/);
  assert.equal(out.split("\n").filter((l) => /row-\d+;/.test(l)).length, 100);
  assert.doesNotMatch(out, /--- relevant lines ---/);
  assert.match(out, /full log: l/);
  const big = summarize({ ok: false, status: "exit=1", label: "t", secs: 0, lines: numbered(1000), tail: null, logPath: "l", mode: "full" }).join("\n");
  assert.match(big, /last 400 of 1000 lines/);
  assert.match(big, /row-999;/);
  assert.doesNotMatch(big, /row-599;/);
});

test("commandKey is a short hash that depends on command and directory and hides both", () => {
  const k = commandKey("npm test --token=sk-1", "/repo");
  assert.match(k, /^[0-9a-f]{16}$/);
  assert.equal(k, commandKey("npm test --token=sk-1", "/repo"));
  assert.notEqual(k, commandKey("npm test --token=sk-1", "/other"));
  assert.notEqual(k, commandKey("npm run lint", "/repo"));
});

test("failureMode looks only at the last run of the same command within the window", () => {
  const now = Date.parse("2026-01-01T12:00:00Z");
  const at = (min) => new Date(now - min * 60000).toISOString();
  const row = (key, ok, min, fullHash) => ({ key, ok, t: at(min), fullHash });
  assert.equal(failureMode([row("a", false, 5)], "a", "h1", now), "full");
  assert.equal(failureMode([row("a", false, 5), row("b", false, 1)], "a", "h1", now), "full");
  assert.equal(failureMode([row("a", false, 9), row("a", true, 5)], "a", "h1", now), "summary");
  assert.equal(failureMode([row("a", false, 31)], "a", "h1", now), "summary");
  assert.equal(failureMode([row("b", false, 1)], "a", "h1", now), "summary");
  assert.equal(failureMode([], "a", "h1", now), "summary");
});

test("failureMode says unchanged only when this exact output was already shown in full", () => {
  const now = Date.parse("2026-01-01T12:00:00Z");
  const t = new Date(now - 60000).toISOString();
  assert.equal(failureMode([{ key: "a", ok: false, t, fullHash: "h1" }], "a", "h1", now), "unchanged");
  assert.equal(failureMode([{ key: "a", ok: false, t, fullHash: "h1" }], "a", "h2", now), "full");
});

test("outputHash ignores timings and clock times but not counts or messages", () => {
  assert.equal(outputHash("Done in 3.2s\nTime: 812 ms\nat 10:21:33"), outputHash("Done in 4.1s\nTime: 95 ms\nat 11:02:09"));
  assert.notEqual(outputHash("3 errors"), outputHash("2 errors"));
  assert.notEqual(outputHash("  9:5  error  bad"), outputHash("  10:5  error  bad"));
});

test("an unchanged repeated failure prints one line instead of the output", () => {
  const out = summarize({ ok: false, status: "exit=1", label: "t", secs: 0, lines: ["Error: boom", ...numbered(50)], tail: null, logPath: "l", mode: "unchanged" }).join("\n");
  assert.match(out, /Same output as the previous failing run \(timings ignored\); not repeated\.$/m);
  assert.doesNotMatch(out, /row-\d+;/);
  // states only what the tool knows: no claim about whether or how the code changed
  assert.doesNotMatch(out, /change|effect|fix/i);
  assert.match(out, /full log: l/);
});

test("end to end: the second consecutive failure of a command prints its full output", () => {
  const dir = tempDir("repeat");
  const env = { RUN_QUIET_STATS_FILE: path.join(dir, "s.jsonl"), RUN_QUIET_LOG_DIR: dir };
  const cmd = nodeCmd("for (let i = 0; i < 60; i++) console.log('row-' + i + ';'); process.exit(2)");
  const first = run(["--label", "t", "--", cmd], env);
  assert.doesNotMatch(first.stdout, /repeated failure/);
  const second = run(["--label", "t", "--", cmd], env);
  assert.equal(second.status, 2);
  assert.match(second.stdout, /repeated failure: full output \(60 of 60 lines\)/);
  assert.match(second.stdout, /row-0;/);
  assert.match(fs.readFileSync(env.RUN_QUIET_STATS_FILE, "utf8"), /"key":"[0-9a-f]{16}"/);
  const third = run(["--label", "t", "--", cmd], env);
  assert.equal(third.status, 2);
  assert.match(third.stdout, /Same output as the previous failing run/);
  assert.doesNotMatch(third.stdout, /row-0;/);
  assert.match(run(["--label", "t", "--", cmd], env).stdout, /Same output as the previous failing run/);
});

test("end to end: a repeated failure whose output changed is shown in full again", () => {
  const dir = tempDir("repeat");
  const env = { RUN_QUIET_STATS_FILE: path.join(dir, "s.jsonl"), RUN_QUIET_LOG_DIR: dir };
  // prints a different message once the flag file exists, with the same command text
  const flag = path.join(dir, "changed");
  const cmd = nodeCmd(`console.log(require('fs').existsSync(${JSON.stringify(flag)}) ? 'Error: second cause' : 'Error: first cause'); process.exit(1)`);
  run(["--", cmd], env);
  run(["--", cmd], env);
  assert.match(run(["--", cmd], env).stdout, /Same output as the previous failing run/);
  fs.writeFileSync(flag, "");
  const changed = run(["--", cmd], env);
  assert.match(changed.stdout, /repeated failure: full output/);
  assert.match(changed.stdout, /second cause/);
});

test("end to end: another command in between does not reset the count; a success of the same command does", () => {
  const dir = tempDir("repeat");
  const env = { RUN_QUIET_STATS_FILE: path.join(dir, "s.jsonl"), RUN_QUIET_LOG_DIR: dir };
  // the same command fails or passes depending on a flag file, so its key stays the same
  const flag = path.join(dir, "pass");
  const cmd = nodeCmd(`process.exit(require('fs').existsSync(${JSON.stringify(flag)}) ? 0 : 1)`);
  run(["--", cmd], env);
  assert.doesNotMatch(run(["--", nodeCmd("process.exit(3)")], env).stdout, /repeated failure/);
  assert.match(run(["--", cmd], env).stdout, /repeated failure/);
  fs.writeFileSync(flag, "");
  assert.equal(run(["--", cmd], env).status, 0);
  fs.rmSync(flag);
  assert.doesNotMatch(run(["--", cmd], env).stdout, /repeated failure/);
});
