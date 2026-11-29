import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs, summarize } from "../plugins/dev-harness/scripts/run-quiet.mjs";

const script = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "plugins", "dev-harness", "scripts", "run-quiet.mjs");

function run(args, extraEnv = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "run-quiet-test-"));
  const env = { ...process.env, RUN_QUIET_STATS_FILE: path.join(dir, "stats.jsonl"), RUN_QUIET_LOG_DIR: dir, ...extraEnv };
  const r = spawnSync(process.execPath, [script, ...args], { env, encoding: "utf8" });
  return { ...r, dir };
}

// A node one-liner as a shell command; JSON.stringify gives valid double-quoting on sh and cmd.
const nodeCmd = (code) => `"${process.execPath}" -e ${JSON.stringify(code)}`;

test("parseArgs reads flags and the command after --", () => {
  assert.deepEqual(parseArgs(["--tail", "5", "--label", "x", "--", "npm", "test"]), { tail: 5, label: "x", stats: false, command: "npm test" });
  assert.deepEqual(parseArgs(["--stats"]), { tail: 40, label: null, stats: true, command: "" });
});

test("parseArgs rejects unknown flags, a bad --tail and a missing --", () => {
  assert.throws(() => parseArgs(["--nope", "--", "x"]), /unknown option/);
  assert.throws(() => parseArgs(["--tail", "abc", "--", "x"]), /--tail/);
  assert.throws(() => parseArgs(["npm", "test"]), /--/);
});

test("failure keeps the raw tail even when no line matches the failure patterns", () => {
  const lines = ["compiling", "step 2", "Segmentation fault in worker 3"];
  const out = summarize({ ok: false, status: "exit=139", label: "build", secs: 1, lines, tail: 40, logPath: "/tmp/x.log" }).join("\n");
  assert.match(out, /✗ build exit=139/);
  assert.match(out, /Segmentation fault in worker 3/);
  assert.match(out, /full log: \/tmp\/x\.log/);
});

test("failure caps consecutive stack frames and drops node_modules frames", () => {
  const lines = ["Error: boom", "    at a (src/a.js:1)", "    at b (node_modules/x/b.js:2)", "    at c (src/c.js:3)", "    at d (src/d.js:4)", "    at e (src/e.js:5)"];
  const out = summarize({ ok: false, status: "exit=1", label: "t", secs: 0, lines, tail: 40, logPath: "l" }).join("\n");
  const relevant = out.split("--- last lines ---")[0];
  assert.match(relevant, /at a/);
  assert.doesNotMatch(relevant, /node_modules/);
  assert.doesNotMatch(relevant, /at e/);
});

test("success reports warnings instead of hiding them", () => {
  const lines = ["Compiled", "Warning: React version not specified", "warning  'x' is unused  no-unused-vars", "done"];
  const out = summarize({ ok: true, status: "", label: "lint", secs: 2, lines, tail: 40, logPath: "/tmp/l.log" }).join("\n");
  assert.match(out, /✓ lint \(2s\)/);
  assert.match(out, /2 warning lines/);
  assert.match(out, /React version not specified/);
  assert.match(out, /full log: \/tmp\/l\.log/);
});

test("clean success prints one line and no log path", () => {
  const out = summarize({ ok: true, status: "", label: "tsc", secs: 3, lines: ["ok"], tail: 40, logPath: "l" });
  assert.deepEqual(out, ["✓ tsc (3s)"]);
});

test("end to end: exit code is preserved, full log is written, stats are recorded", () => {
  const r = run(["--label", "boom", "--", nodeCmd("console.log('a'.repeat(50)); console.error('weird crash'); process.exit(3)")]);
  assert.equal(r.status, 3, r.stderr);
  assert.match(r.stdout, /✗ boom exit=3/);
  assert.match(r.stdout, /weird crash/);
  const logPath = r.stdout.match(/full log: (.+)/)[1].trim();
  assert.match(fs.readFileSync(logPath, "utf8"), /weird crash/);
  const stat = JSON.parse(fs.readFileSync(path.join(r.dir, "stats.jsonl"), "utf8").trim());
  assert.equal(stat.label, "boom");
  assert.equal(stat.ok, false);
  assert.ok(stat.rawChars > stat.shownChars || stat.rawChars > 0);

  const s = run(["--stats"], { RUN_QUIET_STATS_FILE: path.join(r.dir, "stats.jsonl") });
  assert.equal(s.status, 0, s.stderr);
  assert.match(s.stdout, /1 runs/);
  assert.match(s.stdout, /1 failed/);
});

test("end to end: a command that cannot start fails with a clear message", () => {
  const r = run(["--label", "missing", "--", "definitely-not-a-real-command-xyz"]);
  assert.notEqual(r.status, 0);
  assert.match(r.stdout, /✗ missing/);
});

test("end to end: two runs with the same label never share a log file", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "run-quiet-test-"));
  const logOf = (word) => run(["--label", "build", "--", nodeCmd(`console.log('${word}'); process.exit(1)`)], { RUN_QUIET_LOG_DIR: dir }).stdout.match(/full log: (.+)/)[1].trim();
  const first = logOf("alpha");
  const second = logOf("bravo");
  assert.notEqual(first, second);
  assert.match(fs.readFileSync(first, "utf8"), /alpha/);
});

test("failure keeps the file header above eslint-style line:column errors", () => {
  const filler = Array.from({ length: 30 }, (_, i) => `note ${i}`);
  const lines = ["/repo/app/page.tsx", "  3:1  warning  unused", "  9:5  error  bad thing", "C:\\repo\\hooks\\use-x.ts", "  14:5  error  other thing", ...filler];
  const out = summarize({ ok: false, status: "exit=1", label: "lint", secs: 1, lines, tail: 40, logPath: "l" }).join("\n");
  assert.match(out, /page\.tsx\n\s+9:5/);
  assert.match(out, /use-x\.ts\n\s+14:5/);
});

test("end to end: the CLI still runs when reached through a symlinked directory", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "run-quiet-test-"));
  const link = path.join(dir, "linked");
  // a junction needs no extra privileges on Windows; the type is ignored elsewhere
  fs.symlinkSync(path.dirname(script), link, "junction");
  const env = { ...process.env, RUN_QUIET_STATS_FILE: path.join(dir, "s.jsonl"), RUN_QUIET_LOG_DIR: dir };
  const r = spawnSync(process.execPath, [path.join(link, "run-quiet.mjs"), "--label", "linked", "--", nodeCmd("process.exit(5)")], { env, encoding: "utf8" });
  assert.equal(r.status, 5);
  assert.match(r.stdout, /✗ linked exit=5/);
});
