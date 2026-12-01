---
name: house-rule-variants
description: "Blackjack house-rule options (decks, S17/H17, DAS, surrender, payouts, re-splitting, penetration), what each does to the house edge, and the lab's default rule set. Use when choosing or configuring rules, or explaining why strategy changes between casinos."
---

# House-rule variants

## Lab default rule set (confirm with the owner; record in `Docs/blackjack/house-rules.md`)
| Rule | Default |
|---|---|
| Decks | 6 |
| Dealer soft 17 | **Stands (S17)** |
| Blackjack pays | **3:2** |
| Double | Any first two cards |
| Double after split (DAS) | Yes |
| Re-split | Up to 4 hands; aces not re-split |
| Hit split aces | No (one card each) |
| Surrender | None for the POC (late surrender is an option) |
| Dealer peeks | Yes (US hole card) |
| Penetration | 75% (reshuffle when fewer than 25% of cards remain, i.e. 78 of 312) |

## Approximate effect on the house edge (positive = worse for the player)
Baseline: 6-deck S17 DAS 3:2, no surrender, about **0.40–0.45%** house edge with perfect basic strategy.
| Change | Effect |
|---|---|
| Dealer hits soft 17 (H17) | +0.2% |
| Blackjack pays 6:5 instead of 3:2 | +1.4% |
| No double after split | +0.14% |
| Late surrender allowed | −0.05 to −0.08% |
| Re-split aces allowed | −0.08% |
| Double on 10–11 only | +0.2% |
| 8 decks instead of 6 | +0.02% |
| Single deck instead of 6 | about −0.5% |
These are rules of thumb, so verify exact figures with a house-edge calculator (e.g. Wizard of Odds) before
using them as test thresholds.

## Strategy impact
Rules change the correct play. H17, DAS and surrender change specific cells in the chart; see
`basic-strategy-charts` for the differences. Every strategy answer must state its rule set.
