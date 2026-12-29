---
name: harness
description: Create or audit the project CLAUDE.md through repo inspection and a grilling interview, tuned for gentle-ai (ODD, Engram, native review).
disable-model-invocation: true
argument-hint: "[optional focus, e.g. \"audit only\" or \"verification only\"]"
---

Goal: produce a project `CLAUDE.md` that makes any future session productive from the first message. Test for every line: without it, would the AI make a mistake or waste time? If not, cut it.

Additional focus from the user: $ARGUMENTS

This is an explicit, read-only-until-approved workflow: write, install, or change nothing without the user's approval of that specific change.

## What gentle-ai already owns (never duplicate or contradict it in the project file)
Workflow routing, task sizing, feature documents (`odd/tasks/`), test-first policy, delegation, review lifecycle, and commit slicing are global. The project `CLAUDE.md` holds only project facts and decisions those mechanisms consume.
- gentle-ai is installed when the global instructions (`~/.claude/CLAUDE.md`) contain its orchestrator rules (ODD, `## Implementation Routing`). If it is installed, check every drafted line against those rules before showing the draft. A line that restates them is cut; a line that conflicts with them (e.g. "always commit after each change", "skip tests for UI", its own review or delegation flow) is never written: tell the user which rule it contradicts and ask how to proceed.
- When the user asks how something works under gentle-ai (e.g. what "done" means), answer from its rules first, then from the project.

## Memory backend (decide once, at the start)
- **Engram mode**: the `mem_save` and `mem_search` tools exist in this session. Current state, gotchas, and next steps go to Engram; do not create a `MEMORY.md`. If a `MEMORY.md` already exists, offer to import its still-valid items into Engram (its decisions go to `DECISIONS.md`) and delete it.
- **File mode**: Engram tools are absent. Use a `MEMORY.md` at the repo root (see step 3c) and import it from `CLAUDE.md`.
- **Both modes**: project decisions (what and why) live in `DECISIONS.md` at the repo root (step 3b), never in Engram or `MEMORY.md`.
- Say in one line which mode you use. Every later "record" step below means `mem_save` in Engram mode and an edit to `MEMORY.md` in file mode, except decisions, which always go to `DECISIONS.md`.

## 1. Inspect (before asking anything)
- Identify the scenario: empty project, code without `CLAUDE.md`/`AGENTS.md`, or code with them.
- If there is code, use CodeGraph first, then delegate the broad reading to one read-only `Explore` agent with this brief: "Review manifests and scripts, structure, tests (runner, E2E, where they live, current failures), linters, CI workflows, config, README, AGENTS.md, CLAUDE.md, `.cursorrules` or similar, and recent git history. Return at most ~2k tokens: **Facts** (stack, exact commands, test setup, CI, conventions seen in code, with path:line); **Discrepancies** between instruction files and code; **Quality infra status** (unit tests, E2E, CI on PRs, lint/typecheck, `## Verification` present or not); **Sensitive areas** (auth, permissions, payments, data deletion, migrations, secrets, with paths); **Open decisions** only the user can answer. Ask the user nothing."
- Detect the tooling for each external service the project uses (hosting, database, auth, payments, CDN/DNS, e.g. Vercel, Supabase, Cloudflare, Stripe): connected MCP servers (`claude mcp list`) and installed CLIs (`<cli> --version`, noting outdated ones). Find which project/environment each one points to (e.g. which branch deploys to production) through its read-only commands.
- Verify yourself every command you plan to document, through `node ~/.claude/harness/bin/run-quiet.mjs --label <name> -- <cmd>`. A failing suite gives you the known baseline.
- Read prior decisions and reuse them instead of re-asking: read `DECISIONS.md` if present; for older decisions and state, in Engram mode run `mem_current_project`, then `mem_search`; in file mode read `MEMORY.md` if present. Decisions found in Engram or `MEMORY.md` are offered for migration to `DECISIONS.md`.
- Read `docs/VISION.md` and `docs/ROADMAP.md` if present (written by `/dev-harness:vision`): they settle the product questions of the interview.
- Engram mode only: check whether `.engram/` already exists at the repo root (git sync already on) and whether the repo is public (`gh repo view --json isPrivate`, or the remote URL; if unknown, ask).
- Show a short summary: what you know, discrepancies, missing quality infra.

## 2. Interview
Invoke the `grilling` skill (`dev-harness:grilling`) and follow it (numbered rounds with a recommended answer each; the user opted into rounds by running this command). Additional rules:
- Facts are your job; decisions are the user's. Never ask what you can look up.
- New project: vision, problem, users, stack, non-negotiable constraints, how success is validated. If `docs/VISION.md` exists, take these from it and ask only about gaps or contradictions with the code. If it does not, recommend running `/dev-harness:vision` first; if the user declines, ask them briefly here.
- Existing project: unwritten business rules, gotchas, banned libraries or practices, deployment, recurring friction, which actions require confirmation.
- Each discrepancy found in step 1.
- Environments and infrastructure (new and existing projects): how many environments (dev, preview, prod) and whether each has its own database; which branch deploys where; secrets per environment and where they live (`.env.example` with names only); seeds and destructive scripts run only against dev; backups of prod data. Recommend a separate dev database before anything that writes real data (payments, orders, user content), and say plainly when the only database is production.
- Schema changes: recommend versioned migrations in the repo with the stack's own tool (Supabase CLI, Prisma, Drizzle, Rails, Django, etc.), never ad-hoc edits in a dashboard. This applies to every database; only the tool changes. Ask whether to adopt it now or record it as debt.
- Service tooling: for each service with a CLI or MCP (detected in step 1, or available but not installed), recommend using it for that service. Reads are allowed freely; any remote mutation (env vars, domains, schema, deploys, DNS) goes under "ask first".
- Internationalization (projects with a user interface only): the user's standing rule is i18n-ready from day one, so do not ask whether, only how: the library (recommend it from the table below), the default locale (with regional variant and tone) and planned locales. In an existing project without i18n, or with hardcoded strings, recommend it as one of the first pieces of work, before more screens pile up. Only an explicit opt-out by the user drops the rule.
  | Stack | Library |
  | --- | --- |
  | Next.js | `next-intl` |
  | React (Vite, SPA) | `react-i18next` |
  | React Native / Expo | `react-i18next` + `expo-localization` |
  | Vue / Nuxt | `vue-i18n` / `@nuxtjs/i18n` |
  | Angular | `@angular/localize` |
  | SvelteKit | Paraglide |
  | Django, Rails, Laravel | the framework's built-in i18n |
  | Flutter | `flutter_localizations` + `intl` (ARB files) |
  | Android / iOS | string resources / String Catalogs |

  For any other stack, pick its established option; check current docs before installing.
- Engram git sync (Engram mode only, skip if `.engram/` already exists): ask "¿Activo la sincronización de memoria por git en este repo?" (in the user's language). If the repo is public, warn first that the synced memories would be visible to everyone. Recommend declining for public repos.
- Pending work: debt, next steps, and open questions go to the memory backend, not to `CLAUDE.md` (the order of product features lives in `docs/ROADMAP.md`, not in memory); settled decisions go to `DECISIONS.md`. Only a pending item that changes how the AI must work today becomes a rule (e.g. "the only database is production: ask before any write").
- Quality: which checks define "done", known baseline failures, sensitive areas, and for each missing piece of quality infra (test runner, E2E with which test users, CI on PRs, branch protection) whether to set it up now, later, or never. Checks deferred to later are recorded as debt with their trigger: E2E when a critical user flow exists (e.g. purchase), migration validation when a dev database exists, authorization tests when roles exist, performance budgets (e.g. Lighthouse) when performance is a requirement.
- Authorization: if the project has users/roles (Supabase RLS, Firebase rules, permission middleware, multi-tenant data), offer authorization tests against a test environment; they are usually the highest-value tests.
- Stop when the frontier is empty and the user confirms shared understanding.

## 3. Draft CLAUDE.md
Dense, no filler, nothing inferable from the code. Language of the file: ask in the interview (default English). Include only sections that apply:
- **Purpose**: what, for whom. When `docs/VISION.md` exists, add this line, never an `@` import (the vision must not load into every session): `Product vision: docs/VISION.md; roadmap: docs/ROADMAP.md. Read them only for scope, data-model, architecture, or "what's next" decisions.`
- **Stack and non-obvious structure.**
- **Commands** (exact, verified): install, dev, test (including a single test), lint, typecheck, build.
- **Conventions**: in projects with a user interface, include the i18n rule (unless the user opted out): "Every user-facing string goes through `<i18n library>`; default locale `<locale>`; dates and currency formatted by locale; never hardcode UI copy." If the library is not set up yet, add: "Until it lands, do not add new hardcoded user-facing strings without telling the user." Then: language of code/comments/docs, naming, mandatory patterns, the established idiom of each technology in use (name them).
- **Domain rules and gotchas**: mistakes an AI would make here.
- **Environments**: each environment with its database and the branch that deploys to it; how schema changes ship (migration tool and folder, or "manual, by the user" until adopted).
- **Tooling**: the concrete MCP or CLI per service, the project/environment it targets, and its read/mutate rule (e.g. "Vercel MCP, project `x`: reads free, mutations ask first"). Name real tools, never "use an MCP if available".
- **Boundaries**: always / ask first / never (e.g. remote DB seeds, pushes to `main` that deploy).
- `## Verification` (always; gentle-ai hands it to writers and verifiers as the authorized commands):
  ```markdown
  ## Verification
  - Typecheck: `<cmd>` · Tests: `<cmd>` (single file: `<cmd>`) · Lint: `<cmd on touched files>` · Build: `<cmd>` when <condition>
  - E2E: `<cmd>` when <user flow/UI changed> (or "none yet")
  - Tests live in: <paths and naming>; reuse helpers/mocks in <paths>
  - CI: `<workflow path>` on <trigger>: <steps> (or "none yet")
  - Known baseline failures (not regressions): <list or "none">
  - Noisy commands: run through `node ~/.claude/harness/bin/run-quiet.mjs --label <name> -- <cmd>`
  ```
- `## High-risk areas` (always; tells the AI which paths and rules need extra care): 4-8 one-line items with this project's concrete paths and rules. Tag each with a short risk name, without numbers: e.g. "`<migrations path>`: migrations (data)", "auth rules in `<path>`: every change needs an authz test (security)", "push to `main` deploys to production (delivery)". In an audit, drop old numbered tags such as "item N (data)", keeping only the name. Only project-specific items.

If a `CLAUDE.md` already exists, keep what works and edit only what is needed. If an `AGENTS.md` exists, keep one source of truth and make the other import or point to it.

## 3b. DECISIONS.md (both modes)
Add to `CLAUDE.md`:
```markdown
## Decisions
@DECISIONS.md
- Record each project decision (what and why) in DECISIONS.md, numbered D1, D2, ..., 1-2 lines each.
- A replaced decision is rewritten in place (or removed), never accumulated. Keep the file under ~150 lines.
- Current state, gotchas, and next steps do not go there: they belong to the memory backend.
```
And create `DECISIONS.md` with a one-line header, then one entry per decision from the interview and any migrated ones, e.g. `- D1: Use Postgres on Supabase. Why: RLS fits the multi-tenant model.` Commit it with the project.

## 3c. MEMORY.md (file mode only)
Add to `CLAUDE.md`:
```markdown
## Memory
@MEMORY.md
- When finishing a task, update MEMORY.md: current state, mistakes to avoid, next steps. Decisions go to DECISIONS.md, not here.
- Keep it to ~50 lines: one short line per item, drop what code or git already records, merge duplicates, delete what is done or stale.
- If something becomes a permanent rule, propose moving it to CLAUDE.md.
- Never store sensitive data.
```
And create `MEMORY.md` with sections `## Current state`, `## Gotchas and lessons`, `## Next steps`. Ask in the interview whether it is committed or gitignored.

## 4. Quality infra (only what the user chose)
For each missing piece the user wants now, propose the minimal, free, stack-conventional setup and ask before adding dependencies or files:
- i18n (user interface, not opted out), first in this list:
  - New project: the library, the default locale's message files and locale-aware date and number formatting go in with the scaffolding, before the first screen.
  - Existing project: set up the library with the default locale only, then a lint rule against new hardcoded copy on changed lines, then migrate by areas in small PRs, keeping the default copy unchanged; other locales and the language selector come last, so nobody sees a half-translated app. Text stored or sent to other people (emails, notifications, messages) uses the recipient's locale.
  - Deferred: record it as the first next step in the memory backend, not as distant debt.
- Test runner (if none) with one example test.
- E2E runner (e.g. Playwright) with auth setup, mobile and desktop projects if the UI is responsive, one smoke test, test credentials from env vars the user adds; E2E must not destroy shared data.
- Baseline CI on pull requests (one fast job, target under 5 minutes): install from the lockfile, typecheck, lint (whole repo when clean, changed files only while there is baseline debt), unit tests when a runner exists, build with placeholder env (never real secrets), dependency audit (report-only until clean, then blocking on critical). Workflow hygiene: `concurrency` with `cancel-in-progress`, dependency cache, `timeout-minutes`, least-privilege `permissions`. Run the workflow's steps locally before reporting it done.
- Dependency updates: Dependabot (or Renovate) config, monthly (weekly only when the user asks for it); minor and patch grouped into one PR, majors left as separate PRs (deliberate upgrades, done by reading the migration guide; never ignored, so they are still announced); same cadence and grouping for GitHub Actions. Never auto-merge when a push to the default branch deploys.
- Tell the user to do in GitHub settings themselves: branch protection on the default branch requiring the CI check, secret scanning push protection, and Dependabot security updates (they arrive as soon as an advisory is published, whatever the schedule above).
- Authorization tests (if chosen): sign in as each test role through the app's own client and assert allowed and denied actions; separate script (e.g. `test:authz`), excluded from the default run, out of CI when they hit a shared DB.
- Green baseline: known-broken tests skipped with a TODO and reason; lint only changed files; audit step report-only until fixed (ask before `audit fix`). Record each as debt (memory backend) and the baseline in `## Verification`.
- Verify each new script runs at least once before reporting it done.

## 5. Wrap-up
Show the diff (or full content for new files) and wait for approval, then write. After writing, record the project decisions from the interview with their why in `DECISIONS.md` (both modes), and the rest (current state, gotchas, next steps) in the memory backend (Engram mode: `mem_save`, `capture_prompt: false`; file mode: `MEMORY.md`). If the user accepted Engram git sync, run `engram sync` to create `.engram/` and include it in the setup commit. Report what was verified, skipped, or pending.
