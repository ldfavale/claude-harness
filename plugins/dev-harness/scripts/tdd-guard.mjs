#!/usr/bin/env node
// TDD guard: while <project>/.claude/tdd-lock.json exists, the agent cannot edit the
// frozen test files listed in it, nor modify/delete the lock itself.
//
// Hook usage (PreToolUse, matcher Edit|Write|MultiEdit|NotebookEdit|Bash): reads the hook JSON on stdin,
// exits 2 with a reason on stderr to block, 0 to allow.
// Lock format: { "frozen": ["src/__tests__/foo.test.ts", "e2e/foo.spec.ts"], "spec": "specs/x.md" }
// User commands (run them yourself with `! node ~/.claude/harness/bin/tdd-guard.mjs <cmd>`):
//   unlock   remove the lock (end of /implement, or to let the agent fix a wrong test)
//   status   show the lock
import fs from "node:fs";
import path from "node:path";

const LOCK_REL = path.join(".claude", "tdd-lock.json");
const norm = (p) => path.resolve(p).replace(/\\/g, "/").toLowerCase();

const cmd = process.argv[2];
if (cmd === "unlock" || cmd === "status") {
  const lock = path.join(process.cwd(), LOCK_REL);
  if (!fs.existsSync(lock)) {
    console.log("No TDD lock in " + process.cwd());
  } else if (cmd === "status") {
    console.log(fs.readFileSync(lock, "utf8"));
  } else {
    fs.unlinkSync(lock);
    console.log("TDD lock removed.");
  }
  process.exit(0);
}

let raw = "";
process.stdin.on("data", (c) => (raw += c));
process.stdin.on("end", () => {
  let input;
  try {
    input = JSON.parse(raw);
  } catch {
    process.exit(0);
  }
  const root = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
  const lockPath = path.join(root, LOCK_REL);
  if (!fs.existsSync(lockPath)) process.exit(0); // no lock: anything goes (creating it is allowed)

  let frozen = [];
  try {
    frozen = JSON.parse(fs.readFileSync(lockPath, "utf8")).frozen || [];
  } catch {
    /* corrupt lock still protects itself */
  }
  const protectedAbs = [lockPath, ...frozen.map((f) => path.resolve(root, f))].map(norm);

  const block = (what) => {
    process.stderr.write(
      `TDD guard: ${what} is frozen (tests written before the implementation). ` +
        `Do not change tests to make them pass. If a test is genuinely wrong, STOP and explain why to the user; ` +
        `only the user can unlock with: ! node ~/.claude/harness/bin/tdd-guard.mjs unlock`
    );
    process.exit(2);
  };

  const ti = input.tool_input || {};
  if (input.tool_name === "Bash") {
    const c = String(ti.command || "").replace(/\\/g, "/").toLowerCase();
    if (c.includes("tdd-lock")) block("the TDD lock file");
    for (const f of frozen) {
      const rel = f.replace(/\\/g, "/").toLowerCase();
      const base = path.basename(rel);
      if (!c.includes(base)) continue;
      // only block commands that could write/move/delete; reads (cat, jest, git diff, 2>&1) are fine
      const esc = base.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const redirect = new RegExp(`>>?\\s*["']?[^\\s"']*${esc}`).test(c);
      const writer = /(^|[\s;&|(])(rm|mv|cp|tee|truncate|sed\s+-i|perl\s+-i|git\s+(checkout|restore|rm|mv|stash)|set-content|out-file|remove-item|move-item|copy-item)\b/.test(c);
      if (redirect || writer) block(f);
    }
    process.exit(0);
  }

  const target = ti.file_path || ti.notebook_path;
  if (target && protectedAbs.includes(norm(path.resolve(root, target)))) block(target);
  process.exit(0);
});
