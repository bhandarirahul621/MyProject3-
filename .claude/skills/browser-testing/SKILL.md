---
name: browser-testing
description: "End-to-end check of the real Blackjack Strategy Lab page in headless Chromium with Playwright, covering loading, dealing, actions, hints, count, simulator and console errors. Use before deploys and after UI changes."
---

# Browser testing

- Playwright and Chromium are usually pre-installed: `require('playwright')`, `chromium.launch()`. Don't reinstall.
- Serve locally: `python3 -m http.server -d site 8000` (in the background), then open `http://localhost:8000`.
- If the environment blocks `deckofcardsapi.com`, test with the local card source (e.g. a `?source=local`
  URL flag if the app supports it) and say clearly that live API calls weren't exercised.

## Script checklist
1. Page loads with no console errors (`page.on('console')`, `page.on('pageerror')`).
2. Deal shows 2 player cards and 2 dealer cards, one face down.
3. Buttons match legal actions (Split disabled without a pair, Double disabled after a hit).
4. Hit until bust ends the hand; Stand triggers the dealer; the result and bankroll update.
5. Hint shows an action with a reason.
6. Count panel updates as cards appear.
7. Simulator: run a small N (e.g. 20,000) to completion; the results table shows EV ± margin.
8. Mobile width 375px: no horizontal scroll.
Take screenshots of key states into the scratch area, and report pass/fail per item.
