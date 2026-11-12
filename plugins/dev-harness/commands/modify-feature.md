---
description: Change or extend a feature that already has a spec — explore, grill me on the delta, plan, then update the same spec. No code until approved.
argument-hint: <what to change or add> [spec path]
---

Change request: $ARGUMENTS

If the request above is empty, ask me what I want to change or add and stop.

Do NOT create, edit or delete any file (code, migrations, docs, memory, the spec itself) until I explicitly approve the plan. The first file to write after approval is the existing spec (see section 5).

This command is for a feature that was already planned with `/feature` (or has a spec) and that I now want to adjust: something I missed, or something I realized should work differently. It is not for new, unrelated features (use `/feature`) nor for trivial changes that alter no decision in the spec (do those directly, `/implement light`). If the request turns out to be one of those, say so and propose the right route.

## 1. Context
Follow the rules in this project's CLAUDE.md. If a MEMORY.md exists at the repo root, read it for current state, past decisions and known issues/baseline failures.

## 2. Find and read the spec
Locate the spec of the feature being changed, in this order: a path given in the request; a spec created or mentioned earlier in this conversation; otherwise the `specs/` folder (or wherever CLAUDE.md says docs live), matching by topic, `git log` and the files involved. If several candidates fit or none does, ask me which one; never guess.

Read the whole spec yourself: its status, decisions table, design, criteria and non-goals. For the code, launch the built-in `Explore` agent (thoroughness "medium") with the spec path, the change request and this brief:
> Compare the spec with the current code it touches. Return only: 1. **Facts**: what exists now and is reusable for this change, with file:line. 2. **Drift**: where the code differs from the spec (or is not implemented yet). 3. **Constraints** from CLAUDE.md/MEMORY.md. Do NOT write questions for me or ask me anything; deciding what to ask is the grilling step.

Treat the spec as the record of what was decided and the code as what exists; note any mismatch.

## 3. Interview (only the delta)
YOU interview me with the `grilling` skill (invoke it with the Skill tool); Explore only reports facts. Derive the questions yourself from the change request plus Explore's Facts, Drift and Constraints, never relaying Explore output as questions, and never ask what is in them (state it as an assumption). Ask only about what the change affects; do not reopen decisions in the spec that the change does not touch. Cover, where applicable:
- What exactly changes or is added, and why now (missed before vs. better idea).
- Which existing decisions in the spec it contradicts or refines, and whether I want to override them.
- Impact on data and on what already exists (backfill, compatibility, anything already implemented, committed or released).
- UX, edge cases and failure modes of the new behavior.
Stop when the remaining uncertainty no longer changes the design.

## 4. Plan
Give me a plan of the change, not of the whole feature:
1. **Summary**: what changes, and the decisions taken in the interview.
2. **Impact on the spec**: which sections change; for each decision touched, the previous decision and the new one. Say explicitly whether the change **refines** the spec (edit in place) or **reverses its core approach, or the feature already shipped to users** (then recommend superseding with a new spec instead, and why).
3. **Implementation**: approach, following the project's architecture and conventions from CLAUDE.md. Reuse what the feature already has. For each design decision, name the stack's conventional approach; flag any deviation and why.
4. **Data/schema** (if any): migrations, permissions, and any manual step I must run, including what to do with data already created under the old behavior.
5. **Files**: each file to create/modify and what changes in it.
6. **Edge cases** and how each is handled.
7. **Acceptance criteria & verification**: new or changed criteria in Given/When/Then form (numbered, testable without knowing the implementation: they are the input of the independent `test-writer`), which existing tests must change because the behavior changed, and manual checks. Don't count known baseline failures as regressions.
8. **Open questions**: only what is still undecided.
9. **Docs**: proposed updates to MEMORY.md (state, decisions + why, mistakes to avoid) and to CLAUDE.md only if a new permanent rule emerges.

Then wait for my approval.

## 5. After approval: update the spec before any implementation
First the branch: stay on the feature's branch if it is not merged yet; otherwise create `feat/<name>` or `fix/<name>` from an up-to-date main. Then the first file you write is the existing spec, before any code, migration or config change. Edit it in place; do not create a new spec file (unless the plan concluded, and I agreed, to supersede it).

- **Keep it the single source of truth.** Rewrite the affected sections (context, goals, design, edge cases, tests) so they describe the feature as it will be, not as a patch on top of the old text.
- **Decisions table.** Update the changed rows to the new decision. Add a `Changed` note on those rows with the date, the previous decision and why it changed, so the history of the reasoning is not lost. Add rows for new decisions. Record each decision as I made it, even where it differs from your recommendation.
- **Change log.** Add a short `Change log` section at the end (create it if missing) with one entry per amendment: date, what changed, why, and links to related commits or PRs if known. Never delete earlier entries.
- **Status.** If the spec was `Implemented`, set it back to `Approved` while the amendment is pending (noting "amended <date>"), and to `Implemented` when done. Leave the header's author and original date as they are; add an `Amended` date.
- **Language and location** stay as in the existing spec and CLAUDE.md.
- **Only if superseding:** mark the old spec `Superseded by <new file>`, touching nothing else in it, and write the new spec following the structure from `/feature` section 5, linking back to the old one.

Mention in the spec's change log which criteria are new or changed. Then implement without waiting for another OK (my plan approval is the OK), but never in this conversation's context:
1. `BASE=$(git rev-parse HEAD)`. Launch the `implementer` agent (runs on Sonnet, fresh context) with only: the spec path, the project root, `BASE` and the new/changed criteria (existing tests whose behavior changed are updated in its RED step, before the freeze). Never pass the interview, the plan or implementation ideas.
2. If it returns `NEEDS_USER`: ask me that question (with its recommendation), then send my answer to the same agent (SendMessage to its id) so it continues. If I must unlock tests: `! node ~/.claude/harness/bin/tdd-guard.mjs unlock`.
3. When it returns `DONE`: check `git status --short` shows the changes and its Verification block is PASS; then show me the report in my language and remind me to unlock the tests when satisfied, to tell you when to commit / open the PR, and that I can go back to a cheaper model (`/model sonnet`). Do not commit unless I ask.
