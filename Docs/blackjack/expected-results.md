# Expected Results: reference values for validating the simulator

_Author: Vic "The Count" Moreno, for Rita (QA). **Every number assumes LAB-6D-S17** (`house-rules.md`): 6 decks,
S17, 3:2, double any two, DAS, re-split to 4, split aces one card / no re-split, no surrender, US peek, no insurance,
75% penetration (reshuffle below 78 cards), one seat, total-dependent basic strategy (`strategy-chart.md`). Change
any rule and these references are void._

> "The house doesn't need luck. It has arithmetic." These numbers are what the arithmetic says. If the simulator
> disagrees twice with two different seeds, the simulator is wrong, not the arithmetic.

## 1. Definitions (compute exactly these)

| Metric | Formula |
|---|---|
| N | Number of **rounds** simulated |
| `net_i` | Round i's net result in units (sum over all hands, `rules-spec.md` §4) |
| `bet_i` | Round i's **initial** bet in units |
| **EV per round** | `Σ net_i / N` (units per round; ×100 = units per 100 rounds) |
| **EV per initial unit** (the "house edge" number; "EV per unit wagered" in these docs) | `R = Σ net_i / Σ bet_i`. For flat 1-unit betting it equals EV per round. |
| EV per total action | `Σ net_i / Σ (final stakes of all hands)`. Report only; no reference in the first draft. |
| `r_i` | Per-unit round result `net_i / bet_i` |
| SD | Sample standard deviation of `net_i` |
| Margin, EV per round | `m = 1.96 × SD / √N` |
| Margin, EV per initial unit (variable bets) | `m = 1.96 × sqrt( Σ (net_i − R·bet_i)² / (N−1) ) / ( mean(bet) × √N )` (ratio estimator; equals the line above for flat betting) |
| Blackjack frequency | rounds where the **player** has a natural ÷ N (includes natural-vs-natural pushes) |

## 2. How to pass or fail a reference check

There are two kinds of uncertainty, and the test allows for both:
1. **Simulation noise**: the run's own 95% margin `m` (shrinks as 1/√N).
2. **Reference uncertainty**: published figures come from slightly different assumptions (cut-card effect, exact
   re-split rules, rounding). That's the **band** given for each reference below.

**Pass** if the simulator's interval `[EV − m, EV + m]` **overlaps** the reference band.
**If it fails**, rerun with a different seed. **Fails twice → treat as a bug** and send it to Jordan with the seed.
Always report: N, seed, EV ± m, SD, pass/fail.

Margin cheat-sheet for flat betting (SD ≈ 1.15):

| N rounds | ± 95% margin | Big enough to catch... |
|---|---|---|
| 100,000 | ±0.71% | gross bugs only (e.g. blackjack paid 1:1, mimic vs basic) |
| 1,000,000 | ±0.23% | 6:5 payout (+1.4%), broken doubling |
| 10,000,000 | ±0.07% | S17/H17 swapped (0.22%), DAS off (0.14%) |

**Recommended N:** 1,000,000 for the everyday smoke test; **10,000,000 for the official basic-strategy check.**

## 3. Reference table

| # | Strategy (see `counting-and-betting.md` §8) | Metric | Reference value | Reference band (pass if CI overlaps) | Min N | Source / confidence |
|---|---|---|---|---|---|---|
| 1 | Basic strategy, flat 1 unit | EV per initial unit | **−0.42%** | **−0.48% to −0.34%** | 1M (10M official) | Wizard of Odds: 6D S17 DAS no-surrender 3:2 ≈ 0.40%; plus a few hundredths for the cut card and total-dependent play. Confident. |
| 2 | Basic strategy, flat | SD per round | **1.15** | 1.12 to 1.18 | 1M | Standard figure. Confident. |
| 3 | Mimic the dealer, flat | EV per initial unit | **−5.48%** | **−6.0% to −5.0%** | 1M | Wizard of Odds "mimic the dealer" 5.48%. Confident about the size; the exact rule set behind it is unstated, hence the wide band. |
| 4 | Hi-Lo ramp 1–8 + basic strategy | EV per round | **≈ +0.75 units per 100 rounds** | **+0.30 to +1.20 per 100** | 10M | **My estimate**: published 6D 75% Hi-Lo TC frequencies × "+0.5% per TC". Verify with the first good run; the hard test is #6. |
| 5 | Hi-Lo ramp 1–8 + basic strategy | EV per initial unit | **≈ +0.45%** | **+0.20% to +0.75%** | 10M | Estimate, as #4. (Note: the `house-edge-math` skill's "+0.5% to +1%" is too optimistic for this ramp without index plays.) |
| 6 | Hi-Lo vs flat, **same seed** | Paired difference in EV per round, `mean(net_HiLo,i − net_flat,i)` | ≈ +1.2 units per 100 rounds | **Must be > 0 with the 95% interval excluding 0** | 1M | This is the pass/fail test for "counting works". The paired SD is about 2.0, so the margin at 1M ≈ ±0.39 per 100 rounds. |
| 7 | Hi-Lo ramp | Average initial bet | **≈ 1.63 units** | 1.45 to 1.80 | 1M | From the TC distribution (bjtheorem.com, 6D, 75%). Checks the TC/ramp code independently of EV. |
| 8 | Hi-Lo ramp | % of rounds bet at floored TC ≥ +2 | **≈ 20%** | 16% to 24% | 1M | Same source (20.3% at TC ≥ +2). |
| 9 | Martingale + basic strategy | EV per initial unit | **= the flat run's EV** (#1) | Statistically equal to flat: the difference's interval must include 0 | 1M | Theory: bets chosen from past results can't change the per-unit edge. Confident. |
| 10 | Martingale | Average initial bet | ≈ 5.6 units | 4.0 to 7.5 | 1M | Rough estimate (geometric progression with P(round loss \| not push) ≈ 0.54). Report only, not pass/fail. |
| 11 | Martingale | `tableMaxHits` | ≈ 1.6 per 1,000 rounds | 0.8 to 2.5 per 1,000 | 1M | Rough: 9 straight losses ≈ 0.54⁹ ≈ 0.4% of progressions. Report only. |
| 12 | Martingale, bankroll 1,000, 1,000-round sessions | % sessions ruined | very roughly 30–50% | none (report only) | 1M | Rough. The teaching point is "far more than flat (≈ 0%)". |
| 13 | Any strategy | Player blackjack frequency | **4.75%** (exactly 2 × 24/312 × 96/311 = 4.749% off the top) | 4.73% to 4.77% | 1M | Exact maths. Binomial margin at 1M ≈ ±0.04%. Confident. |
| 14 | Any strategy | Player and dealer both blackjack | **0.22%** | 0.20% to 0.24% | 1M | Exact maths off the top. Confident. |
| 15 | Basic strategy | Round win / push / loss rates | ≈ 42.4% / 8.5% / 49.1% | ±1.0 percentage point each | 1M | Wizard of Odds per-hand figures; round-level labels differ slightly with splits. Sanity check only. |

### Notes on the Martingale check (#9)
The per-unit edge is the same, but the **variance is enormous** (bets up to 256 units), so the interval on
Martingale's EV per initial unit is much wider than flat's at the same N. Use the ratio-estimator margin from §1.
EV *per round* in units is more negative than flat (≈ −0.42% × the average bet). That's because more money is
bet, not because the edge got worse. Explain that to the owner; it's the whole lesson.

## 4. Exact (deterministic) tests: no statistics needed

These are the strongest tests. They hold exactly, so any mismatch is a bug.

| # | Test | Expected |
|---|---|---|
| E1 | Same strategy, same seed, run twice | Identical outputs, every number |
| E2 | Same seed: Basic-flat vs Hi-Lo vs Martingale (`startingBankroll: Infinity`) | Identical sequences of `r_i = net_i / bet_i` and identical cards dealt. All three play basic strategy, so only bet sizes differ. In particular, `mean(r_i)` is identical across the three runs. |
| E3 | After every round | RC = sum of Hi-Lo tags of all cards dealt since the last shuffle; RC = 0 right after a shuffle |
| E4 | Full shoe | Tags of all 312 cards sum to 0 |
| E5 | TC floor | RC = +5, remaining = 156 → TC exact 1.667, floored 1, bet 1. RC = +6, remaining = 104 → 3 exactly, bet 4. RC = −1, remaining = 260 → −0.2, floored −1, bet 1. RC = +12, remaining = 78 → 8, bet 8. |
| E6 | Ramp boundaries | floored TC −3, 0, 1 → 1; 2 → 2; 3 → 4; 4 → 6; 5, 9 → 8 |
| E7 | Martingale sequence | Results L, L, L, W → bets 1, 2, 4, 8, then 1. L, P, L → 1, 2, 2, then 4. Nine straight losses → 1, 2, 4, …, 256, then 1 with `tableMaxHits = 1`. |
| E8 | Martingale ruin | Bankroll 10: lose 1, lose 2, lose 4 → bankroll 3, next bet 8 > 3 → session ends **ruined** |
| E9 | Cut card | After a round ends with 77 cards left → reshuffle (312 cards, RC 0). With 78 left → no reshuffle. |
| E10 | Worked rounds | The eight examples in `rules-spec.md` §7 give the stated nets |
| E11 | Strategy table | 380 cells match `strategy-chart.md` (`strategy-table-verification` skill) |

## 5. What would make me suspicious (quick diagnosis for QA)

| Symptom (LAB-6D-S17, ≥ 1M rounds) | Likely bug |
|---|---|
| Basic strategy EV around −1.8% | Blackjack paid 6:5 or 1:1 somewhere, or naturals not paid before the dealer plays |
| Around −0.6% to −0.65% | Dealer hitting soft 17 |
| Around −0.55% | DAS not allowed after splits |
| Positive EV for basic strategy | Player bust not losing when the dealer also busts, or dealer drawing when it shouldn't stand |
| Blackjack frequency ≈ 5.1% | Split-ace 21s (A + 10 after splitting aces) are being counted as blackjacks; EV will also be too high |
| Hi-Lo no better than flat | Hole card counted before it's revealed, TC using cards dealt instead of remaining, or RC not reset on shuffle |
| Hi-Lo far better than +1.5 per 100 rounds | Counting cards before they're dealt (peeking at the shoe), or bet placed after the deal |
| Martingale EV per unit clearly better than flat | Ratio computed per round instead of per unit, or losses after the table max not recorded |
