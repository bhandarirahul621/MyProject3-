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
| 4 | Hi-Lo ramp 1–8 + basic strategy | EV per round | **≈ +0.50 units per 100 rounds** | **+0.25 to +0.80 per 100** | 10M | **My estimate** (corrected, see changelog): floored-TC distribution from the model in note A × "edge ≈ −0.42% + 0.5% × exact TC". 10M margin ≈ ±0.15 per 100. The hard test is #6. |
| 5 | Hi-Lo ramp 1–8 + basic strategy | EV per initial unit | **≈ +0.34%** | **+0.15% to +0.55%** | 10M | Estimate, as #4 (= #4 ÷ #7). Per-round SD of the Hi-Lo net ≈ 2.35 units, so the margin is ≈ ±0.31% at 1M and ±0.10% at 10M: **1M runs can't judge this row.** (The `house-edge-math` skill's "+0.5% to +1%" is too optimistic for this ramp without index plays.) |
| 6 | Hi-Lo vs flat, **same seed** | Paired difference in EV per round, `mean(net_HiLo,i − net_flat,i)` | ≈ +0.9 units per 100 rounds | **Must be > 0 with the 95% interval excluding 0** | 1M | This is the pass/fail test for "counting works". The paired SD is about 1.7, so the margin at 1M ≈ ±0.34 per 100 rounds. Report-only companion: paired difference in EV per initial unit ≈ +0.75%. |
| 7 | Hi-Lo ramp | Average initial bet | **≈ 1.47 units** | 1.40 to 1.55 | 1M | From the floored-TC distribution (note A). Checks the TC/ramp code independently of EV. |
| 8 | Hi-Lo ramp | % of rounds bet at floored TC ≥ +2 | **≈ 15%** | 14.0% to 16.5% | 1M | Note A: 15.4% (model). Published tables quoting ≈ 20% at "TC +2 and up" use TC **rounded to nearest** (exact TC ≥ +1.5), not floored; don't compare against them. |
| 9 | Martingale + basic strategy | EV per initial unit | **= the flat run's EV** (#1) | Statistically equal to flat: the difference's interval must include 0 | 1M | Theory: bets chosen from past results can't change the per-unit edge. Confident. |
| 10 | Martingale | Average initial bet | ≈ 5.3 units | 4.5 to 6.5 | 1M | q = P(round loss \| not push) = 48.0 / (48.0 + 43.4) ≈ 0.525 (from #15). Mean bet = (1−q)·Σₖ₌₀⁸ (2q)ᵏ ÷ (1−q⁹) ≈ 5.25. Report only, not pass/fail. |
| 11 | Martingale | `tableMaxHits` | ≈ 1.3 per 1,000 rounds | 0.9 to 1.8 per 1,000 | 1M | 9 straight losses = q⁹ ≈ 0.30% of progressions; a progression lasts ≈ 2.3 rounds (pushes included). Report only. |
| 12 | Martingale, bankroll 1,000, 1,000-round sessions | % sessions ruined | very roughly 15–35% | none (report only) | 1M | Rough model: ≈ 1.3 table-max failures per session (−511 each, more if a doubled bet loses); ruin usually needs two failures and then one more long streak before the bankroll climbs back over 511. P(≥ 2 failures) ≈ 36% is the soft ceiling. The teaching point is "far more than flat (≈ 0%)". |
| 13 | Any strategy | Player blackjack frequency | **4.75%** (exactly 2 × 24/312 × 96/311 = 4.749% off the top) | 4.73% to 4.77% | 1M | Exact maths. Binomial margin at 1M ≈ ±0.04%. Confident. |
| 14 | Any strategy | Player and dealer both blackjack | **0.22%** | 0.20% to 0.24% | 1M | Exact maths off the top. Confident. |
| 15 | Basic strategy | Round win / push / loss rates (round labels from `rules-spec.md` §4) | ≈ 43.4% / 8.6% / 48.0% | ±1.0 percentage point each | 1M | Derived (note B): the widely quoted 42.4 / 8.5 / 49.1 is a per-round table for a game **with late surrender**, surrender counted as a loss. Adjusted to no surrender. Sanity check only. |

**Note A: the true-count model behind #4–#8.** Tags in a 312-card shoe: 120 × (+1), 72 × 0, 120 × (−1), so each
card's tag variance is 240/312 = 0.769. After n cards dealt, RC has variance n × 0.769 × (312 − n)/311
(sampling without replacement), so with d decks dealt and D = 6 − d decks left, **SD(TC) ≈ √(6.69 × d / D)**:
about 1.0 at 1 deck dealt, 2.0 at 2.25, 3.3 at 3.75. Bets happen evenly from 0 to 4.5 decks dealt (75% penetration).
Averaging a normal tail over that range gives, for the **floored** TC: P(TC ≥ 2) ≈ 15.4%, ≥ 3 ≈ 8.6%, ≥ 4 ≈ 4.8%,
≥ 5 ≈ 2.6%, so mean bet = 1 + 0.154 + 2 × (0.086 + 0.048 + 0.026) ≈ 1.47. EV per round
= −0.42% × E[bet] + 0.5% × E[bet × TC] ≈ −0.62% + 1.13% ≈ +0.50 units per 100 rounds. The same model with
"rounded to nearest" TC gives 20.5% at "+2 and up", which is where my old 20% came from. Two independent
simulations (Jordan's simulator and his separate shuffle-and-count script) both gave ≈ 15.0% and 1.47, so the
model and the code agree.

**Note B: where #15 comes from.** The Wizard of Odds net-outcome table (≈ 42.4% / 8.5% / 49.1%) is per round (its
outcomes run to ±8 units, which only happens with splits and doubles), but I read it as assuming **late surrender**.
In LAB-6D-S17, the surrender spots (hard 15 vs 10; hard 16 vs 9, 10, A, all after the peek) are ≈ 4.5% of rounds.
Played out instead of surrendered they win ≈ 23%, push ≈ 2% and lose ≈ 75%, which moves ≈ +1.0 point to wins,
+0.1 to pushes and −1.1 from losses. **Verify against a published source**: Wizard of Odds, Blackjack Appendix 4
(the rules line above its table). This session couldn't reach the site.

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
| Rounds at floored TC ≥ +2 near 20% | TC rounded to nearest instead of floored, or divided by decks *dealt* |

## Changelog

**2026-12-01 (Vic): reference corrections after Jordan's first-draft runs. The code was right in every case; my references were wrong.**
- **#7, #8 (TC frequency, mean Hi-Lo bet).** My 20% / 1.63 came from a published table that **rounds** the true count to
  the nearest whole number (+1.5 counts as +2). Our spec floors, so the right figures are ≈ 15% and ≈ 1.47 (note A).
  Jordan's 15.0% and 1.47 are correct.
- **#4, #5, #6 (Hi-Lo EV).** Same root cause: I'd used the inflated bet distribution. Corrected to ≈ +0.50 per 100 rounds,
  ≈ +0.34% per initial unit, and a paired difference of ≈ +0.9 per 100 (paired SD ≈ 1.7, not 2.0). Jordan's +0.12% ± 0.31%
  at 1M is within noise of +0.34%; this row needs the 10M run (as the table already says).
- **#15 (win/push/loss).** The quoted figures are per round, as Jordan's are, but for a game **with late surrender**. Without
  surrender: ≈ 43.4 / 8.6 / 48.0 (note B). Jordan's 43.3 / 8.8 / 47.9 pass.
- **#10, #11, #12 (Martingale).** They were built on the with-surrender loss rate (q ≈ 0.54). With q ≈ 0.525: mean bet ≈ 5.3,
  table-max hits ≈ 1.3 per 1,000, ruin very roughly 15–35%. Jordan's 5.2, 1.27 and 24% are consistent.
