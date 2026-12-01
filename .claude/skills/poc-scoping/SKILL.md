---
name: poc-scoping
description: "Define and defend the scope of the Blackjack Strategy Lab proof of concept, deciding what's in, what's later, and what's out. Use when a new feature idea appears or the scope needs confirming."
---

# POC scoping

## Baseline POC (proposed; confirm with the owner)
**In (must have):**
1. Play one-player blackjack against a dealer in the browser, with Deck of Cards API cards and images.
2. Actions: hit, stand, double, split. Payouts follow the chosen house rules.
3. Basic-strategy hint button for the current hand.
4. Hi-Lo running count and true count display (toggleable).
5. Local simulator: choose strategy A vs strategy B, run N hands (default 1,000,000), show results with a margin of error.
6. Deployed on Netlify.

**Later:** surrender, insurance UI, multiple seats, bet-ramp editor, charts, saving sessions, mobile polish.
**Out:** real money, accounts or logins, backend or database, multiplayer.

## How to judge a new idea
Ask: (1) Does it help prove "we can test techniques"? (2) Is it cheap? (3) Does it add risk?
Yes/yes/no means it's in. Anything else goes on the *later* list, with the reason recorded.

Record scope in `Docs/product/scope.md`.
