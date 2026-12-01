---
name: strategy-table-verification
description: "Verify cell by cell that the code's basic-strategy decisions match the blackjack expert's chart for the configured house rules. Use after any change to strategy tables or rules, and before calling the hint feature done."
---

# Strategy table verification

1. Get the reference chart: `Docs/blackjack/` if Vic wrote one, else the `basic-strategy-charts` skill, for the
   rule set in use (decks, S17/H17, DAS, surrender).
2. Encode the reference as test data **independently** (don't import the app's table, or you're testing it against itself).
3. For every row (hard 5–21, soft A,2–A,9, pairs 2,2–A,A) × every dealer up card (2–A), call
   `strategyAction(...)` with all actions legal and compare.
4. Also test fallbacks: D when doubling isn't allowed (3 cards) → H; Ds → S; Rh with surrender off → H.
5. Output a mismatch table: `row | dealer | expected | actual`. Zero mismatches is the only pass.
6. Repeat for each supported rule variant (at least S17 and H17).
