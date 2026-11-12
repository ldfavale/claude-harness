#!/usr/bin/env node
// SessionStart hook of the dev-harness plugin:
// 1. Copies the helper scripts to a stable path (~/.claude/harness/bin) so commands, agents and the
//    user can call them the same way on every machine, whatever the plugin cache path is.
// 2. Prints the global rules; Claude Code adds SessionStart stdout to the session context.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const bin = path.join(os.homedir(), ".claude", "harness", "bin");

try {
  fs.mkdirSync(bin, { recursive: true });
  for (const f of ["run-quiet.mjs", "tdd-guard.mjs"]) {
    const src = path.join(here, f);
    const dst = path.join(bin, f);
    const data = fs.readFileSync(src);
    if (!fs.existsSync(dst) || !fs.readFileSync(dst).equals(data)) fs.writeFileSync(dst, data);
  }
} catch (e) {
  process.stderr.write(`dev-harness: could not install helper scripts: ${e.message}\n`);
}

process.stdout.write(fs.readFileSync(path.join(here, "rules.md"), "utf8"));
