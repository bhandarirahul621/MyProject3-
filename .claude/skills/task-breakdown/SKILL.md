---
name: task-breakdown
description: "Split an owner request for the Blackjack Strategy Lab into small, ordered tasks, each owned by one specialist, with a clear definition of done. Use when a request needs more than one step or more than one role."
---

# Task breakdown

1. **Restate the goal** in one sentence the owner would agree with.
2. **List the deliverables**: files, decisions or answers that must exist at the end.
3. **Split into tasks** that one specialist can finish alone. Each task gets:
   - an owner (agent id), an input (files or specs it needs), an output (file or answer) and **done when...**
4. **Order by dependency**. Usual flow: scope (product-owner) → rules (blackjack-expert) →
   design (solution-architect) → build (game-developer) → verify (qa-tester) → ship (netlify-engineer).
5. **Mark parallel work**: tasks with no dependency between them can run at the same time.
6. **Size check**: if a task would touch more than ~3 files or mix two concerns, split it again.

Template:
| # | Task | Owner | Needs | Done when | Parallel with |
|---|---|---|---|---|---|
