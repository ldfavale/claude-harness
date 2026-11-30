import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const plugin = path.join(root, "plugins", "dev-harness");
const hooksFile = path.join(plugin, "hooks", "hooks.json");

const hooks = () => JSON.parse(fs.readFileSync(hooksFile, "utf8")).hooks;
const commandsOf = (event) => hooks()[event].flatMap((g) => g.hooks.map((h) => h.command));
const engramCommand = (event) => commandsOf(event).find((c) => c.includes("engram"));

test("hooks.json is valid JSON with command hooks and timeouts", () => {
  const all = Object.values(hooks()).flatMap((groups) => groups.flatMap((g) => g.hooks));
  assert.ok(all.length >= 3);
  for (const h of all) {
    assert.equal(h.type, "command");
    assert.ok(h.command.length > 0);
    assert.ok(Number.isInteger(h.timeout) && h.timeout > 0);
  }
});

test("scripts referenced by hooks.json exist", () => {
  const refs = Object.values(hooks())
    .flatMap((groups) => groups.flatMap((g) => g.hooks.map((h) => h.command)))
    .flatMap((c) => [...c.matchAll(/\$\{CLAUDE_PLUGIN_ROOT\}\/([^"\s]+)/g)].map((m) => m[1]));
  assert.ok(refs.length >= 1);
  for (const ref of refs) assert.ok(fs.existsSync(path.join(plugin, ref)), `missing ${ref}`);
});

// The Engram hooks are POSIX shell one-liners; Claude Code runs them with a POSIX shell, which CI's
// Windows runner does not provide in a comparable way, so they are exercised on Linux and macOS only.
const posix = { skip: process.platform === "win32" && "Engram hooks are POSIX shell commands" };

function setup({ git, engramDir }) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "harness-engram-"));
  const project = path.join(base, "project");
  const bin = path.join(base, "bin");
  const log = path.join(base, "calls.log");
  fs.mkdirSync(path.join(project, "sub"), { recursive: true });
  fs.mkdirSync(bin);
  // Fake engram: records its cwd and arguments, and writes a file where `engram sync` would.
  const fake = path.join(bin, "engram");
  fs.writeFileSync(fake, `#!/bin/sh\necho "$(pwd) $*" >> "${log}"\nmkdir -p .engram && echo x > .engram/chunk.txt\n`, { mode: 0o755 });
  if (git) spawnSync("git", ["init", "-q"], { cwd: project });
  if (engramDir) fs.mkdirSync(path.join(project, ".engram"));
  const run = (event, cwd = project) =>
    spawnSync("sh", ["-c", engramCommand(event)], {
      cwd,
      encoding: "utf8",
      env: { ...process.env, PATH: `${bin}${path.delimiter}${process.env.PATH}` },
    });
  const calls = () => (fs.existsSync(log) ? fs.readFileSync(log, "utf8").trim().split("\n") : []);
  const staged = () => spawnSync("git", ["diff", "--cached", "--name-only"], { cwd: project, encoding: "utf8" }).stdout.trim();
  return { project, run, calls, staged };
}

test("SessionStart imports with engram when .engram/ exists in a git repo", posix, () => {
  const t = setup({ git: true, engramDir: true });
  const r = t.run("SessionStart", path.join(t.project, "sub"));
  assert.equal(r.status, 0);
  assert.equal(r.stdout + r.stderr, "");
  const calls = t.calls();
  assert.equal(calls.length, 1);
  assert.ok(calls[0].endsWith("sync --import"), calls[0]);
  assert.ok(calls[0].startsWith(fs.realpathSync(t.project)), "runs from the repo root, not the subfolder");
});

test("Stop exports with engram and stages .engram/ when it exists in a git repo", posix, () => {
  const t = setup({ git: true, engramDir: true });
  const r = t.run("Stop", path.join(t.project, "sub"));
  assert.equal(r.status, 0);
  assert.equal(r.stdout + r.stderr, "");
  const calls = t.calls();
  assert.equal(calls.length, 1);
  assert.ok(calls[0].endsWith(" sync"), calls[0]);
  assert.equal(t.staged(), ".engram/chunk.txt");
});

test("Engram hooks do nothing without .engram/", posix, () => {
  for (const event of ["SessionStart", "Stop"]) {
    const t = setup({ git: true, engramDir: false });
    assert.equal(t.run(event).status, 0);
    assert.deepEqual(t.calls(), []);
    assert.equal(fs.existsSync(path.join(t.project, ".engram")), false);
  }
});

test("Engram hooks do nothing outside a git repository", posix, () => {
  for (const event of ["SessionStart", "Stop"]) {
    const t = setup({ git: false, engramDir: true });
    assert.equal(t.run(event).status, 0);
    assert.deepEqual(t.calls(), []);
  }
});

test("Engram hooks never fail, even when engram is not installed or fails", posix, () => {
  const t = setup({ git: true, engramDir: true });
  fs.writeFileSync(path.join(path.dirname(t.project), "bin", "engram"), "#!/bin/sh\nexit 1\n", { mode: 0o755 });
  for (const event of ["SessionStart", "Stop"]) assert.equal(t.run(event).status, 0);
  const r = spawnSync("sh", ["-c", engramCommand("Stop")], { cwd: t.project, encoding: "utf8", env: { ...process.env, PATH: "/usr/bin:/bin" } });
  assert.equal(r.status, 0);
});
