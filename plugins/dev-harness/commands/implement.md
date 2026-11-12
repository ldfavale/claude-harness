---
description: Implement an approved spec with TDD (independent test-writer, frozen tests), verification and review, delegated to the `implementer` agent on Sonnet. "light" mode for small changes.
argument-hint: <spec path> | light <what to change>
---

Request: $ARGUMENTS

If it is empty, ask for the spec path (or `light <change>`) and stop.

## 0. Preflight (you, in the main session)
- Mode: **full** when given a spec; **light** when the argument starts with `light` or the change is trivial (global routing rules).
- Check the branch: if on `main`/`master`, create the right branch (see global rules) before anything else.
- `BASE=$(git rev-parse HEAD)` for the review range.

## Full mode: delegate
Follow **"Running the implementer"** below with the spec path. Do not implement in the main session.

## Running the implementer (also used by /feature and /modify-feature after approval)
1. Launch the `implementer` agent with only: the spec path, the project root, `BASE`, and for an amended spec the new/changed criteria (from its change log). Never pass the interview, your plan or implementation ideas: the spec is the handoff, and its fresh context keeps the work unbiased and cheap.
2. If it returns `NEEDS_USER`: ask the user that question (with its recommendation), then send the answer to the same agent (SendMessage to its id) so it continues where it stopped. Repeat as needed. If the answer requires the user to unlock tests, tell them: `! node ~/.claude/harness/bin/tdd-guard.mjs unlock`.
3. When it returns `DONE`: don't trust the claim blindly; check `git status --short` shows the changes and the report's Verification block is PASS. Then present the report to the user in their language, and ask them to:
   - run `! node ~/.claude/harness/bin/tdd-guard.mjs unlock` when satisfied (tests stay frozen until then);
   - say when to commit / open the PR (never commit unless asked);
   - optionally switch back to a cheaper model (`/model sonnet`) if this session was on Opus for planning.

## Light mode (inline, no agents unless needed)
- If the change turns out to touch decisions, sensitive areas or more than a few files, stop and propose `/feature` or `/modify-feature`.
1. Bug: follow `systematic-debugging` to find the root cause; write a failing test that reproduces it (no lock needed). Small change without behavior to test: skip the test and say so.
2. Fix → the test passes → `/verify` (only the checks that apply).
3. Only if the diff is > ~150 lines or touches sensitive areas: launch `code-reviewer` (and `/security-review` if security-relevant); evaluate findings with `receiving-code-review`.
4. Report in 3-5 lines: what changed, verification, review (if any), manual steps.
