---
name: house-edge-math
description: "Expected value, house edge, variance and sample-size maths for blackjack, including reference numbers used to judge whether simulation results are believable. Use when interpreting simulator output, setting test thresholds, or explaining odds."
---

# House-edge math

## Definitions
- **Expected value (EV)**: average result per hand, in units of the *initial* bet. House edge = −EV.
- **Per unit wagered vs per initial bet**: doubles and splits increase money wagered. Report EV per
  initial bet (standard), and optionally per total wagered.
- Blackjack per-hand **standard deviation ≈ 1.15 units** (doubles and splits included).

## Reference values (approximate; verify thresholds with a calculator)
| Strategy (6D, S17, DAS, 3:2, no surrender) | Expected player EV |
|---|---|
| Perfect basic strategy | about −0.4% to −0.45% |
| "Mimic the dealer" (hit to 17, no doubles or splits) | about −5.5% |
| Never bust (stand on any hard 12+) | about −4% or worse |
| Random play | much worse (−20% or so) |
| Hi-Lo with 1–8 ramp, 75% penetration | about +0.5% to +1% per initial-bet unit (depends on ramp and indices) |
Rule changes are listed in `house-rule-variants`.

## Margin of error
95% margin of error on the mean EV ≈ **1.96 × 1.15 ÷ √N**.
| Hands (N) | ± margin |
|---|---|
| 10,000 | ±2.25% |
| 100,000 | ±0.71% |
| 1,000,000 | ±0.23% |
| 10,000,000 | ±0.07% |
Hands needed for margin m: N ≈ (2.25 ÷ m)², with m in percent. Comparing two strategies on separate
random shoes: margin of the difference ≈ √2 × the single margin. Using the **same shoe order for both
strategies** (common random numbers) narrows it a lot.

## How to read a result
State the result as "EV = −0.43% ± 0.23% (95%, 1M hands)". If the expected value from the table falls inside
the interval, the result is consistent. If two strategies' intervals overlap heavily, the difference isn't proven.
