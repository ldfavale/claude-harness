---
description: Run the project's Definition of done and report it with evidence. "Done" only if every check passed or is explained.
argument-hint: [optional: files or area that changed]
---

Scope from the user: $ARGUMENTS

Follow the `verification-before-completion` skill. Evidence before claims.

1. **Find the checks.** Read the `## Verification` section of the project's CLAUDE.md (commands, known baseline failures, when to run build/E2E, migration checks). If it doesn't exist, use the Definition of done section, or infer the obvious checks from the manifests (typecheck, tests, lint, build) and say that `/harness` should add the section.
2. **Decide what applies** from the change set (`git status` + `git diff --stat main...HEAD`): e.g. lint only touched files, build only when routes/config change, E2E only when a user flow or UI changed.
3. **Run each check** through `node ~/.claude/harness/bin/run-quiet.mjs --label <name> -- <command>`, in parallel when independent. Rerun a failing one without the wrapper only if its summary is not enough to diagnose.
4. **Compare with the baseline.** A failure listed as known baseline is not a regression; anything else is.
5. **Report** exactly:
```
Verification: PASS | FAIL
✓/✗/– <check> — <one-line result or reason it was skipped>
Regressions: <none | list>
Manual checks for the user: <e.g. visual check at 375px on the preview deploy, or none>
```
Never write PASS if any check failed or was skipped without a reason, and never base it on an earlier run.
