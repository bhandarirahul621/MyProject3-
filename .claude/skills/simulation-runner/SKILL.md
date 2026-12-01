---
name: simulation-runner
description: "How to build the Blackjack Strategy Lab's fast local simulator, which runs millions of hands with a pluggable strategy and betting system, a seeded shoe, a Web Worker and statistically sound output. Use when building or changing site/js/sim code."
---

# Simulation runner

- **Never use the web API**. Use the local card source (synchronous variant) with a **seed** so runs are reproducible.
- Reuse the engine's pure functions, so the simulator plays exactly the same rules as the game.
- Plug-ins:
  - `strategy(playerCards, dealerUp, rules, legal, ctx) → action` (ctx includes the true count for deviations)
  - `betting(history, ctx) → bet units` (flat, Martingale, Hi-Lo ramp...)
- Loop: bet → deal → peek → player actions via strategy → dealer → settle → update count → reshuffle at the cut card.
- Track: hands, total initial bets, total wagered, net units, sum of squared per-round results (for the SD),
  wins/losses/pushes, blackjacks, busts, max drawdown, bankroll-ruin flag.
- Output: EV per initial bet = net ÷ initial bets, SD, **95% margin = 1.96 × SD ÷ √hands**, and a short
  plain-language verdict.
- **Comparisons**: run strategy A and B on the **same seed** (identical shoe order), which makes differences far more precise.
- Run in a **Web Worker** and post progress every ~50,000 hands; 1,000,000 hands should take seconds.
- Default N = 1,000,000 (see `house-edge-math` for why 10,000 is too few).
