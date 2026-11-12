#!/usr/bin/env node
// Runs a command and prints a compact result, to keep tool output (and tokens) small.
// Usage: node ~/.claude/harness/bin/run-quiet.mjs [--tail N] [--label name] -- <command...>
// Output: "✓ label (12s)" on success; on failure "✗ label exit=1 (12s)", the summary lines
// it can detect (jest/playwright/tsc/eslint counts) and the last N relevant lines (default 40).
import { spawn } from "node:child_process";

const args = process.argv.slice(2);
let tail = 40;
let label = null;
while (args.length && args[0] !== "--") {
  const a = args.shift();
  if (a === "--tail") tail = Number(args.shift());
  else if (a === "--label") label = args.shift();
}
args.shift(); // "--"
const command = args.join(" ");
if (!command) {
  console.error("usage: run-quiet.mjs [--tail N] [--label name] -- <command>");
  process.exit(64);
}
label ??= command.length > 60 ? command.slice(0, 57) + "..." : command;

const start = Date.now();
const child = spawn(command, { shell: true, env: { ...process.env, CI: "1", FORCE_COLOR: "0" } });
let out = "";
child.stdout.on("data", (d) => (out += d));
child.stderr.on("data", (d) => (out += d));
child.on("close", (code) => {
  const secs = Math.round((Date.now() - start) / 1000);
  // eslint-disable-next-line no-control-regex
  const lines = out.replace(/\x1b\[[0-9;]*m/g, "").split(/\r?\n/).filter((l) => l.trim());
  const summary = lines.filter((l) =>
    /^(Tests|Test Suites|Snapshots):|^\s*\d+ (passed|failed|flaky|skipped)\b|Found \d+ errors?|\d+ problems? \(|error TS\d+|found \d+ vulnerabilit/i.test(l)
  );
  if (code === 0) {
    console.log(`✓ ${label} (${secs}s)`);
    for (const l of summary.filter((l) => !/error TS/.test(l)).slice(0, 5)) console.log("  " + l.trim());
    process.exit(0);
  }
  console.log(`✗ ${label} exit=${code} (${secs}s)`);
  // keep failure lines; keep at most 2 consecutive stack frames, skip node_modules frames
  let frames = 0;
  const failing = lines.filter((l) => {
    if (/^\s+at /.test(l)) {
      if (/node_modules|node:internal/.test(l) || ++frames > 2) return false;
      return true;
    }
    frames = 0;
    return /●|✕|FAIL\b|error|Error:|expected|received|assert/i.test(l);
  });
  const shown = (failing.length ? failing : lines).slice(-tail);
  for (const l of summary.slice(0, 8)) console.log("  " + l.trim());
  console.log("  --- last relevant lines ---");
  for (const l of shown) console.log("  " + l.slice(0, 300));
  process.exit(code ?? 1);
});
