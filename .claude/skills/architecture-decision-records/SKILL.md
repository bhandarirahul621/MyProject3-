---
name: architecture-decision-records
description: "Write short Architecture Decision Records (ADRs) for the Blackjack Strategy Lab in Docs/adr/. Use whenever a technical choice is made or changed (framework vs none, card source, hosting, testing tools, simulation approach)."
---

# Architecture decision records

File: `Docs/adr/NNNN-kebab-title.md` (0001, 0002...). Never edit an accepted ADR's decision. Write a new one
that supersedes it and link both.

```markdown
# ADR NNNN: <decision in a few words>
Date: YYYY-MM-DD · Status: Proposed | Accepted | Superseded by NNNN

## Context
What problem or force makes a decision necessary? (2–5 sentences, plain language)

## Options considered
1. <option> (pros / cons)
2. <option> (pros / cons)

## Decision
We will <...>.

## Consequences
What gets easier, what gets harder, what we must watch.
```

Starter ADRs for the POC: 0001 static site, no framework or build; 0002 card-source interface (API for play,
local for simulation); 0003 Node built-in test runner; 0004 simulator in a Web Worker with a seeded RNG.
Add a one-line entry to the Decisions log in `Docs/project-status.md` for each ADR.
