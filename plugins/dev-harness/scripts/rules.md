# Global rules from the dev-harness plugin (all projects; a project's CLAUDE.md wins on conflict)
Commands and agents of this plugin may appear namespaced (`/dev-harness:implement`, `dev-harness:test-writer`); the short names below refer to them.

## Routing every change request
Before acting, classify the request and say in one line which route you take and why (the user can override: "hazlo directo" / "usa /feature"):
- **New feature**: adds a capability or involves decisions worth recording → `/feature`.
- **Change to a feature that has a spec** and alters a decision or behavior described there → `/modify-feature`.
- **Trivial change**: copy, styling, a contained bug, a one-line tweak; changes no spec decision → do it directly in light mode (bug: failing test that reproduces it first, using the `systematic-debugging` and `test-driven-development` skills → fix → `/verify`).
- Models: planning (`/feature`, `/modify-feature`, `/harness`) is worth Opus: if the session is not on Opus, suggest `/model opus` once before starting. Implementation runs in the `implementer` agent on Sonnet automatically. Trivial changes: Sonnet is enough.
- Even for trivial changes, warn before acting about security risks, best-practice or CLAUDE.md violations; if the "small" change touches a sensitive area (auth, permissions, data deletion, migrations, secrets), escalate to the proper route.

## Branches
- Never work on `main`/`master` directly.
- `/feature` → `feat/<short-name>` from an up-to-date main, created when the plan is approved (before writing the spec).
- `/modify-feature` → that feature's branch if not merged yet; otherwise a new `feat/` or `fix/` branch.
- Trivial change → `fix/` or `chore/` branch if on main; stay on the current work branch otherwise.
- Commit and push only when the user asks.

## Done means verified
- Never claim something works, passes or is fixed without fresh evidence from this session (`verification-before-completion` skill). Report skipped checks as skipped.
- Run noisy commands through `node ~/.claude/harness/bin/run-quiet.mjs --label <name> -- <cmd>` to keep output short; rerun without it only if you need more detail.
- Tests frozen by `/implement` (`.claude/tdd-lock.json`) are never edited to make them pass: if one is wrong, stop and explain.
