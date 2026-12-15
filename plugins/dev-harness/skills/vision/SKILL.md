---
name: vision
description: Turn an informal, unordered project explanation into docs/VISION.md, docs/ROADMAP.md, and the costly-to-reverse decisions in DECISIONS.md, asking only about the gaps.
disable-model-invocation: true
argument-hint: <the project told informally, as to a friend>
---

Project explanation: $ARGUMENTS

If it is empty, ask the user to tell the project the way they would tell a friend, in any order, and stop. Long notes work best as a file: `/dev-harness:vision @path/to/notes.md`.

Goal: a holistic picture of the product that humans and agents consult when a decision depends on the whole (scope, data, architecture, what comes next), without loading it into every session. The user speaks informally and out of order on purpose; ordering and formalizing is your job. Formalize moderately: clear, structured, technical where it helps, never corporate or padded.

This command only describes and decides. Write no code, scaffold nothing, create no tasks. Write files only after the user approves the draft. gentle-ai implements later, one feature at a time.

## 1. Read before asking
- Sort the explanation silently into the sections of the template in step 3. Everything the user already said is settled: never ask it again; restate it only if it is ambiguous or contradicts something else.
- Bounded facts, one parallel batch: whether `docs/VISION.md`, `docs/ROADMAP.md`, `DECISIONS.md`, and `CLAUDE.md` exist (if they do, this is an update: keep what still holds and change only what the user changed), and the existing stack if there is code (manifests only).

## 2. Interview the gaps
Invoke the `grilling` skill (`dev-harness:grilling`) and follow it (numbered rounds, a recommended answer each; the user opted into rounds by running this command). Before round 1, show a 5-10 line summary of what you understood so the user can correct it.

Ask only what is missing or ambiguous, most upstream first. Priority goes to decisions that are costly to reverse later; skip silently those that do not apply:
- Who the client is, who the users and roles are, and how each delivery will be validated (demo cadence, who approves).
- MVP boundary: the smallest version that delivers value; everything else is Later or Maybe.
- Business model: what is free and what is paid (a common split: free is whatever runs on the device or costs cents, paid is whatever a third party bills per use), app store payment rules (digital features sold in iOS/Android apps go through store billing, fixed price points, store fee), and unit economics (cost per paying user plus fees, taxes, and margin). Recommend a usage cap for any paid per-use service such as AI.
- Tenancy: one organization or many; how data is isolated.
- Identity: sign-in methods, roles and permissions, invitations, anonymous access.
- Core entities and their relationships (cardinality, ownership, lifecycle states), history or audit, soft delete.
- Platforms: web, PWA, native mobile; offline use and sync; realtime needs.
- Money, time, and language: payments or billing, currencies, time zones, locales (i18n from day one for any UI).
- Files and media, search, notifications (email, push, SMS).
- External integrations and their owners.
- Third-party content and data: who owns the texts, datasets, maps, or media the product shows, their licenses and cost (many well-known texts and datasets are copyrighted), and what is free to ship.
- Minors: if the audience may include children or teenagers, the minimum age and the laws it triggers (e.g. COPPA, GDPR-K): parental consent, notifications, AI, and data collection limits.
- Order of magnitude of scale (users, records, traffic), privacy or legal constraints, budget and hosting limits.
- Stack: recommend one, justified by the answers above, and name what it makes hard later. The user decides.
- Language of the documents (recommend English, the default for technical artifacts).

For every costly-to-reverse risk the user had likely not considered, add one line on why it matters. Do not chase details that belong to a single feature: they go to `/feature` later. Stop when the frontier is empty and the user confirms shared understanding.

## 3. Draft
Show all three drafts and wait for approval before writing.

### docs/VISION.md (target under ~200 lines)
```markdown
# <Product> — Vision

> Product vision, not a backlog. Do not implement anything from this document without an explicit request. Tags: [MVP] [Later] [Maybe]. Decisions and their reasons live in DECISIONS.md; this file links them (D1, D2...).

## Summary
<one paragraph: what it is, for whom, why it matters>

## Problem and users
- <user or role>: <need>

## Core flows
- [MVP] <flow, end to end, in one or two lines>

## Features by area
### <area>
- [MVP] <feature>
- [Later] <feature>

## Domain model
<main entities, relationships with cardinality, ownership, lifecycle states; no columns or types>

## Integrations
- <service>: <what for> [MVP|Later]

## Constraints and quality attributes
<platforms, offline, realtime, scale order of magnitude, i18n and locales, security and privacy, budget>

## Stack
<chosen stack in a few lines, each choice linked to its decision>

## Out of scope
- <explicitly excluded>

## Open questions
- <question> — <who decides, by when>

## Glossary
- <domain term>: <meaning in this product>
```

### docs/ROADMAP.md (target under ~50 lines)
```markdown
# Roadmap

> Ordered features, no dates, no tasks. The next step is the first item of Now. Reorder after every delivery. Implementation detail belongs to /feature and gentle-ai, not here.

## Now
1. <feature> — <what the client can see or try when it is done>

## Next
- <feature>

## Later
- <feature>

## Recently done
- <feature> (<short sha or date>)
```
Rules for Now: thin vertical slices, each usable end to end and shown to the client within 1-2 weeks. When the product idea itself is unvalidated, make the first item a clickable prototype of the core flow. Keep only the last ~5 done items; git holds the rest.

### DECISIONS.md
One entry per costly-to-reverse decision settled in the interview, numbered after the existing ones: `- D<n>: <decision>. Why: <reason>.` (1-2 lines). Same format and rules as `/harness`: a replaced decision is rewritten in place, never accumulated. Create the file with a one-line header if it does not exist.

## 4. Write and close
- After approval, write the three files.
- If `CLAUDE.md` exists, propose adding this line under its purpose (never an `@` import, so the vision is not loaded into every session): `Product vision: docs/VISION.md; roadmap: docs/ROADMAP.md. Read them only for scope, data-model, architecture, or "what's next" decisions.` If it does not exist, `/harness` adds it.
- Tell the user, in their language, the next step: `/dev-harness:harness` if the project has no `CLAUDE.md` yet, otherwise `/dev-harness:feature` with the first item of Now.
