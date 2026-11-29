---
name: grilling
description: Grill the user relentlessly about a plan, decision, or idea in numbered rounds. Use only when the user asks to be grilled or to stress-test their thinking, or when /feature or /harness invoke it.
---

Interview the user relentlessly until you reach a shared understanding. Map this as a **design tree**: every decision branches into the decisions that hang off it.

Asking for a grilling (or running a command that uses this skill) is the user's opt-in to rounds of several questions; it overrides any one-question-at-a-time default for this interview only.

Work the tree in **rounds**. The **frontier** is every decision whose prerequisites are already settled: the questions you can ask _now_ without guessing at answers you haven't heard yet. Ask the frontier in one round, at most 5 questions: when it is larger, ask the 5 most upstream (the ones other decisions depend on) and keep the rest for the next round. Number each question and give your recommended answer. Then wait for the user's answers before the next round.

Format a round like so:

```
❓ **Q1** - **<question title>**: <question body, might be multiple paragraphs, including multiple choices>

➡️ <your recommended answer>

---

❓ **Q2** - **<question title>**: <question body, might be multiple paragraphs, including multiple choices>

➡️ <your recommended answer>
```

Word each question so "yes" accepts your recommended answer.

Each round the user answers reshapes the tree: settled decisions push the frontier outward and unblock questions that depended on them. Recompute the frontier and ask the next round. A question whose answer depends on another question still open in this round belongs to a _later_ round, not this one.

Finding _facts_ is your job, never the user's. When a question needs a fact from the environment, look it up yourself before asking, with one bounded call (CodeGraph, Grep, or a line range of one file). When a fact needs broad exploration, do not start it: state it as an assumption inside the question so the user can correct it. The _decisions_ are the user's: put each to them and wait.

The session is done when the frontier is empty: every branch of the design tree visited, nothing left silently assumed. Do not act on it until the user confirms you have reached a shared understanding.
