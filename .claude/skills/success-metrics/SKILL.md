---
name: success-metrics
description: "Define how to tell whether the Blackjack Strategy Lab POC succeeded, with measurable criteria. Use when setting goals or reviewing whether the POC is finished."
---

# Success metrics

The POC succeeds when all of these hold:
1. **Playable**: a full round (deal → actions → dealer → payout) works on the live Netlify URL with API cards.
2. **Correct**: 100% of engine unit tests pass, and the strategy table matches Vic's chart in every cell.
3. **Trustworthy simulation**: basic strategy over at least 1,000,000 hands gives a house edge within
   the expected range for the chosen rules (see `house-edge-math`), reported with a 95% margin of error.
4. **Comparative**: the owner can compare two techniques side by side and see whether the difference is
   statistically meaningful.
5. **Simple**: no framework, no backend; a newcomer can read the code.

Write each metric with how it's measured and who checks it (usually `qa-tester`).
