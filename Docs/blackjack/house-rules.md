# House Rules: Blackjack Strategy Lab, first draft

_Author: Vic "The Count" Moreno (blackjack-expert). Status: **authoritative for the first draft**. Date: 2026-12-01._

The owner hasn't supplied house rules (nothing in `knowledge/shared/` or `knowledge/blackjack-expert/`),
so these are the lab defaults. If the owner later drops a rule set into `knowledge/`, it wins and this file
gets updated.

Every other file in `Docs/blackjack/` refers to this rule set by its short name:

> **LAB-6D-S17** = 6 decks · dealer stands on soft 17 · blackjack pays 3:2 · double on any first two cards ·
> double after split allowed · re-split to 4 hands · split aces get one card, no re-split · no surrender ·
> US hole card with peek · no insurance offered · 75% penetration · one player seat · no burn card.

## 1. The rule table

| # | Rule | LAB-6D-S17 value | Config key | Notes |
|---|---|---|---|---|
| 1 | Number of decks | 6 (312 cards) | `decks` | |
| 2 | Dealer on soft 17 | **Stands** (S17) | `dealerHitsSoft17: false` | `true` = H17, supported for later |
| 3 | Blackjack payout | **3:2** (+1.5 units) | `blackjackPays: 1.5` | 6:5 would be `1.2` |
| 4 | Doubling | Any first two cards | `doubleAnyTwo: true` | `false` = hard 10 and 11 only (later) |
| 5 | Double after split (DAS) | Allowed | `das: true` | Not on split aces (see rule 8) |
| 6 | Splitting | Any two cards of equal **value** (K+Q counts as a pair) | n/a | |
| 7 | Re-splitting | Up to **4 hands** total (3 splits) | `maxHands: 4` | |
| 8 | Split aces | One card each, then done. No hit, no double | `hitSplitAces: false` | |
| 9 | Re-split aces | Not allowed | `resplitAces: false` | Ace drawn to a split ace stays as soft 12 |
| 10 | Surrender | **None** | `surrender: false` | `true` = late surrender, supported for later |
| 11 | Dealer hole card / peek | US style: hole card dealt, dealer peeks with A or 10-value up | fixed | Not a toggle in the first draft |
| 12 | Insurance / even money | **Not offered** in the first draft | fixed | Later feature |
| 13 | Penetration (cut card) | 75%: reshuffle when **fewer than 78** cards remain after a round | `penetration: 0.75` | |
| 14 | Burn card | None | fixed | Keeps counting simple |
| 15 | Seats | One player, heads-up against the dealer | fixed | |
| 16 | 21 after a split | Counts as 21, **not** blackjack (pays 1:1) | fixed | |
| 17 | Hands at 21 | Automatically stand (no further action offered) | fixed | Hitting 21 is never correct |

## 2. The rules config object (use exactly this in code)

```js
export const LAB_RULES = Object.freeze({
  decks: 6,
  dealerHitsSoft17: false,
  blackjackPays: 1.5,
  doubleAnyTwo: true,
  das: true,
  maxHands: 4,
  resplitAces: false,
  hitSplitAces: false,
  surrender: false,
  penetration: 0.75,
});
```

### What each key means (precisely)
| Key | Type | Meaning |
|---|---|---|
| `decks` | integer ≥ 1 | Decks in the shoe. Shoe size = `decks × 52`. |
| `dealerHitsSoft17` | boolean | `false`: dealer stands on every 17 (S17). `true`: dealer hits soft 17 (H17), stands on hard 17. |
| `blackjackPays` | number | Net win, in units of the bet, for a player natural that the dealer doesn't match. |
| `doubleAnyTwo` | boolean | `true`: double allowed on any two-card hand. `false`: only on two-card **hard** 10 or 11. |
| `das` | boolean | Double allowed on the first two cards of a hand created by a split (never on split aces while `hitSplitAces` is false). |
| `maxHands` | integer ≥ 1 | Maximum player hands in one round. Split is legal only while `hands.length < maxHands`. |
| `resplitAces` | boolean | May a split-ace hand that receives another ace be split again? |
| `hitSplitAces` | boolean | `false`: each split ace gets exactly one card and the hand is finished (no hit, double or split). |
| `surrender` | boolean | Late surrender: on the original two-card hand only, after the peek, before any other action; loses half the bet. |
| `penetration` | number in (0,1) | Fraction of the shoe dealt before the cut card. |

### Derived value: the cut-card threshold
```js
const cutCardRemaining = Math.round(rules.decks * 52 * (1 - rules.penetration)); // LAB-6D-S17: 78
// After a round is fully settled: if (remaining < cutCardRemaining) reshuffle and reset the running count.
```
`Math.round` avoids floating-point surprises such as `312 * (1 - 0.8) = 62.39999...`.
A round in progress is **always finished**, even if it goes past the cut card. Reshuffle happens only between rounds.

### Note for the architect (Sam)
The `state-modeling` skill's example `rules` object lacks `doubleAnyTwo`, `resplitAces` and `hitSplitAces`.
**This file supersedes it.** Fixed rules (peek, no insurance, no burn, one seat) are deliberately *not* keys in the
first draft. Adding `insurance: false` later is fine.

## 3. Bets and bankroll (applies to both the playable game and the simulator)
- One **unit** = the player's base bet. All payouts and EVs in these docs are in units.
- A double or split needs extra money equal to the hand's bet. If the bankroll can't cover it, that action is
  **not legal** (the strategy then uses its fallback, see `strategy-chart.md`). In the simulator, runs that use
  `bankroll: Infinity` never hit this.
- Table limits for betting systems: minimum 1 unit, maximum **500 units** per initial bet.

## 4. House edge for this rule set
About **0.40% to 0.43%** with perfect basic strategy (Wizard of Odds rounds 6D S17 DAS no-surrender 3:2 to 0.40%;
the cut card and total-dependent strategy add a few hundredths). Full reference values and tolerances are in
`expected-results.md`.

What each toggle would do (rules of thumb, positive = worse for the player; verify with the Wizard of Odds
house-edge calculator before using as a test threshold):

| Change from LAB-6D-S17 | Effect on house edge |
|---|---|
| `dealerHitsSoft17: true` | +0.22% |
| `das: false` | +0.14% |
| `blackjackPays: 1.2` (6:5) | about +1.4% |
| `surrender: true` (late) | about −0.06% |
| `resplitAces: true` | about −0.08% |
| `doubleAnyTwo: false` (10–11 only) | about +0.2% |
