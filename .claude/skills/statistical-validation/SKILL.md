---
name: statistical-validation
description: "Statistically validate Blackjack Strategy Lab simulation results, covering sample sizes, 95% confidence intervals, comparing two strategies, reproducibility via seeds, and sanity checks against known house-edge values. Use whenever judging whether simulator output is correct or whether one technique really beats another."
---

# Statistical validation

## Sanity checks (all should pass)
| Check | Expectation |
|---|---|
| Basic strategy EV, 6D S17 DAS 3:2, ≥1M hands | within about −0.4% to −0.45%, allowing for the margin (see `house-edge-math`) |
| Mimic-the-dealer EV | about −5.5% (much worse than basic) |
| Flat vs Martingale EV per unit wagered (basic strategy) | statistically equal |
| Hi-Lo with ramp vs flat basic | higher EV per initial unit |
| Blackjack frequency | about 4.75% of hands |
| Same seed twice | identical results |

## Method
- Margin (95%) = 1.96 × SD ÷ √N, with SD measured from the run (expect ≈1.15 for flat betting).
- Pass if the reference value lies within the interval. If it's outside, rerun with another seed. Outside twice means a likely bug.
- To compare A vs B, run both on the same seed and compute the per-round difference series; its mean ± 1.96 × SD ÷ √N
  is the edge difference. A significant difference needs an interval that excludes 0.
- Report: N, seed, EV ± margin, SD, the verdict, and plain-language meaning.

## Teaching point
A strategy "winning" over a few thousand hands proves nothing. Always show the margin of error next to the number.
