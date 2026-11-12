---
description: Plan a new feature — explore, grill me, then propose a plan. No code until approved.
argument-hint: <feature description>
---

Feature request: $ARGUMENTS

If the request above is empty, ask me what feature I want and stop.

Do NOT create, edit or delete any file (code, migrations, docs, memory) until I explicitly approve the plan. The first file to write after approval is the spec (see section 5).

## 1. Context
Follow the rules in this project's CLAUDE.md. If a MEMORY.md exists at the repo root, read it for current state, past decisions and known issues/baseline failures.

## 2. Explore (delegated)
Launch the built-in `Explore` agent (thoroughness "medium") with the feature request and this brief, so file reads stay out of the main context:
> Read CLAUDE.md, MEMORY.md, related specs in `specs/` and the code relevant to: <feature>. Return only (it must NOT write questions for me or ask me anything; deciding what to ask is the grilling step):
> 1. **Facts**: what already exists and can be reused (helpers, data access, validation schemas, components, DB tables, policies/permissions, tests), with file:line.
> 2. **Constraints** the code or docs impose (rules, conventions, past decisions, known issues).

Read only the few files you need to confirm a fact that changes the design.

## 3. Interview
Explore only reports facts; YOU interview me, using the `grilling` skill (invoke it with the Skill tool), before planning. Derive the design tree and the questions yourself from the request plus Explore's Facts and Constraints, in grilling's round format with a recommended answer each. Never relay Explore's output as questions, and never ask something that is in its Facts or Constraints (state it as an assumption instead, so I can correct it). Cover, where applicable:
- Goal and users/roles: what problem it solves and for whom.
- Scope: what is in, what is explicitly out (MVP vs later).
- Data: new tables/fields, who can read/write them, impact on existing data.
- UX: where it lives, empty/error/loading states, copy and language.
- Edge cases and failure modes.
- External services/integrations involved.
Stop when the remaining uncertainty no longer changes the design.

## 4. Plan
Then give me a plan with:
1. **Summary**: what we're building and the decisions taken in the interview.
2. **Implementation**: approach, following the project's architecture and conventions from CLAUDE.md. For each design decision, name the stack's conventional approach; flag any deviation and why.
3. **Data/schema** (if any): migrations, permissions/security rules, generated types, and any manual step I must run.
4. **Files**: each file to create/modify and what changes in it. Prefer reusing existing code over new code.
5. **Edge cases** and how each is handled.
6. **Acceptance criteria & verification**: numbered, testable criteria in Given/When/Then form (they are the only input of the independent `test-writer` in `/implement`, so they must cover behavior, edge cases and permissions by role), which ones need E2E, and manual checks. Don't count known baseline failures as regressions.
7. **Open questions**: only what is still undecided after the interview.
8. **Docs**: proposed updates to MEMORY.md (state, decisions + why, mistakes to avoid) and to CLAUDE.md only if a new permanent rule emerges.

Then wait for my approval.

## 5. After approval: write the spec before any implementation
Once I approve the plan, create the feature branch (`feat/<short-name>` from an up-to-date main; skip if already on a branch for this work). Then the first file you write is a design spec (a lightweight design doc / ADR), before any code, migration or config change.

**Location and format.** Follow the project's conventions from CLAUDE.md for where docs live and which language they use. If it defines none, use `specs/YYYY-MM-DD-short-name.md` (kebab-case, today's date) in English, and create `specs/README.md` once (naming, status values, "record the why and the decisions, not the code", never rewrite an old spec: mark it `Superseded by <file>` and write a new one).

**Structure.** Keep it as short as the feature allows; drop a section that has nothing to say rather than padding it:
1. **Header**: title, `Status` (`Draft` | `Approved` | `Implemented` | `Superseded by …`), date, author, links to related specs, issues or PRs.
2. **Context and problem**: what is wrong or missing today, for whom, and why now.
3. **Goals and non-goals**: what success looks like, and what is explicitly out of scope.
4. **Decisions**: a table (topic | decision | rationale). Record each decision as I made it in the interview, even where it differs from your first recommendation.
5. **Alternatives considered**: the realistic options and why each was not chosen. Mention established industry practice only when it was actually part of the discussion.
6. **Design**: the approach at the level of data model, interfaces and contracts, permissions and security, and user-facing behavior (including empty, error and loading states). No code dumps and no per-file change lists: the spec is the decision record, the code is the how.
7. **Risks and edge cases**: failure modes, compatibility, migration/backfill and rollback concerns, and how each is handled.
8. **Acceptance criteria and verification**: the numbered Given/When/Then criteria from the plan (testable without knowing the implementation), which need E2E, and what is checked by hand.
9. **Rollout**: ordering constraints, manual steps, feature flags or phases if any.
10. **Open questions**: anything still undecided, and who decides.

Then implement without waiting for another OK (my plan approval is the OK), but never in this conversation's context:
1. `BASE=$(git rev-parse HEAD)`. Launch the `implementer` agent (runs on Sonnet, fresh context) with only: the spec path, the project root and `BASE`. Never pass the interview, the plan or implementation ideas: the spec is the handoff.
2. If it returns `NEEDS_USER`: ask me that question (with its recommendation), then send my answer to the same agent (SendMessage to its id) so it continues. If I must unlock tests: `! node ~/.claude/harness/bin/tdd-guard.mjs unlock`.
3. When it returns `DONE`: check `git status --short` shows the changes and its Verification block is PASS; then show me the report in my language and remind me to unlock the tests when satisfied, to tell you when to commit / open the PR, and that I can go back to a cheaper model (`/model sonnet`).

