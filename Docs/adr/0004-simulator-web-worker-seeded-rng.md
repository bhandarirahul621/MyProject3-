# ADR 0004: Simulator runs in a Web Worker on a seeded local shoe
Date: 2026-12-01 · Status: Accepted

## Context
Comparing two blackjack techniques needs about 1,000,000 hands each, because the differences are fractions of
a percent and the 95% margin at 1M hands is still about ±0.23%. Running that on the page's main thread would
freeze the page for seconds. Results must be reproducible so QA and the owner can rerun the exact same test.

## Options considered
1. Run on the main thread in chunks with `setTimeout` (pros: no worker / cons: fiddly, slower, page still stutters).
2. Run in a module Web Worker (pros: page stays responsive, same ES modules / cons: messages must be plain data).
3. Run on a server or in Node only (pros: fastest / cons: needs a backend or a terminal; breaks ADR 0001).
For randomness: `Math.random` (not reproducible) vs. a small seeded generator (mulberry32) feeding a
Fisher–Yates shuffle (reproducible, fast, good enough for a simulation).

## Decision
We will run `simulator.js` inside `sim-worker.js`, a module worker created with
`new Worker(new URL('./sim/sim-worker.js', import.meta.url), { type: 'module' })`. The simulator is synchronous,
reuses the engine's pure transitions, and deals from a synchronous local shoe shuffled by Fisher–Yates with a
mulberry32 RNG seeded from the user's seed. Strategies A and B run in lockstep, each on its own shoe built from
the same seed, and the result reports EV ± 95% margin per technique and for the per-round difference.

## Consequences
- Same seed and settings give identical numbers, on any machine, in the browser and in Node tests.
- Strategies and betting systems are chosen by name (strings), because functions cannot be posted to a worker.
- The simulator never calls the API, so it works offline and does not load the free service.
- mulberry32 is not cryptographic; that is fine for simulation and must never be used for anything secret.
