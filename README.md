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
| `/dev-harness:vision <project>` | Exhaustive grilling of an informal, unordered project explanation: inventories every idea, runs as many rounds as the project needs over a wide checklist (data lifecycle, domain identifiers, content licenses, business model, operations, minors, phases...), researches external facts with sources, tracks decisions and open items each round, and checks coverage before closing. In an existing project (detected from the code and git history, stated in its first line), it reconstructs what is built from the code, lists what works under Already built in the roadmap, records the decisions already in it for confirmation, and interviews only for the finish line and the triage of what is pending (Release must, Release should, If time, After release). Writes `docs/VISION.md`, `docs/ROADMAP.md` (phases with goal and contents; no weekly plan, no tasks), and `DECISIONS.md` (invariants included). Referenced from `CLAUDE.md` by a pointer line, never imported. | Only when you run it |
| `/dev-harness:next [client request]` | Weekly planning: closes last week (what got done, from git and gentle-ai's feature documents; feedback; carry-over) and proposes one goal for this week that can be shown, with "done when", the features and their route, and what is not this week. Takes one or more client requests, or the full review notes (sorted into feedback, requests, decisions, and unclear points for you to confirm), and builds the week around them. Writes only `docs/ROADMAP.md` (This week, Already built, Recently done) and new decisions; at each week close it adds to Already built what is complete and merged. The first run proposes a clickable prototype. | Only when you run it |
| `/dev-harness:feature <idea>` | Exhaustive interview (grilling rounds + risk checklist) for a feature that deserves it; one bounded fact lookup, no Explore subagent; outputs a brief to paste into a fresh session for gentle-ai. No plan, tasks, or code. | Only when you run it |
| `/dev-harness:harness` | Creates or audits a project `CLAUDE.md` (`## Verification`, `## High-risk areas`) through repo inspection and an interview; keeps decisions in `DECISIONS.md`; offers Engram git sync; optional quality infra. | Only when you run it |
| `systematic-debugging` skill | Root cause before fix, for non-obvious bugs, flaky tests, or after a failed fix. | Description always; body when triggered |
| `grilling` skill | Round-based interview used by `/vision`, `/feature`, and `/harness`. | Description always; body when used |
| `run-quiet.mjs` | Runs a command and prints a compact summary. Failures always include the raw last lines; successes surface warnings; the full log is saved and its path printed only when there is something to read. When the same command fails again within 30 minutes, it prints the whole output (last 400 lines) instead of the summary; if a later rerun prints that same output again, one line says so instead of repeating it. | Saves tokens |
| SessionStart hook | Installs `run-quiet.mjs` to `~/.claude/harness/bin`, injects `scripts/rules.md` (run-quiet, i18n for UI projects from the first step, grow CI from failures), and adds one warning line only if gentle-ai is missing. | Roughly 300 tokens per session (estimate) |

## Measure it

```
node ~/.claude/harness/bin/run-quiet.mjs --stats
```

Shows runs, failures, and output characters avoided, from `~/.claude/harness/stats.jsonl` (local only, trimmed past 1 MB; unreadable lines are skipped and counted). Without `--label` it stores only the program name, never arguments; a `--label` you pass is stored as written. Full logs go to `~/.claude/harness/logs`, pruned after 7 days or beyond 50 files; they hold the whole command output, including anything sensitive it printed. `--tail N` caps each block of a failure summary. The token figure is an estimate at 4 characters per token and does not subtract reruns or full-log reads. It measures output volume, not bugs prevented.

## Develop

```
node --test "tests/*.test.mjs"
```

CI runs the same on Linux and Windows. The tests cover the output filter, the compatibility check, version sync, and skill references. They do not test how a model follows the skills.

## Flow

| Request | Route |
|---|---|
| Start a project | `/dev-harness:vision <project told informally>` → `/dev-harness:harness` → `/dev-harness:next` |
| Every week | `/dev-harness:next [client requests or review notes]` → one `/dev-harness:feature` per feature with open decisions, the rest straight to gentle-ai |
| Feature with open product decisions | `/dev-harness:feature <idea>` → answer the rounds → `/clear` → paste the brief |
| Anything else | Ask gentle-ai directly |
| Set up or audit a project | `/dev-harness:harness` |

## Credits

- `systematic-debugging`: from [obra/superpowers](https://github.com/obra/superpowers) (MIT), see `plugins/dev-harness/third_party/superpowers`.
- `grilling`: from [mattpocock/skills](https://github.com/mattpocock/skills).

## Compatibility with gentle-ai

gentle-ai wins every overlap. The hook depends on one piece of gentle-ai's global `CLAUDE.md` text: the `## Implementation Routing` heading, which detects it (`GENTLE_AI_MARKER` in `session-start.mjs`). `/harness` tags project high-risk areas by name only: gentle-ai now assesses risk natively (`gentle-ai review assess`) and no longer publishes a numbered list.

Keep a single `grilling` skill: remove standalone copies in `~/.agents/skills` or `~/.claude/skills`.

## Engram git sync (opt-in per project)

If `engram` is installed, the plugin syncs project memories through git, but only in projects that opted in. To opt in, run `engram sync` once in the project (or accept the question in `/dev-harness:harness`): that creates `.engram/` at the repo root. Without that folder the hooks do nothing, so memories are never published by accident in public repos.

- SessionStart: `engram sync --import`.
- Stop: `engram sync`, then `git add .engram/` (staged only; you commit).

Both are silent and never fail the session.

## v2.8.0 changes

i18n starts with the project: `/harness` recommends the library per stack and puts it first among the quality infra (scaffolding in a new project; library, lint rule, then staged migration in an existing one). `/vision` and `/next` schedule it early.

## v2.7.0 changes

Added `/vision`: an exhaustive interview from an informal project explanation (idea inventory, no fixed number of rounds, per-module edge cases, web research with sources, decisions and open items tracked each round, coverage review) that writes `docs/VISION.md`, `docs/ROADMAP.md` (phases, no weekly plan), and `DECISIONS.md` (invariants included, so every session loads them). Added `/next` for weekly planning, optionally around a client request. `/feature` now reads `DECISIONS.md` and the relevant vision sections, never re-asks settled decisions, and numbers its own decisions FD1, FD2... so they do not collide with project decisions. The vision is marked as not a backlog and is referenced from `CLAUDE.md` with a pointer line, so it does not load into every session. `/harness` reads both files, skips the product questions they settle, recommends `/vision` first for new projects, and keeps the feature order in the roadmap instead of the memory backend.

## v2.6.0 changes

`/harness` now sets Dependabot to monthly by default (weekly only when the user asks for it): minor and patch grouped into one PR, majors left as separate PRs (never ignored), same cadence for GitHub Actions, never auto-merged when the default branch deploys. It also tells the user to enable Dependabot security updates, which arrive as soon as an advisory is published, so the monthly schedule does not delay security fixes.

## v2.5.0 changes

`/harness` now keeps project decisions in a root `DECISIONS.md` (numbered D1, D2..., what and why in 1-2 lines, imported from `CLAUDE.md` with `@DECISIONS.md`, about 150 lines max, a replaced decision is rewritten, not accumulated), in both Engram and file mode. Engram and `MEMORY.md` hold only current state, gotchas, and next steps. In Engram mode, `/harness` also asks whether to enable git sync for the repo (warning first if the repo is public) and, if accepted, runs `engram sync` to create `.engram/` and includes it in the setup commit.

## v2.4.0 changes

Added the opt-in Engram git sync hooks (SessionStart import, Stop export). Dropped the high-risk item-number check (`HIGH_RISK_ITEMS`): gentle-ai replaced its numbered list with native risk assessment, so the hook warned on every session. `/harness` now tags high-risk areas by name only and removes old numbers in an audit.

## v2.3.1 changes

The unchanged-output line states only the fact (same output, not repeated) and no longer claims that the last change had no effect: the tool cannot know whether anything changed.

## v2.3 changes

`run-quiet` escalates on repeated failures: the second consecutive failure of the same command in the same directory prints the full output, so a debugging loop does not depend on the model choosing to open the log. Identical output on later reruns (timings ignored) is not printed again: one line reports that the output did not change, and a changed output is shown in full. Commands and outputs are recognized by hashes; neither text is stored.

## v2.2 changes

`run-quiet` no longer hides unrecognized errors or warnings, saves full logs, records stats, and rejects bad options. Added tests, CI, and the gentle-ai check. `grilling` asks at most 5 questions per round and looks facts up inline instead of spawning agents. `systematic-debugging` is one short file. The i18n rule applies to projects with a UI.

## v2 changes

Dropped because gentle-ai covers them or they conflicted with it: routing rules, `/modify-feature`, `/implement`, `/verify`, the spec flow, the `implementer` / `test-writer` / `code-reviewer` agents, the TDD lock hook, and the `test-driven-development`, `verification-before-completion`, and `receiving-code-review` skills.
