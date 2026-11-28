# claude-harness

Personal Claude Code marketplace with one plugin, **dev-harness**: a lightweight companion to [gentle-ai](https://github.com/Gentleman-Programming/gentle-ai). gentle-ai owns the workflow (routing, task sizing, feature documents, test-first, delegation, review, commits); this plugin only adds what gentle-ai does not do, with no per-turn cost beyond one short rule.

## Install (once per machine)

Requires Node.js, Claude Code, and gentle-ai installed for Claude Code. In Claude Code:

```
/plugin marketplace add ldfavale/claude-harness
/plugin install dev-harness@claude-harness
```

Restart the session. Engram is optional: `/harness` uses it when its tools are present and falls back to a `MEMORY.md` otherwise.

## Update

Push changes here (bump `version` in `plugins/dev-harness/.claude-plugin/plugin.json` and `.claude-plugin/marketplace.json`), then on each machine: `/plugin marketplace update claude-harness`.

## Contents

| Piece | What it does | When it costs tokens |
|---|---|---|
| `/dev-harness:feature <idea>` | Exhaustive interview (grilling rounds + risk checklist) for a feature that deserves it; one bounded fact lookup, no Explore subagent; outputs a brief to paste into a fresh session for gentle-ai. No plan, tasks, or code. | Only when you run it |
| `/dev-harness:harness` | Creates or audits a project `CLAUDE.md` (`## Verification`, `## High-risk areas`) through repo inspection and an interview; optional quality infra. | Only when you run it |
| `systematic-debugging` skill | Root cause before fix, for non-obvious bugs, flaky tests, or after a failed fix. | Description always; body when triggered |
| `grilling` skill | Round-based interview used by `/feature` and `/harness`. | Description always; body when used |
| `run-quiet.mjs` | Runs a command and prints a compact pass/fail summary. Installed to `~/.claude/harness/bin` by the SessionStart hook, which also injects the session rules from `scripts/rules.md`: run-quiet usage, i18n from day one, and grow CI from failures. | ~250 tokens per session |

## Flow

| Request | Route |
|---|---|
| Feature with open product decisions | `/dev-harness:feature <idea>` → answer the rounds → `/clear` → paste the brief |
| Anything else | Ask gentle-ai directly |
| Set up or audit a project | `/dev-harness:harness` |

## Credits

- `systematic-debugging`: from [obra/superpowers](https://github.com/obra/superpowers) (MIT), see `plugins/dev-harness/third_party/superpowers`.
- `grilling`: from [mattpocock/skills](https://github.com/mattpocock/skills).

## v2 changes

Dropped because gentle-ai covers them or they conflicted with it: routing rules, `/modify-feature`, `/implement`, `/verify`, the spec flow, the `implementer` / `test-writer` / `code-reviewer` agents, the TDD lock hook, and the `test-driven-development`, `verification-before-completion`, and `receiving-code-review` skills.
