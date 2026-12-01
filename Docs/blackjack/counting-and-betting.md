# Counting and Betting Specification

_Author: Vic "The Count" Moreno. **Assumes LAB-6D-S17** (`house-rules.md`): 6 decks, S17, DAS, 3:2, no surrender,
peek, no insurance offered, 75% penetration, one seat. Betting systems use the round labels and settlement from
`rules-spec.md`._

## 1. Hi-Lo tags

| Card rank | Tag |
|---|---|
| 2, 3, 4, 5, 6 | **+1** |
| 7, 8, 9 | **0** |
| 10, J, Q, K, A | **−1** |

A full deck sums to 0, so a full 6-deck shoe sums to 0 (a "balanced" count). Test: tags of all 312 cards sum to 0.

## 2. Running count (RC)

- RC starts at **0** for a freshly shuffled shoe and is reset to **0** whenever the shoe is reshuffled.
- RC changes only for cards **seen**: every face-up card when it is dealt; the dealer's **hole card only when it
  is revealed** (at the peek if the dealer has blackjack, otherwise at the dealer's turn or at settlement).
  A face-down hole card is **never** counted, not even in the UI's "count" display, because the player can't see it.
- Because the hole card is always revealed by the end of a round (`rules-spec.md` §2), **after every round RC equals
  the sum of tags of all cards dealt since the last shuffle.** That is the QA invariant.

## 3. True count (TC)

```
cardsRemaining = cards still undealt in the shoe (not on the table, not discarded)
decksRemaining = cardsRemaining / 52            // exact; no half-deck rounding
TC (exact)     = RC / decksRemaining  =  RC × 52 / cardsRemaining
TC for betting = Math.floor(RC * 52 / cardsRemaining)   // floor = round toward −∞
```
- **Floor** for betting: +2.9 → +2; −0.3 → −1; exactly +3.0 → +3. Use `RC * 52 / cardsRemaining` (integers in the
  numerator) so exact multiples like RC = 6 with 104 cards left give exactly 3 with no floating-point error.
- The bet for a round uses RC and `cardsRemaining` **at BETTING**, after the previous round settled and after any
  reshuffle. At that moment there are no cards on the table, and `cardsRemaining ≥ 78`, so decks remaining ≥ 1.5.
- **Warning about published TC frequency tables:** many round the TC to the nearest whole number (+1.5 counts as +2).
  Those tables show about 20% of rounds at "+2 and up" for 6 decks / 75%; with **our floor** it's about 15%. Only compare
  against tables that state they floor (see `expected-results.md` note A).
- UI: show RC, decks remaining to 1 decimal, and exact TC to 1 decimal. The bet suggestion shows the floored TC.
- Playable game (Deck of Cards API): `cardsRemaining` is the API's `remaining` field after the last draw.

## 4. Hi-Lo bet ramp (1–8 spread)

| Floored TC at BETTING | ≤ +1 | +2 | +3 | +4 | ≥ +5 |
|---|---|---|---|---|---|
| Initial bet (units) | 1 | 2 | 4 | 6 | 8 |

```js
export function hiLoBet(tcFloor) {
  if (tcFloor >= 5) return 8;
  if (tcFloor === 4) return 6;
  if (tcFloor === 3) return 4;
  if (tcFloor === 2) return 2;
  return 1;
}
```
- Never sits out a round (no "Wonging" in the first draft).
- Doubles and splits multiply the hand's bet as normal (`rules-spec.md`).
- Why it works: player edge rises by roughly 0.5% per +1 TC, so from about TC +1 upward the player has the edge
  (LAB-6D-S17: edge ≈ −0.42% + 0.5% × TC; a rule of thumb, not exact).

## 5. Recommendation for the first draft: ramp + basic strategy only

**Vic's call: the simulator's "Hi-Lo" strategy = Hi-Lo bet ramp + unchanged basic strategy. No index plays yet.**

Why:
1. **It's the simplest correct thing.** One function (`hiLoBet`) and the basic-strategy player already built.
2. **It gives QA a perfect test.** Flat and Hi-Lo then make identical playing decisions, so on the same seed they
   see exactly the same cards. Each round's result per unit must be identical; only the bet size differs. Any
   difference beyond that is a bug, which makes it a clean, exact test (see `expected-results.md`).
3. **Most of the counter's edge comes from bet sizing.** With a 1–8 spread in a 6-deck game, the betting does the
   heavy lifting; the Illustrious 18 add roughly another 0.1–0.2% of initial-bet EV (estimate, from memory, so
   verify). Worth a later "Hi-Lo + I18" strategy so the owner can *see* that difference as its own experiment.
4. **Index numbers need verification and a rounding convention** (below) before they become test oracles.

## 6. Index plays (for the later "Hi-Lo + I18" strategy, NOT for the first draft)

Assumes 6 decks, S17, DAS, no surrender. Convention: compare the **exact** TC at decision time (RC includes
every card seen so far this round, hole card excluded until revealed) with the index:
- "Stand/Double/Split at ≥ n": deviate when `TC_exact ≥ n`, else use basic strategy.
- "Hit below n" rows: basic strategy is stand; **hit** when `TC_exact < n`.

The rounding convention (exact vs floored vs truncated TC at decisions) shifts results slightly; **verify which
convention the published indices were generated with** (Schlesinger, *Blackjack Attack*) before using them as
test oracles.

| # | Hand vs up | Basic play | Deviation | Index | Confidence |
|---|---|---|---|---|---|
| 1 | Insurance (A up) | No insurance | Take insurance | ≥ +3 | Confident (not applicable: no insurance in the first draft) |
| 2 | Hard 16 vs 10 | Hit | Stand | ≥ 0 | Confident |
| 3 | Hard 15 vs 10 | Hit | Stand | ≥ +4 | Confident |
| 4 | 10,10 vs 5 | Stand | Split | ≥ +5 | Confident |
| 5 | 10,10 vs 6 | Stand | Split | ≥ +4 | **Verify** (one source says +5) |
| 6 | Hard 10 vs 10 | Hit | Double | ≥ +4 | Confident |
| 7 | Hard 12 vs 3 | Hit | Stand | ≥ +2 | Confident |
| 8 | Hard 12 vs 2 | Hit | Stand | ≥ +3 | Confident |
| 9 | Hard 11 vs A | Hit | Double | ≥ +1 | Confident for S17 (H17 is about −1, where basic already doubles) |
| 10 | Hard 9 vs 2 | Hit | Double | ≥ +1 | Confident |
| 11 | Hard 10 vs A | Hit | Double | ≥ +4 | Confident for S17 (H17: +3) |
| 12 | Hard 9 vs 7 | Hit | Double | ≥ +3 | **Verify** (one source says +4) |
| 13 | Hard 16 vs 9 | Hit | Stand | ≥ +5 | Confident |
| 14 | Hard 13 vs 2 | Stand | Hit | below −1 | Confident |
| 15 | Hard 12 vs 4 | Stand | Hit | below 0 | Confident |
| 16 | Hard 12 vs 5 | Stand | Hit | below −2 | **Verify** (one source says −1) |
| 17 | Hard 12 vs 6 | Stand | Hit | below −1 | **Verify** (sources give −1 or −3) |
| 18 | Hard 13 vs 3 | Stand | Hit | below −2 | Confident |

"Confident" = matches my memory and at least two published lists (blackjackinfo.com and bj21.com, both
6D S17). **Verify** = published lists disagree; check against *Blackjack Attack* (Schlesinger) or a CVData-generated
index set before using as a test oracle. Index rows apply to hard totals that aren't pairs being split (8,8 vs 10
still splits); 10,10 rows are the only pair deviations. When an index says double but double isn't legal, hit.

## 7. Martingale: exact specification

Martingale is here to teach that betting progressions **don't change the edge**. It plays **basic strategy**.

### 7.1 Parameters (defaults)
| Parameter | Default | Meaning |
|---|---|---|
| `baseBet` | 1 unit | First bet of every progression |
| `tableMin` | 1 unit | Smallest allowed initial bet |
| `tableMax` | **500 units** | Largest allowed initial bet |
| `startingBankroll` | 1,000 units | Bankroll at the start of each session |
| `sessionRounds` | 1,000 rounds | A session ends after this many rounds, or at ruin |

### 7.2 The bet rule
Let `prevBet` = the previous round's **initial** bet and `net` = the previous round's net result (all hands,
doubles and splits included).
1. First round of a session: bet = `baseBet` (1).
2. `net > 0` (round **win**, including a blackjack): next bet = `baseBet`.
3. `net = 0` (round **push**): next bet = `prevBet` (unchanged).
4. `net < 0` (round **loss**, including a doubled loss or a split that lost overall): next bet = `2 × prevBet`.
   It doubles the previous *initial bet*, not the amount lost.
5. **Table maximum:** if `2 × prevBet > tableMax`, the progression has failed. The next bet resets to `baseBet` and
   the simulator increments a `tableMaxHits` counter. With base 1 and max 500, the bet sequence is
   1, 2, 4, 8, 16, 32, 64, 128, 256 and then resets: **9 straight losses cost 511 units**.

### 7.3 Bankroll rules
- Before placing each bet: if `bankroll < nextBet`, the session ends as **ruined**. No partial bet.
- During the round, a double or split is legal only if the bankroll (after the stakes already on the table) covers
  the extra bet. If it doesn't, the strategy falls back (`strategy-chart.md`: D→H, Ds→S, P→play the total).
- When a session ends (ruined, or `sessionRounds` played), record its result, then start a new session with a fresh
  `startingBankroll` and the progression back at `baseBet`. The **shoe continues** across sessions (the only
  reshuffle trigger is the cut card).
- The run stops when the total number of rounds reaches the requested N.
- **Test mode:** `startingBankroll: Infinity` (no ruin, no fallbacks). QA needs this for the exact comparison with
  flat betting. The table maximum still applies.

### 7.4 What to report for Martingale
EV per initial unit wagered (Σ net ÷ Σ initial bets), EV per round, average initial bet, sessions played,
**% of sessions ruined**, average session result, worst session, `tableMaxHits`, largest drawdown.

### 7.5 Flat and Hi-Lo use the same session machinery
Flat (always 1 unit) and Hi-Lo ramp use the same `startingBankroll` / `sessionRounds` settings, so results are
comparable. At 1,000 units, ruin for flat or the 1–8 ramp is practically impossible in 1,000 rounds.

## 8. Simulator strategy menu for the first draft

| Name in UI | Plays | Bets |
|---|---|---|
| Basic strategy (flat) | `strategy-chart.md` §2–5 | 1 unit always |
| Mimic the dealer | `strategy-chart.md` §7 | 1 unit always |
| Hi-Lo counting | Basic strategy (no index plays) | Hi-Lo ramp, §4 |
| Martingale | Basic strategy | Martingale, §7 |

## Changelog

**2026-12-01 (Vic):** added the warning in §3 about rounded vs floored true-count tables. My own reference figures for
TC frequency and the Hi-Lo bet came from a rounded table and were too high; they're corrected in `expected-results.md`
(#4–#8). No change to the spec itself: floor, the ramp and the Martingale rules stand as written.
