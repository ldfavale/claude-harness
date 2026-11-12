# claude-harness

Personal Claude Code marketplace with one plugin, **dev-harness**: a spec-driven workflow with independent TDD, frozen tests, evidence-based verification and independent code review. Generic: project specifics live in each project's `CLAUDE.md` (`## Verification`, `## Review focus`), created by `/harness`.

## Install (once per machine)

Requires Node.js and Claude Code. In Claude Code:

```
/plugin marketplace add ldfavale/claude-harness
/plugin install dev-harness@claude-harness
```

Restart the session. Recommended per-machine setting (not shippable in a plugin): default model `sonnet`; switch with `/model opus` before planning (`/feature`, `/modify-feature`, `/harness`). Implementation always runs on Sonnet in the `implementer` agent.

## Update

Push changes here (bump `version` in `plugins/dev-harness/.claude-plugin/plugin.json` and `.claude-plugin/marketplace.json`), then on each machine: `/plugin marketplace update claude-harness`.

## Flow

| Request | Route |
|---|---|
| New feature | `/model opus` → `/feature` → plan approved → spec on `feat/*` → `implementer` agent (Sonnet) runs automatically |
| Change to a feature with a spec | `/model opus` → `/modify-feature` → same as above |
| Re-run an existing spec | `/implement <spec>` |
| Trivial change / bug | directly (`/implement light <change>`), Sonnet |
| Set up or audit a project | `/model opus` → `/harness` |

`implementer` (fresh context, Sonnet; asks you through the main session when it needs a decision): `test-writer` agent writes failing tests from the spec only → tests frozen (`.claude/tdd-lock.json` + PreToolUse hook) → implement until green → `/verify` → `code-reviewer` agent (+ `/security-review` on sensitive areas) → max 2 fix rounds → report. Unlock frozen tests yourself: `! node ~/.claude/harness/bin/tdd-guard.mjs unlock`.

## Contents

- `commands/`: feature, modify-feature, implement, verify, harness
- `agents/`: implementer, test-writer, code-reviewer (all sonnet)
- `skills/`: grilling; from obra/superpowers (MIT, see `third_party/superpowers`): test-driven-development, verification-before-completion, receiving-code-review, systematic-debugging
- `hooks/hooks.json`: SessionStart (injects `scripts/rules.md`, installs helpers to `~/.claude/harness/bin`), PreToolUse TDD guard
- `scripts/run-quiet.mjs`: runs a command and prints a compact pass/fail summary (token saver)
