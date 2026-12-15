---
name: feature
description: Exhaustive pre-implementation interview for a feature that deserves it; outputs a gentle-ai-ready brief to paste into a fresh session. No plan, tasks, spec, or code.
disable-model-invocation: true
argument-hint: <feature description>
---

Feature request: $ARGUMENTS

If the request is empty, ask what feature to build and stop.

This command only thinks; gentle-ai executes. Write no files, plan no tasks, pick no files to change, size nothing, and implement nothing. Routing, task sizing, the feature document, tests, and review belong to gentle-ai when the brief is pasted.

## 1. Facts (cheap and bounded)
Gather only the facts that change which questions to ask: what already exists and can be reused, which tables, policies, and permissions are involved.
- One parallel batch, at most 3 calls. No Explore subagent, no full mapping.
- Use `codegraph_explore` when the project has a `.codegraph/` index; otherwise use bounded Grep/Glob.
- When data or permissions are involved, also Grep the schema and policy sources the project uses (migrations, `**/*.sql`, ORM schemas, security rules or policy files): code indexes may not cover them.
- Record `git rev-parse --short HEAD` as the snapshot of these facts.
- Project decisions: `DECISIONS.md` (already in context when `CLAUDE.md` imports it) and, if `docs/VISION.md` exists, only its sections that touch this feature (in the same batch). Settled decisions are never asked again; when the feature request contradicts one, say so and let the user choose.
- Never ask the user a fact you can look up; state it as an assumption they can correct.

## 2. Interview
Invoke the `grilling` skill (`dev-harness:grilling`) and follow it (numbered rounds with a recommended answer each; the user opted into rounds by running this command).

Seed the design tree from this checklist. Cover only the dimensions that apply to this feature and skip the rest silently:
- Goal, users, and roles: what problem it solves and for whom.
- Scope: what is in, what is explicitly out (MVP vs later).
- Data: new fields or tables, impact on existing rows, migration or backfill.
- Permissions: who reads and writes, anonymous access, RLS or equivalent, cross-user access.
- UX states: empty, loading, error, success; exact copy and its language.
- Input edge cases: empty, very long, accents, ñ and special characters, duplicates, limits.
- Failure modes: network errors, third-party outage, partial writes, retries, idempotency.
- Concurrency: two tabs or users at once, double submit.
- Mobile, responsive layout, accessibility.
- Abuse and cost: rate limits, spam, paid API usage.
- Scale: pagination, large result sets, performance budget.
- Observability: what must be logged or measured.
- Rollout: feature flag, phases, rollback.
- SEO and caching for public pages.

For every risk the user had likely not considered, add one line on why it matters, so the interview teaches, not only collects.

Stop when the frontier is empty and the user confirms shared understanding.

## 3. Brief
Emit the brief as one fenced `markdown` block, nothing else inside it. Headings in English; user-facing strings, messages, and examples quoted exactly as agreed, in the language the product uses. Keep it as short as the feature allows and drop empty sections.

```markdown
Implement feature: <name>

Goal: <one or two lines: problem, for whom>

## Feature decisions (made by the user, binding)
- FD1: <decision> — <why, one line>

## Behavior examples (each one becomes a test)
- E1: Given <state>, when <action>, then <observable result with exact strings, status codes, persisted data>

## Edge cases and their resolution
- <case> → <agreed behavior>

## Out of scope
- <item>

## Assumptions (not confirmed by the user; challenge them if the code contradicts)
- <assumption>

## Verified context (snapshot at <sha>; starting points, confirm before relying on them)
- <fact> — <path:line>

## Open questions
- <question> — <who decides>
```

Never add tasks, file lists, implementation steps, size, or route to the brief.

## 4. Close
Tell the user, in their language, to run `/clear` and paste the brief, so the implementation session starts without the interview in its context. Do not start implementing in this session. Without gentle-ai the brief still works: it is a self-contained spec for any fresh session.
