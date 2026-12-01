---
name: static-web-app-design
description: "The Blackjack Strategy Lab's static-site architecture, with its file layout, module boundaries, no-build ES modules, and why no backend is needed on Netlify. Use when deciding where code goes, adding files, or reviewing structure."
---

# Static web app design

## Why static
The Deck of Cards API allows browser calls (CORS `*`), the simulator runs in the browser, and nothing needs
to be stored on a server. A static site is the cheapest, simplest and fastest option on Netlify. Add a
Netlify Function only if an ADR shows a real need.

## Layout
```
site/                       ← Netlify publish directory
  index.html                ← page markup; loads js/main.js as type="module"
  css/styles.css
  js/
    main.js                 ← wires UI events to the game; only file that touches both
    engine/                 ← PURE logic: no DOM, no fetch, no randomness of its own
      hand.js               ← card values, totals, soft/hard, blackjack, bust
      rules.js              ← house-rule config object + defaults
      round.js              ← round state machine (see state-modeling)
      strategy.js           ← basic-strategy lookup tables + deviations
      count.js              ← Hi-Lo running/true count
      betting.js            ← betting systems
    cards/
      card-source.js        ← interface docs + helpers
      api-card-source.js    ← Deck of Cards API implementation
      local-card-source.js  ← in-memory shoe (seedable RNG)
    ui/                     ← DOM rendering only
    sim/
      simulator.js          ← runs N hands with a strategy + betting system
      sim-worker.js         ← Web Worker wrapper so the page stays responsive
tests/                      ← node --test unit tests (import from site/js/engine)
netlify.toml
```

## Boundaries (the important part)
- `engine/` imports nothing from `ui/`, `cards/` or the browser, so it runs in Node tests and Web Workers.
- Cards enter the engine as plain objects `{ code, rank, suit, image }`, never raw API JSON.
- Only `main.js` connects the UI, the engine and card sources.
