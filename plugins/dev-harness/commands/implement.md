---
description: Implement an approved spec with TDD (independent test-writer, frozen tests), then verify and review. "light" mode for small changes.
argument-hint: <spec path> | light <what to change>
---

Request: $ARGUMENTS

If it is empty, ask for the spec path (or `light <change>`) and stop.

## 0. Preflight
- Read the project's CLAUDE.md (`## Verification`, `## Review focus`) and MEMORY.md (baseline failures).
- Check the branch: if on `main`/`master`, create the right branch (see global rules) before touching anything.
- Record `BASE=$(git rev-parse HEAD)` for the review range.
- Mode: **full** when given a spec; **light** when the argument starts with `light` or the change is trivial (global routing rules). If a "light" change turns out to touch decisions, sensitive areas or more than a few files, stop and propose `/feature` or `/modify-feature`.

## Full mode
1. **RED (independent).** Launch the `test-writer` agent with ONLY: the spec path, the project root, and "write failing tests for its acceptance criteria". Do not pass your plan, your ideas for the implementation, or the conversation. If the spec was amended (`/modify-feature`), tell it which criteria are new/changed (from the change log) and that existing tests contradicting them must be updated. Read its report. If the spec has no testable criteria, stop and ask the user to complete them (`/modify-feature`).
   - Check its tests quickly: do they test the criteria? Any test that passes already or that fails for a wrong reason → send it back once with the specific problem.
2. **FREEZE.** Write `.claude/tdd-lock.json`: `{"spec": "<path>", "frozen": [<test files from the report>]}`. From now on the hook blocks editing those files. Make sure `.claude/tdd-lock.json` is gitignored (if not, tell the user to add it).
3. **GREEN + REFACTOR.** Implement following the project's architecture and conventions until the frozen tests pass, then refactor while green (`test-driven-development` skill). Run only the relevant tests while iterating, through `run-quiet`.
   - Never weaken, skip or delete a frozen test. If you believe a test is wrong (contradicts the spec, impossible interface), STOP: explain the test, the spec line and your proposed change; the user decides and unlocks.
   - Migrations, DB changes and anything listed as "ask first" in CLAUDE.md still need the user's OK.
4. **VERIFY.** Run `/verify` (its steps, inline). Fix regressions before going on.
5. **REVIEW.** Launch the `code-reviewer` agent with: one line of what was built, the spec path, and the range `BASE..working tree` (`git diff $BASE`). In parallel, if the diff touches auth, permissions/RLS, server mutations, migrations or secrets (or the areas marked sensitive in `## Verification`), also run `/security-review`.
6. **FIX.** Evaluate each finding with the `receiving-code-review` skill: verify it against the code before accepting; reject with a reason when wrong. Fix the accepted ones, rerun `/verify`. At most 2 review→fix rounds; after that, list what remains for the user.
7. **REPORT** (short):
   - What was built; criteria → status.
   - The `/verify` block.
   - Review: fixed / rejected (with why) / pending.
   - Manual steps for the user (migrations to apply, env vars, visual checks, unlock).
   - If a finding repeats a mistake seen before, propose a one-line rule for CLAUDE.md.
   - Spec status → `Implemented` (with caveats) and MEMORY.md update, as CLAUDE.md requires.
   - Ask the user to run `! node ~/.claude/harness/bin/tdd-guard.mjs unlock` (they decide; tests stay frozen until then). Do not commit unless asked.

## Light mode
1. Bug: follow `systematic-debugging` to find the root cause; write a failing test that reproduces it (no lock needed). Small change without behavior to test: skip the test and say so.
2. Fix → the test passes → `/verify` (only the checks that apply).
3. Only if the diff is > ~150 lines or touches sensitive areas: launch `code-reviewer` (and `/security-review` if security-relevant).
4. Report as above, in 3-5 lines.
