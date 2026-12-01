# ADR 0002: One card-source interface, API for play, local shoe for simulation and fallback
Date: 2026-12-01 · Status: Accepted

## Context
The playable game should use the Deck of Cards API (real shuffles, free card images). The simulator needs
millions of cards per second, which the API cannot give (one web request per draw, and it is a free hobby
service). The build/test container also cannot reach `deckofcardsapi.com` (network policy), so QA must be able
to run the game in a browser without the API, and the game should keep working if the API is down.

## Options considered
1. Call the API directly from the game code (pros: least code / cons: no simulator, no offline testing, game
   logic tangled with `fetch`).
2. Local shuffled array only (pros: fast, offline / cons: loses the API, which the owner chose to explore).
3. A small `CardSource` interface with two implementations, an API source and a seeded local shoe, plus a
   wrapper that falls back to the local shoe if the API fails (pros: same engine everywhere, testable offline /
   cons: a few extra small files).

## Decision
We will deal cards only through the `CardSource` interface (`shuffle()`, `draw(n)`, `remaining()`, `shuffles()`,
`deckCount`, `kind`), implemented by `api-card-source.js` and `local-card-source.js`. The page uses the API with
automatic fallback to the local shoe on any API failure; `?source=local` forces the local shoe and `?seed=N`
makes it reproducible. The simulator uses a synchronous local shoe with the same method names. Cards reach the
engine only as `{ code, rank, suit, image }`. Reshuffle (cut card) decisions belong to the engine's rules, not
to the card source.

## Consequences
- The engine never knows where cards come from, so Node tests, the simulator and the page share one rule set.
- QA can browser-test with `?source=local&seed=42`; card images may not load offline, so the UI shows a text
  fallback for any image that fails.
- If the API fails mid-round, the rest of the round is dealt from a fresh local shoe and the running count
  restarts at 0. Acceptable for a POC; the page tells the player.
