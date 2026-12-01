# Basic Strategy Chart: LAB-6D-S17

_Author: Vic "The Count" Moreno. **Assumes LAB-6D-S17**: 6 decks, dealer stands on soft 17, DAS allowed,
double any two cards, no surrender, US peek (so these are "after the dealer has checked for blackjack" decisions),
re-split to 4 hands, split aces one card. Total-dependent strategy (the cards that make up a total don't matter,
except for pairs)._

Checked against the Wizard of Odds "4-deck to 8-deck" chart (dealer stands on soft 17, DAS, no surrender).
If any rule changes, this chart may change; see section 6.

## 1. Codes

| Code | Meaning | If that action is not legal |
|---|---|---|
| **H** | Hit | (always legal on an unfinished hand below 21) |
| **S** | Stand | (always legal) |
| **D** | Double | **Hit** |
| **Ds** | Double | **Stand** |
| **P** | Split | Play the hand by its **total**: look it up in the hard table (or soft 12 for A,A) |

Columns are the dealer's **up card**: `2 3 4 5 6 7 8 9 10 A` (J, Q, K are "10").

## 2. Hard totals (no ace counted as 11)

| Hard | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | A |
|---|---|---|---|---|---|---|---|---|---|---|
| 4 | H | H | H | H | H | H | H | H | H | H |
| 5 | H | H | H | H | H | H | H | H | H | H |
| 6 | H | H | H | H | H | H | H | H | H | H |
| 7 | H | H | H | H | H | H | H | H | H | H |
| 8 | H | H | H | H | H | H | H | H | H | H |
| 9 | H | D | D | D | D | H | H | H | H | H |
| 10 | D | D | D | D | D | D | D | D | H | H |
| 11 | D | D | D | D | D | D | D | D | D | H |
| 12 | H | H | S | S | S | H | H | H | H | H |
| 13 | S | S | S | S | S | H | H | H | H | H |
| 14 | S | S | S | S | S | H | H | H | H | H |
| 15 | S | S | S | S | S | H | H | H | H | H |
| 16 | S | S | S | S | S | H | H | H | H | H |
| 17 | S | S | S | S | S | S | S | S | S | S |
| 18 | S | S | S | S | S | S | S | S | S | S |
| 19 | S | S | S | S | S | S | S | S | S | S |
| 20 | S | S | S | S | S | S | S | S | S | S |
| 21 | S | S | S | S | S | S | S | S | S | S |

Hard 4 only occurs as 2,2 when splitting isn't legal. Hard 21 never needs a lookup (auto-stand), but the row exists so
every lookup succeeds.

## 3. Soft totals (an ace counted as 11)

| Soft | Two-card form | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | A |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 12 | A,A (only if split not legal) | H | H | H | H | H | H | H | H | H | H |
| 13 | A,2 | H | H | H | D | D | H | H | H | H | H |
| 14 | A,3 | H | H | H | D | D | H | H | H | H | H |
| 15 | A,4 | H | H | D | D | D | H | H | H | H | H |
| 16 | A,5 | H | H | D | D | D | H | H | H | H | H |
| 17 | A,6 | H | D | D | D | D | H | H | H | H | H |
| 18 | A,7 | S | Ds | Ds | Ds | Ds | S | S | H | H | H |
| 19 | A,8 | S | S | S | S | S | S | S | S | S | S |
| 20 | A,9 | S | S | S | S | S | S | S | S | S | S |
| 21 | A,10 / multi-card | S | S | S | S | S | S | S | S | S | S |

## 4. Pairs (two cards of equal value, split legal)

| Pair | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | A |
|---|---|---|---|---|---|---|---|---|---|---|
| 2,2 | P | P | P | P | P | P | H | H | H | H |
| 3,3 | P | P | P | P | P | P | H | H | H | H |
| 4,4 | H | H | H | P | P | H | H | H | H | H |
| 5,5 | D | D | D | D | D | D | D | D | H | H |
| 6,6 | P | P | P | P | P | H | H | H | H | H |
| 7,7 | P | P | P | P | P | P | H | H | H | H |
| 8,8 | P | P | P | P | P | P | P | P | P | P |
| 9,9 | P | P | P | P | P | S | P | P | S | S |
| 10,10 | S | S | S | S | S | S | S | S | S | S |
| A,A | P | P | P | P | P | P | P | P | P | P |

Every non-P cell equals the hard/soft table cell for that pair's total (5,5 = hard 10, 9,9 = hard 18, and so on).
So "split if P, otherwise look up the total" gives the same answer as reading this row.

## 5. Lookup algorithm (the developer implements exactly this)

```
input: hand cards, dealer up card, rules, legal actions
1. If the hand total is 21 → no decision (auto-stand).
2. up = "10" for 10/J/Q/K, "A" for ace, else the number.
3. If the hand is exactly two cards of equal value AND "split" is legal
   AND PAIRS[pairKey][up] === "P"                      → split.
4. Compute { total, soft } (rules-spec §1).
   code = soft ? SOFT[total][up] : HARD[total][up]      (soft total 12..21, hard total 4..21)
5. Resolve the code against the legal actions:
   H → hit;  S → stand;
   D → double if legal, else hit;
   Ds → double if legal, else stand.
```

Fallback rules, stated plainly:
- **D → H** when doubling isn't legal (3+ cards, split aces, DAS off, bankroll short).
- **Ds → S** when doubling isn't legal.
- **P not legal** (already 4 hands, or bankroll short) → play the total: 8,8 → hard 16; 2,2 → hard 4; A,A → soft 12.
- **Multi-card soft hands use the total.** A,2,4 = soft 17 → A,6 row → vs 5 the code is D, which becomes **hit**.
  A,3,4 = soft 18 vs 4 → Ds → **stand**. A,2,3,2 = soft 18 vs 9 → **hit**.
- **Multi-card hard hands use the total.** 10,2,4 = hard 16 vs 10 → hit. (Composition-dependent exceptions are
  deliberately ignored in the first draft.)
- **After a split**, two-card hands use the same tables (DAS means D is still legal; e.g. split 8s, get 8,3 vs 6 → double).

### Machine-ready tables (same content as sections 2–4; columns 2,3,4,5,6,7,8,9,10,A)

```js
// LAB-6D-S17 basic strategy. Column order matches UP.
export const UP = ['2','3','4','5','6','7','8','9','10','A'];
const r = (s) => s.trim().split(/\s+/);   // helper: "H D D" -> ['H','D','D']

export const HARD = {
  4:  r('H H H H H H H H H H'),
  5:  r('H H H H H H H H H H'),
  6:  r('H H H H H H H H H H'),
  7:  r('H H H H H H H H H H'),
  8:  r('H H H H H H H H H H'),
  9:  r('H D D D D H H H H H'),
  10: r('D D D D D D D D H H'),
  11: r('D D D D D D D D D H'),
  12: r('H H S S S H H H H H'),
  13: r('S S S S S H H H H H'),
  14: r('S S S S S H H H H H'),
  15: r('S S S S S H H H H H'),
  16: r('S S S S S H H H H H'),
  17: r('S S S S S S S S S S'),
  18: r('S S S S S S S S S S'),
  19: r('S S S S S S S S S S'),
  20: r('S S S S S S S S S S'),
  21: r('S S S S S S S S S S'),
};

export const SOFT = {
  12: r('H H H H H H H H H H'),
  13: r('H H H D D H H H H H'),
  14: r('H H H D D H H H H H'),
  15: r('H H D D D H H H H H'),
  16: r('H H D D D H H H H H'),
  17: r('H D D D D H H H H H'),
  18: r('S Ds Ds Ds Ds S S H H H'),
  19: r('S S S S S S S S S S'),
  20: r('S S S S S S S S S S'),
  21: r('S S S S S S S S S S'),
};

// Key = value of one card of the pair: '2'..'10', 'A'
export const PAIRS = {
  '2':  r('P P P P P P H H H H'),
  '3':  r('P P P P P P H H H H'),
  '4':  r('H H H P P H H H H H'),
  '5':  r('D D D D D D D D H H'),
  '6':  r('P P P P P H H H H H'),
  '7':  r('P P P P P P H H H H'),
  '8':  r('P P P P P P P P P P'),
  '9':  r('P P P P P S P P S S'),
  '10': r('S S S S S S S S S S'),
  'A':  r('P P P P P P P P P P'),
};
```
If the Markdown tables and this block ever disagree, the **Markdown tables win** and the block is a bug.
QA (`strategy-table-verification`) checks the code against the Markdown tables cell by cell: 18 hard rows + 10 soft
rows + 10 pair rows, × 10 up cards = 380 cells.

## 6. Differences for other rules (not used in the first draft)

### 6a. Dealer hits soft 17 (`dealerHitsSoft17: true`), 6 decks, DAS, no surrender
Change only these cells; everything else stays as above.

| Hand | vs | LAB-6D-S17 | H17 |
|---|---|---|---|
| Hard 11 | A | H | **D** |
| Soft 18 (A,7) | 2 | S | **Ds** |
| Soft 19 (A,8) | 6 | S | **Ds** |

### 6b. Late surrender (`surrender: true`), only when surrender is legal
Codes: **Rh** = surrender, else hit · **Rs** = surrender, else stand · **Rp** = surrender, else split.
Check this overlay **before** step 3 of the algorithm. "Hard 16" here excludes 8,8 (8,8 follows the pair rule).

| Hand | S17 (6D) | H17 (6D) adds |
|---|---|---|
| Hard 16 (not 8,8) | Rh vs 9, 10, A | (same) |
| Hard 15 | Rh vs 10 | Rh vs A |
| Hard 17 | none | Rs vs A |
| 8,8 | none (always split) | Rp vs A |

### 6c. No double after split (`das: false`)
| Pair | Split vs (else use the total) |
|---|---|
| 2,2 and 3,3 | 4, 5, 6, 7 (hit vs 2, 3) |
| 4,4 | never (hit) |
| 6,6 | 3, 4, 5, 6 (hit vs 2) |
Other pairs unchanged.

Sources: Wizard of Odds 4–8-deck strategy pages (S17 and H17 charts); the H17 and surrender rows match the Wizard's
note "if the dealer hits soft 17 ... surrender 15, a pair of 8s, and 17 vs. dealer A, double 11 vs. dealer A,
double soft 18 vs. dealer 2, and double soft 19 vs. dealer 6". **Verify sections 6b and 6c against the Wizard of
Odds strategy calculator before switching those rules on.**

## 7. Other play strategy for the simulator: "Mimic the dealer"
Used as a bad-strategy benchmark. Exact rules:
- Never double, never split, never surrender.
- Hit while total < 17. At 17+ stand, **except** hit soft 17 if and only if `rules.dealerHitsSoft17` is true
  (under LAB-6D-S17: stand on soft 17).
- Blackjacks are still paid 3:2 (the player gets that, the dealer's "mimic" doesn't change payouts).
- The player still busts first: a player bust loses even if the dealer busts later. That is the house's whole edge
  in this game.
