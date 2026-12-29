---
name: next
description: Weekly planning: close last week and propose one demoable goal for this week from docs/ROADMAP.md, optionally built around client requests or full review notes. Writes only the roadmap and decisions; no tasks or code.
disable-model-invocation: true
argument-hint: [optional: one or more client requests, full review notes (text or @file), or a focus for this week]
---

Input (optional): $ARGUMENTS

Goal: one small goal per week that can be shown, written in one place, so the user knows what to finish this week and what not to touch. This command chooses WHAT to show this week. `/feature` decides how each feature behaves; gentle-ai plans the tasks, implements, and reviews. Create no tasks, no feature documents, and no code.

## 0. Sort the input
The input can be empty, a focus for the week, one or more specific client requests, or the full notes of a client review. With review notes, sort every point into:
- **Feedback** on what was shown: used to close last week in step 2; do not ask again what the notes already answer.
- **Requests** (new features or changes): each becomes a roadmap item tagged `(client request)`, placed in the current phase or its release group; the urgent ones, or those for the next review, are candidates for this week.
- **Decisions** the client settled: `DECISIONS.md` entries.
- **Unclear** points: one question each.

Show the sorting in a few lines for the user to correct before planning. Specific requests skip the sorting: they are requests. When the notes hold commitments (acceptance criteria, promised dates), offer to save them as `docs/reviews/<date>.md`; warn first if the repo is public.

## 1. Read (one parallel batch, bounded)
- `docs/ROADMAP.md` (capacity, client reviews, This week, phases, Already built, Recently done) and `DECISIONS.md`. From `docs/VISION.md`, only the sections that touch the candidate work.
- What got done since the current This week section: `git log --oneline` over that period, and the checklist state of the gentle-ai feature documents under `odd/tasks/`.
- If `docs/ROADMAP.md` is missing, recommend `/dev-harness:vision` first; if the user declines, plan from what they tell you and create the roadmap with only the This week section.
- If the roadmap has no capacity, ask the hours available this week once and record them.

## 2. Close last week (skip on the first run)
Show in a few lines what This week promised and what git and the feature documents show as done. Ask what was shown, the feedback, what was learned, and what carries over. Then propose the roadmap changes: done items to Recently done (keep the last ~5); each module or feature that is complete and merged into the default branch to `## Already built`, one line each (create the section if it is missing); carried-over items, new items from feedback, reordering. A new project-level decision becomes a `DECISIONS.md` entry.

## 3. Propose this week
- **With requests**: build the week around them. When several do not fit in one week, ask the user which come first (the client's priority, if the notes say it) and leave the rest in the roadmap. Check each against `docs/VISION.md` and `DECISIONS.md`. If one is out of scope, contradicts a decision, or depends on unfinished foundations, say so and let the user choose: the smallest version that can be shown, the prerequisite first, or changing the decision. If one does not fit in one week, propose the part that can be shown this week and the path to the client's review date. A request that is new to the roadmap is added to it, tagged `(client request)`.
- **Without a request**: the next unfinished work of the current phase, riskiest and most valuable first. When the product has a user interface without i18n and the project did not opt out, setting it up comes early (each new screen makes it dearer): put it in this week, or say why it waits. In a Release phase, the "Release, must" items come first, then "Release, should"; "If time" only when those are empty or the user chooses it. On the first run of a project with nothing built, propose a clickable prototype of the core flow, to get feedback before building foundations; the user decides where it lives (an artifact, a design tool, or throwaway code).
- **Size**: it fits the hours of this week with margin for surprises. When in doubt, smaller: a finished small goal beats an unfinished big one.

Show the proposal in this shape and adjust it with the user until they approve:

```
Week of <date>: <goal in one line>
Show: <what the user or the client will see or try>
Done when: <outcome the user can verify>
Features:
- <feature> — /feature (open decisions: <which>) | straight to gentle-ai
Not this week: <tempting items explicitly left out>
Risks: <one line each, or none>
```

## 4. Write and close
- After approval, replace the `## This week` section of `docs/ROADMAP.md` with the approved proposal (create the section below the header note if it is missing) and apply the approved changes from step 2. Write the decisions to `DECISIONS.md`.
- Tell the user, in their language, the next step: `/dev-harness:feature <first feature>` for a feature with open decisions, or the request to paste into gentle-ai for one without.
