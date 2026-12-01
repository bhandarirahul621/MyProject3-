---
name: delegation-routing
description: "Decide which Blackjack Strategy Lab specialist owns a question or task, and write a self-contained delegation brief. Use whenever delegating with the Agent tool."
---

# Delegation routing

## Who owns what
| Topic | Agent |
|---|---|
| What's in or out, features, priorities, acceptance criteria, success | `product-owner` (Priya) |
| Rules, payouts, strategy, counting, betting, odds, "is this correct blackjack?" | `blackjack-expert` (Vic) |
| File layout, interfaces, state model, API integration design, tech choices | `solution-architect` (Sam) |
| Writing or changing code in `site/` | `game-developer` (Jordan) |
| Tests, verification, simulation statistics, browser checks | `qa-tester` (Rita) |
| Netlify config, deploys, CI | `netlify-engineer` (Max) |

Mixed questions: split them. "Add surrender" means Vic (rule spec), then Jordan (build), then Rita (test).

## Brief template (specialists can't see the conversation)
```
Goal: <one sentence>
Context: <what the owner wants and why; decisions already made>
Read first: <files>
Constraints: <POC-simple, no frameworks, house rules, etc.>
Deliverable: <file path(s) or answer format>
Done when: <checkable criteria>
Report back: <summary, open questions, anything the owner must decide>
```

## Review on return
- Did it meet "done when"? Is anything unverified? Does blackjack logic need Vic's sign-off?
  Does code need Rita's tests?
