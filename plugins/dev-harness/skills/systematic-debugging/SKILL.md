---
name: systematic-debugging
description: "Trigger: non-obvious bug, flaky or intermittent test, unexplained behavior, or after a fix attempt failed. Find the root cause before fixing. Skip for typos and obvious one-line fixes."
---

# Systematic Debugging

**No fix before you can state the root cause and the evidence for it.** A symptom patch is not a fix.

## 1. Investigate
- Read the whole error and stack trace, not just the first line. If output was filtered, open the full log. A second failure of the same command is the signal that the short form is not enough: read its full output before changing anything else.
- Reproduce it. If you cannot, gather more data; do not guess.
- Check what changed: diff, recent commits, dependencies, config, environment.
- Several components (CI → build → deploy, client → API → database): log what enters and leaves each boundary, run once, and find which boundary breaks before looking inside it. Log whether a secret is set, never its value.
- Bad value deep in the stack: trace it backwards, caller by caller, to where it originates, and fix it there. If reading is not enough, log the value with `new Error().stack` right before the failing operation.

## 2. Compare
Find similar code that works in this codebase, or the reference implementation. List every difference, however small.

## 3. Test one hypothesis
State it: "X is the cause because Y". Make the smallest change or probe that could prove it wrong, one variable at a time. If it fails, revert it and form a new hypothesis; never stack fixes. If you do not understand something, say so.

## 4. Fix
- First, a failing test through the public interface that reproduces the bug (a one-off script when there is no test framework).
- One change that addresses the cause. No unrelated refactoring.
- Run the focused test and the suite, and report observed results before claiming success.
- Remove the temporary instrumentation.

**After 3 failed fixes, stop.** Each fix surfacing a new problem elsewhere means the design is wrong: discuss it with the user before a fourth attempt.

## Flaky tests
Replace guessed delays (`sleep`, `setTimeout`) with polling for the actual condition, with a timeout whose error names what was awaited; read fresh state inside the loop. Prefer the test framework's own waiting helper. Keep a fixed delay only when timing itself is under test, with a comment explaining the number.

## No root cause found
If the cause is truly external or timing-dependent: record what you ruled out, handle it explicitly (retry, timeout, clear error), and add logging for the next occurrence. Say that the cause is unconfirmed.

## Stop signs
"Just try this", "it's probably X", "I'll test it afterwards", "one more attempt" after two failures, or the user saying "stop guessing": return to step 1.
