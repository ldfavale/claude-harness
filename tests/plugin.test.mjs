import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { checkGentleAi } from "../plugins/dev-harness/scripts/session-start.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const plugin = path.join(root, "plugins", "dev-harness");
const readJson = (p) => JSON.parse(fs.readFileSync(p, "utf8"));

test("plugin and marketplace versions match", () => {
  const p = readJson(path.join(plugin, ".claude-plugin", "plugin.json"));
  const m = readJson(path.join(root, ".claude-plugin", "marketplace.json")).plugins.find((x) => x.name === p.name);
  assert.ok(m, "plugin listed in marketplace.json");
  assert.equal(m.version, p.version);
  assert.equal(m.description, p.description);
});

test("every skill has frontmatter with a name matching its folder and a description", () => {
  const dir = path.join(plugin, "skills");
  for (const name of fs.readdirSync(dir)) {
    const text = fs.readFileSync(path.join(dir, name, "SKILL.md"), "utf8").replace(/\r\n/g, "\n");
    const fm = text.match(/^---\n([\s\S]*?)\n---\n/);
    assert.ok(fm, `${name}: frontmatter`);
    assert.match(fm[1], new RegExp(`^name: ${name}$`, "m"), `${name}: name`);
    assert.match(fm[1], /^description: .{20,}/m, `${name}: description`);
  }
});

test("skill cross-references and support files exist", () => {
  const dir = path.join(plugin, "skills");
  const skills = new Set(fs.readdirSync(dir));
  for (const name of skills) {
    const text = fs.readFileSync(path.join(dir, name, "SKILL.md"), "utf8");
    for (const [, ref] of text.matchAll(/dev-harness:([a-z-]+)/g)) assert.ok(skills.has(ref), `${name} references missing skill ${ref}`);
    for (const [, file] of text.matchAll(/`([a-z-]+\.(?:md|sh|ts))`/g)) {
      if (file === "CLAUDE.md" || file === "MEMORY.md" || file === "AGENTS.md" || file === "SKILL.md") continue;
      assert.ok(fs.existsSync(path.join(dir, name, file)), `${name} references missing file ${file}`);
    }
  }
});

test("checkGentleAi is silent when gentle-ai and its high-risk list are present", () => {
  const md = "## Implementation Routing\n### Task Size\nIt touches (1) data or x; (2) security: y; (3) contracts others consume; (4) concurrency; (5) delivery or environment; (6) no test would catch";
  assert.equal(checkGentleAi(md), null);
});

test("checkGentleAi reports a missing gentle-ai", () => {
  assert.match(checkGentleAi(""), /gentle-ai not detected/);
  assert.match(checkGentleAi(null), /gentle-ai not detected/);
});

test("checkGentleAi names the high-risk items that changed", () => {
  const md = "## Implementation Routing\n### Task Size\n(1) data (2) security (3) contracts (4) locking (5) delivery (6) no test";
  const msg = checkGentleAi(md);
  assert.match(msg, /\(4\) concurrency/);
  assert.doesNotMatch(msg, /\(1\) data/);
});

test("the hook installs the helper and prints the rules when reached through a symlinked directory", () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), "harness-hook-"));
  const link = path.join(home, "linked");
  fs.symlinkSync(path.join(plugin, "scripts"), link, "junction");
  const r = spawnSync(process.execPath, [path.join(link, "session-start.mjs")], { env: { ...process.env, HOME: home, USERPROFILE: home }, encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /# dev-harness/);
  assert.match(r.stdout, /gentle-ai not detected/);
  assert.ok(fs.existsSync(path.join(home, ".claude", "harness", "bin", "run-quiet.mjs")));
});

test("CI actions are pinned to a commit SHA", () => {
  const yml = fs.readFileSync(path.join(root, ".github", "workflows", "ci.yml"), "utf8");
  const uses = [...yml.matchAll(/uses:\s*(\S+)/g)].map((m) => m[1]);
  assert.ok(uses.length);
  for (const u of uses) assert.match(u, /@[0-9a-f]{40}$/);
});
