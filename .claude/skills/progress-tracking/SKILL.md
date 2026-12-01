---
name: progress-tracking
description: "Keep Docs/project-status.md current with the phase, the task board and the decisions log for the Blackjack Strategy Lab. Use after delegating, after results return, and when the owner asks where things stand."
---

# Progress tracking

The single source of truth is `Docs/project-status.md`. Update it:
- when tasks are created (status `todo`), started (`in progress`), finished (`done`) or blocked (`blocked: <reason>`);
- when a decision is made (append to the **Decisions log** with the date and a one-line reason, linking any ADR);
- when the phase changes (Scoping → Design → Build → Verify → Deploy).

Rules:
- One row per task: `| # | Task | Owner | Status |`.
- Never mark a task done without evidence (a file exists, tests passed, or the owner confirmed).
- Keep finished tasks for the current phase. Move older ones under a `## Done` heading.
