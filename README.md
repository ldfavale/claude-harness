# claude-harness

Personal Claude Code marketplace with one plugin, **dev-harness**: a spec-driven workflow with independent TDD, frozen tests, evidence-based verification and independent code review. Generic: project specifics live in each project's `CLAUDE.md` (`## Verification`, `## Review focus`), created by `/harness`.

## Install (once per machine)

Requires Node.js and Claude Code. In Claude Code:

```
/plugin marketplace add ldfavale/claude-harness
/plugin install dev-harness@claude-harness
```

Restart the session. Optional per-machine setting (not shippable in a plugin): `/model opusplan` (Opus plans, Sonnet executes; saves tokens).

## Update

Push changes here (bump `version` in `plugins/dev-harness/.claude-plugin/plugin.json` and `.claude-plugin/marketplace.json`), then on each machine: `/plugin marketplace update claude-harness`.

## Flow

| Request | Route |
|---|---|
| New feature | `/feature` → spec on `feat/*` → `/clear` → `/implement <spec>` |
| Change to a feature with a spec | `/modify-feature` → `/clear` → `/implement <spec>` |
| Trivial change / bug | directly (`/implement light <change>`) |
| Set up or audit a project | `/harness` |

`/implement`: `test-writer` agent writes failing tests from the spec only → tests frozen (`.claude/tdd-lock.json` + PreToolUse hook) → implement until green → `/verify` → `code-reviewer` agent (+ `/security-review` on sensitive areas) → max 2 fix rounds → report. Unlock frozen tests yourself: `! node ~/.claude/harness/bin/tdd-guard.mjs unlock`.

## Contents

- `commands/`: feature, modify-feature, implement, verify, harness
- `agents/`: test-writer, code-reviewer (sonnet)
- `skills/`: grilling; from obra/superpowers (MIT, see `third_party/superpowers`): test-driven-development, verification-before-completion, receiving-code-review, systematic-debugging
- `hooks/hooks.json`: SessionStart (injects `scripts/rules.md`, installs helpers to `~/.claude/harness/bin`), PreToolUse TDD guard
- `scripts/run-quiet.mjs`: runs a command and prints a compact pass/fail summary (token saver)
