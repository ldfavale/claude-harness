---
name: vision
description: Exhaustive grilling of an informal, unordered project explanation into docs/VISION.md, docs/ROADMAP.md (phases), and DECISIONS.md, covering every costly-to-reverse decision, edge case, and operational concern before development starts.
disable-model-invocation: true
argument-hint: <the project told informally, as to a friend, or @notes.md>
---

Project explanation: $ARGUMENTS

If it is empty, ask the user to tell the project the way they would tell a friend, in any order, and stop. Long notes work best as a file: `/dev-harness:vision @path/to/notes.md`.

Goal: understand exactly everything the user wants, complete the idea, ground it, and settle in advance every decision that saves time, money, and headaches later, for the user as developer, maintainer, and administrator of each part. The result is the minimum needed for a complete reference: what humans and agents consult when a decision depends on the whole, and what a development session starts from. Not extensive technical documentation.

The user speaks informally and out of order on purpose; ordering and formalizing is your job. Formalize moderately: clear, structured, technical where it helps, never corporate or padded.

**Be exhaustive.** This command runs once per project and replaces months of rework. Depth is the point: many rounds are expected (5-8 for a mid-size app). Never end because the answers feel sufficient; end only by the stop criterion in step 4. Only UI details of a single screen are left to `/feature`; anything that shapes data, architecture, cost, legal exposure, or operations is in scope now.

This command only describes and decides. Write no code, scaffold nothing, create no implementation tasks (gentle-ai plans and implements later, one feature at a time).

## 1. Map (before asking)
- Bounded facts, one parallel batch: whether `docs/VISION.md`, `docs/ROADMAP.md`, `DECISIONS.md`, and `CLAUDE.md` exist (if they do, this is an update: keep what holds, change what the user changed), and the existing stack if there is code (manifests only).
- Inventory: list every idea in the input as one line each, numbered (I1, I2...). Nothing is dropped; this list is checked again at the end.
- Group the ideas into functional modules (A, B, C...), each with what it includes.
- Show the user: a 5-10 line summary of the product, the module table, and an **agenda of themed rounds** that covers the checklist in step 2 for this project (e.g. foundations, data, domain model, capture/input, reference content, business and operations, scope and phases). The agenda is a plan, not a cap: rounds are added when answers open new branches. Ask the user to correct the summary and the agenda before round 1.

## 2. Rounds
Invoke the `grilling` skill (`dev-harness:grilling`) and follow it (numbered questions, a recommended answer each; the user opted into rounds by running this command). Everything the user already said is settled: never ask it again; restate it only if it is ambiguous or contradicts something else.

Checklist to cover across the agenda (skip silently what does not apply; it is a floor, not a ceiling: follow any branch the answers open):
- **Users and validation**: who the client is, users and roles, first audience (the user alone, closed test group, public), how each delivery is validated.
- **Capacity**: solo or team, hours per week, deadlines. It sizes the slices and phases.
- **Differentiator and references**: what makes this product unique; for each app the user cites as inspiration, what to take and what to avoid.
- **Invariants**: rules the product must never break (e.g. "user data is never lost", "source text is never altered"), with their technical consequences.
- **Platforms**: web, PWA, native mobile, tablet, desktop; offline use; realtime.
- **Identity and tenancy**: sign-in methods, mandatory or optional account, roles, invitations, one organization or many, data isolation.
- **Domain model**: core entities, relationships with cardinality, ownership, lifecycle states; whether the domain has standard identifiers or schemes (e.g. ISO codes, OSIS references, accounting codes) and their versions; ranges, hierarchies or flat lists; names vs stable ids (renaming must not break links).
- **Data lifecycle**: sync engine and conflict rule (which clock decides), deletion (soft delete, trash, retention, purge), version history and undo, backups (frequency, retention, restore test, a copy at another provider), export, import from tools the user already uses, account deletion (the app stores require it), retention of event or activity logs.
- **Files and media**: what is hosted vs linked, per-user and per-file limits, offline upload queue, behavior when a link dies.
- **Search and navigation**: what is searched where (device or server), filters, views.
- **Third-party content and data**: who owns each text, dataset, map, or media the product shows, its license (attribution, share-alike, non-commercial) and cost, what is free to ship, attribution screens.
- **Integrations**: each external service, its cost model, its limits, and a cheaper alternative (e.g. the OS share sheet instead of a messaging bot).
- **AI and per-use costs**: which features call paid services, quotas per user, grounding rules (what the AI may never generate).
- **Business model**: what is free and what is paid (a common split: free is whatever runs on the device or costs cents, paid is whatever a third party bills per use), app store payment rules (digital features sold in iOS/Android apps go through store billing, fixed price points, store fee; donations only for registered nonprofits), unit economics (cost per paying user plus fees, taxes, and margin), fixed monthly costs.
- **Security and privacy**: data sensitivity, encryption level (in transit, at rest, end-to-end and its recovery trade-off), who can read user content (admins included), content kept out of logs and error reports, privacy policy and terms.
- **Minors**: minimum age, the laws it triggers (e.g. COPPA, GDPR-K), age declaration, notifications and AI limits.
- **Operations (the user as administrator)**: admin panel or provider dashboards, error reporting, usage metrics without user content, cost alerts and spend limits, support channel, developer accounts and their cost, distribution of test builds.
- **Quality attributes**: speed targets, scale order of magnitude (designed for vs built for), i18n from day one (default locale, planned locales), accessibility, dark mode.
- **Stack**: recommend one, justified by the answers above, naming what it makes hard later and the alternative considered. The user decides.
- **Scope and phases**: MVP boundary (smallest version that delivers value to the first audience), number of phases, MVP split into slices each usable on its own, and a verifiable "done when" per phase.
- **Language of the documents** (recommend English, the default for technical artifacts).

Per module, name the edge cases and the technical and non-technical challenges the user is likely not seeing (one line each, why it matters), and turn each into a question or an open item.

**Research external facts.** Licenses, prices, plan limits, store rules, platform restrictions (e.g. what an iOS app cannot do), and open data sources change and are often misremembered. Look them up with the web tools you have (this overrides the grilling skill's one-bounded-call rule, which is about repository facts), prefer primary sources, and record each with its URL and the month read. Without web tools, mark the fact "unverified" and make it an open item.

**Track state every round.** After each round's answers, show in a few lines: decisions confirmed this round (numbered D1, D2... in order of confirmation), and the open items list, with new items the answers raised. Every open item carries a trigger: the round that will settle it, or the phase in which it must be decided.

## 3. Coverage review
When the agenda is done, check the inventory from step 1 item by item: every idea must be placed in a phase, marked Maybe, or marked Out. Also check the step 2 checklist for anything never discussed that the project needs. Present what is unplaced or untreated, with a proposed phase each, as one more round.

## 4. Stop criterion
Stop only when all of these hold: every agenda round is closed; every inventory item is placed; every open item is decided or carries a phase trigger; the user confirms shared understanding.

## 5. Draft
Show the three drafts and wait for approval before writing. Keep each to the minimum that stays complete: VISION about 300 lines at most; one line per DECISIONS entry where possible.

### docs/VISION.md
```markdown
# <Product> — Vision

> Product vision, not a backlog. Do not implement anything from this document without an explicit request. Tags: [MVP] [Later] [Maybe]. Decisions and their reasons live in DECISIONS.md; this file links them (D1, D2...). Phases live in docs/ROADMAP.md.

## Summary
<one paragraph: what it is, for whom, why it matters>

## Invariants
- <rule the product never breaks> — <technical consequence>

## Problem and users
- <user or role>: <need>

## Differentiator and references
<what makes it unique, one paragraph>
| App | Take | Avoid |
| --- | --- | --- |

## Modules
| Module | Includes |
| --- | --- |
<each item tagged [MVP] [Later] [Maybe]>

## Core flows
- [MVP] <flow, end to end, in one or two lines>

## Domain model
<entities, relationships with cardinality, ownership, lifecycle states, standard identifiers; no columns or types>

## Constraints and quality attributes
<platforms, offline, scale, i18n, security and privacy, minors, budget>

## Business model
<free vs paid, price logic, fixed costs>

## Operations
<admin, monitoring, metrics without content, cost alerts, support, store accounts>

## Stack
<chosen stack in a few lines, each choice linked to its decision>

## Risks and edge cases
| Area | Risk or edge case | Implication |
| --- | --- | --- |

## Out of scope
- <explicitly excluded>

## Open items
- <item> — <phase or trigger>

## Glossary
- <domain term>: <meaning in this product>

## Sources
- <name>: <url> (read <month year>)
```

### docs/ROADMAP.md
```markdown
# Roadmap

> Phases in order, no dates, no tasks. The current phase is marked; the next step is its first unfinished slice. Revise after every delivery. Implementation detail belongs to /feature and gentle-ai, not here.

Capacity: <hours per week, team>. Rough estimate: <only if the user asked>.

## Phase 0 — Foundations
Includes: <what must exist before features: repo, accounts, schema, sync, backups, cost alerts>
Done when: <verifiable outcome>

## Phase 1 — MVP (current)
- 1a <slice>: <includes> — Done when: <outcome the user can verify>
- 1b ...

## Phase 2 — <name>
Includes: <modules and items>

## Later phases
- <phase>: <includes>

## Recently done
- <slice or phase> (<short sha or date>)
```
Rules: each slice is usable end to end on its own and fits the user's capacity in a few weeks at most. When the product idea is unvalidated, the first slice is a clickable prototype of the core flow. Every inventory item appears in a phase, as Maybe in VISION, or in Out of scope.

### DECISIONS.md
One entry per decision confirmed in the interview, numbered after the existing ones: `- D<n>: <decision>. Why: <reason>.` Same format and rules as `/harness`: a replaced decision is rewritten in place, never accumulated. Create the file with a one-line header if it does not exist.

## 6. Write and close
- After approval, write the three files.
- If `CLAUDE.md` exists, propose adding this line under its purpose (never an `@` import, so the vision is not loaded into every session): `Product vision: docs/VISION.md; roadmap: docs/ROADMAP.md. Read them only for scope, data-model, architecture, or "what's next" decisions.` Also propose the invariants as rules in `CLAUDE.md`. If it does not exist, `/harness` adds both.
- Tell the user, in their language, the next step: `/dev-harness:harness` if the project has no `CLAUDE.md` yet, otherwise `/dev-harness:feature` with the first unfinished slice of the current phase.
