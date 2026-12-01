---
name: card-counting-systems
description: "How card counting works, covering the Hi-Lo tag values, running count, true count, deck estimation, index plays (Illustrious 18 style), bet ramps and the cut card. Use when specifying or reviewing counting features, count-based strategy deviations, or count-based betting in the Blackjack Strategy Lab."
---

# Card counting

## Why it works (one paragraph for the student)
Tens and aces favour the player: more blackjacks (paid 3:2) and more dealer busts. Low cards favour the
dealer. Tracking which cards have gone tells you when the remaining shoe is rich in high cards, which is
when to bet more and make a few strategy changes.

## Hi-Lo tags
| Cards | Tag |
|---|---|
| 2, 3, 4, 5, 6 | +1 |
| 7, 8, 9 | 0 |
| 10, J, Q, K, A | −1 |
A full deck sums to 0 (balanced count).

- **Running count (RC)**: sum of tags of every card *seen* (including the dealer's hole card once revealed). Reset to 0 on a reshuffle.
- **Decks remaining** = cards remaining ÷ 52 (the API's `remaining` field gives this exactly; human counters estimate it).
- **True count (TC)** = RC ÷ decks remaining. Convention: **floor** (round toward −∞) for betting; state the rounding used.
- Rule of thumb: each +1 TC is worth about **+0.5%** to the player, so player edge ≈ −0.5% + 0.5% × TC.

## Index plays (Hi-Lo, multi-deck; deviate when TC ≥ index unless noted)
| Hand vs up card | Deviation | Index |
|---|---|---|
| Insurance | Take | +3 |
| 16 vs 10 | Stand | 0 (positive) |
| 15 vs 10 | Stand | +4 |
| 10,10 vs 5 | Split | +5 |
| 10,10 vs 6 | Split | +4 |
| 10 vs 10 | Double | +4 |
| 12 vs 3 | Stand | +2 |
| 12 vs 2 | Stand | +3 |
| 11 vs A | Double | +1 (S17) |
| 9 vs 2 | Double | +1 |
| 10 vs A | Double | +4 |
| 9 vs 7 | Double | +3 |
| 16 vs 9 | Stand | +5 |
| 13 vs 2 | Hit | below −1 |
| 12 vs 4 | Hit | below 0 |
| 12 vs 5 | Hit | below −2 |
| 12 vs 6 | Hit | below −1 |
| 13 vs 3 | Hit | below −2 |
These are the commonly published "Illustrious 18" values from memory. **Verify against a published
source before using them as test oracles**, as exact indices vary slightly by rules.

## Bet ramp (example, 1–8 spread)
| TC (floored) | ≤ +1 | +2 | +3 | +4 | ≥ +5 |
|---|---|---|---|---|---|
| Bet (units) | 1 | 2 | 4 | 6 | 8 |
Variants: **Wonging** (only play when TC ≥ +1 or +2). Report results per 100 hands and per unit wagered.

## Cut card / penetration
Deeper penetration (more cards dealt before reshuffle) makes counting stronger. Lab default: 75%.
