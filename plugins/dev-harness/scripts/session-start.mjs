#!/usr/bin/env node
// SessionStart hook of the dev-harness plugin:
// 1. Copies run-quiet.mjs to a stable path (~/.claude/harness/bin) so skills and the user can call it
//    the same way on every machine, whatever the plugin cache path is. Removes helpers dropped in v2.
// 2. Prints the short rules; Claude Code adds SessionStart stdout to the session context.
// 3. Warns, in one line, when gentle-ai is missing or its high-risk list no longer matches the
//    item numbers /harness writes into project CLAUDE.md files. Silent when everything matches.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Labels of gentle-ai's Task Size high-risk list that /harness tags as "item N (label)".
const HIGH_RISK_ITEMS = ["(1) data", "(2) security", "(3) contracts", "(4) concurrency", "(5) delivery", "(6) no test"];

// Heading that marks gentle-ai's orchestrator rules in the global CLAUDE.md: the second text coupling.
const GENTLE_AI_MARKER = "## Implementation Routing";

export function checkGentleAi(globalClaudeMd) {
  if (!globalClaudeMd || !globalClaudeMd.includes(GENTLE_AI_MARKER)) {
    return "dev-harness: gentle-ai not detected in ~/.claude/CLAUDE.md; /feature and /harness still work, but their gentle-ai hand-offs (ODD brief, high-risk item numbers) do not apply.";
  }
  const missing = HIGH_RISK_ITEMS.filter((item) => !globalClaudeMd.includes(item));
  if (!missing.length) return null;
  return `dev-harness: gentle-ai's high-risk list changed (not found: ${missing.join(", ")}); item numbers in project \`## High-risk areas\` may be stale. Run /dev-harness:harness audit and update HIGH_RISK_ITEMS in dev-harness.`;
}

function main() {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const home = os.homedir();
  const bin = path.join(home, ".claude", "harness", "bin");

  try {
    fs.mkdirSync(bin, { recursive: true });
    for (const f of ["run-quiet.mjs"]) {
      const src = path.join(here, f);
      const dst = path.join(bin, f);
      const data = fs.readFileSync(src);
      if (!fs.existsSync(dst) || !fs.readFileSync(dst).equals(data)) fs.writeFileSync(dst, data);
    }
    for (const f of ["tdd-guard.mjs"]) fs.rmSync(path.join(bin, f), { force: true });
  } catch (e) {
    process.stderr.write(`dev-harness: could not install helper scripts: ${e.message}\n`);
  }

  process.stdout.write(fs.readFileSync(path.join(here, "rules.md"), "utf8"));

  let globalMd = null;
  try {
    globalMd = fs.readFileSync(path.join(home, ".claude", "CLAUDE.md"), "utf8");
  } catch {
    // no global CLAUDE.md: reported as gentle-ai not detected
  }
  const warning = checkGentleAi(globalMd);
  if (warning) process.stdout.write(`- ${warning}\n`);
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
