---
description: Create or audit CLAUDE.md and MEMORY.md through repo inspection and a grilling interview
argument-hint: [optional focus, e.g. "audit only" or "memory only"]
---

Goal: produce a `CLAUDE.md` and a `MEMORY.md` that make any future session productive from the first message. Test for every line: without it, would the AI make a mistake or waste time? If not, cut it.

Additional focus from the user: $ARGUMENTS

## 1. Inspect (before asking anything)
- Identify the scenario: empty project, code without harness files, or code with harness files.
- If there is code, delegate the reading to the built-in `Explore` agent (thoroughness "very thorough") with this brief: "Review manifests and scripts, structure, tests (runner, E2E, where they live, current failures), linters, CI workflows, config, README, AGENTS.md, `.cursorrules` or similar, recent git history, and CLAUDE.md/MEMORY.md if present. Return only: **Facts** (stack, exact commands, test setup, CI, conventions seen in code, with file refs); **Discrepancies** between harness files and code (stale or wrong instructions, gaps); **Quality infra status**: unit tests, E2E, CI on PRs, lint/typecheck, `## Verification` and `## Review focus` sections present or not; **Sensitive areas** in this codebase (auth, permissions, payments, data deletion, migrations, secrets); **Open decisions** only the user can answer."
- Verify yourself that any command you plan to document exists and works (run it through `node ~/.claude/harness/bin/run-quiet.mjs -- <cmd>`); a failing test suite gives you the known baseline.
- Show a short summary of what you already know, the discrepancies, and the quality infra that is missing.

## 2. Interview
Invoke the `grilling` skill and follow it. Additional rules:
- Facts are your job (look them up). Decisions belong to the user (ask them). Never ask something you can find out yourself.
- New project: vision, problem it solves, users, stack, non-negotiable constraints, how success is validated.
- Existing project: unwritten business rules, gotchas, banned libraries or practices, deployment, recurring friction, which actions require confirmation.
- With existing harness files: each discrepancy found, and which MEMORY.md learnings should move to CLAUDE.md.
- Also decide: language of the harness files, and whether MEMORY.md is committed or gitignored.
- Quality workflow (the global `/implement` and `/verify` depend on it): which checks define "done" here, which failures are known baseline, which areas are sensitive (they trigger `/security-review`), the project's top risks for the reviewer, and for each missing piece of quality infra (test runner, E2E with which test users, CI on PRs, branch protection) whether to set it up now, later or never.
- Authorization: if the project has users/roles (DB policies such as Supabase RLS or Firebase rules, permission middleware, multi-tenant data), offer authorization tests against a test environment: they are usually the highest-value tests.
- If the user is unsure, offer 2-3 concrete options with trade-offs and your recommendation.
- Do not write anything until the user confirms you have reached a shared understanding.

## 3. CLAUDE.md
Dense, no filler, nothing that can be inferred by reading the code. Include only the sections that apply:
- Purpose (what, for whom).
- Stack and non-obvious structure.
- Exact, verified commands: install, dev, test (including a single test), lint, typecheck, build.
- Conventions: language of code/UI/docs, naming, mandatory patterns.
- Best practices (always include, adapted to the project's stack): design choices follow the established conventions of the specific technologies in use (name them), checked against current docs when unsure; the user's wording is translated into that idiom, saying so. When a proposal deviates from the convention or there are 2+ reasonable options with real trade-offs, present them with a recommendation and let the user decide; never pick silently, never ask when the answer is obvious.
- Domain rules and gotchas: mistakes an AI would make here.
- Boundaries agreed in the interview: always / ask first / never.
- Definition of done: one line pointing to `/verify` and the `## Verification` section (don't duplicate the list).
- `## Verification` (always; read by the global `/verify`, `/implement` and `test-writer`):
  ```markdown
  ## Verification
  - Typecheck: `<cmd>` · Tests: `<cmd>` (single file: `<cmd>`) · Lint: `<cmd on touched files>` · Build: `<cmd>` when <condition>
  - E2E: `<cmd>` when <user flow/UI changed> (or "none yet")
  - Tests live in: <paths and naming>; reuse helpers/mocks in <paths>
  - Known baseline failures (not regressions): <list or "none">
  - Sensitive areas (trigger /security-review): <paths/topics>
  - Extra checks: <e.g. migration verified on dev, advisors>; manual: <e.g. UI at 375px on preview>
  ```
- `## Review focus` (always; read by the `code-reviewer` agent): 4-8 one-line items with this project's highest risks and the rules a reviewer must enforce (e.g. authorization model, data-access pattern, mutation pattern, scale rules, date/time handling, UI system). Only project-specific items: generic best practices are already in the agent.
- Memory:
  ```markdown
  ## Memory
  @MEMORY.md
  - When finishing a task, update MEMORY.md: current state, decisions (with their why), mistakes to avoid.
  - Keep it to ~50 lines: summarize or delete what is stale.
  - Every time you update MEMORY.md, also review the whole file and shorten it: one short line per item (the why, not the how), drop what code or git already records, merge duplicates, delete what is done or stale.
  - If something becomes a permanent rule, propose moving it to CLAUDE.md.
  - If the user corrects you twice for the same mistake, don't just note it in MEMORY.md: propose a one-line rule in CLAUDE.md, or a skill if it is a multi-step procedure.
  - Never store sensitive data.
  ```

If CLAUDE.md already exists: keep what works and edit only what is needed.

## 4. MEMORY.md
~50 lines:

```markdown
# MEMORY.md — <Project>

## Current state
## Decisions (and why)
## Gotchas and lessons
## Next steps
```

## 5. Quality infra (only what the user chose in the interview)
For each missing piece the user wants now, propose the minimal, free, stack-conventional setup and ask before adding dependencies or files:
- Test runner (if none) with one example test.
- E2E runner (e.g. Playwright for web) with an auth setup, a mobile and a desktop project if the UI is responsive, one smoke test, test credentials read from env vars the user adds; E2E must not destroy shared data.
- CI on pull requests (e.g. GitHub Actions): typecheck, unit tests, lint of changed files, dependency audit. Tell the user to enable branch protection (PR + green CI) themselves.
- Authorization tests (if chosen): integration tests that sign in as each test role through the same client the app uses and assert what is allowed and denied (own data only, no privilege escalation, no cross-user reads/writes, anonymous gets nothing). Separate suite and script (e.g. `test:authz`), excluded from the default test run; out of CI when they hit a shared DB; read-only or writes that must be rejected.
- Separate suites with their own scripts (unit / E2E / integration against real services) so the default `test` command stays fast and offline.
- Green baseline, so CI is useful from the first PR: known-broken tests → skipped with a TODO and the reason; lint debt → lint only changed files; existing dependency-audit findings → audit step report-only until fixed (ask before `audit fix`). Record each item as debt in MEMORY.md and the baseline in `## Verification`.
- `.gitignore`: `.claude/tdd-lock.json` and the runners' report folders.
- Verify the setup runs (each new script at least once) before reporting it done.

## 6. Wrap-up
Show the diff (or full content for new files), wait for approval, then write.
