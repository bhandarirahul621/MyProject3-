---
name: card-source-interface
description: "The CardSource interface that lets the same blackjack engine use either the Deck of Cards web API (playable game) or a fast seeded local shoe (simulations), plus the card object format and the cut-card rule. Use when building, changing or testing anything that deals cards."
---

# Card-source interface

## Contract (all methods async so both implementations look the same)
```js
/**
 * @typedef {{ code: string, rank: string, suit: string, image: string }} Card
 *   rank: "A","2".."10","J","Q","K"   suit: "S","D","C","H"
 * @typedef {Object} CardSource
 * @property {() => Promise<void>} shuffle   - full fresh shoe (all cards back)
 * @property {(n: number) => Promise<Card[]>} draw
 * @property {() => number} remaining        - cards left (known after the last call)
 * @property {number} deckCount
 */
```

## Implementations
- `createApiCardSource({ deckCount = 6 })`: wraps the Deck of Cards API (see `deck-of-cards-api`).
  Maps API values to ranks: `"ACE"→"A"`, `"JACK"→"J"`, `"QUEEN"→"Q"`, `"KING"→"K"`, numbers stay the same.
  Uses the API's `image` URL as given.
- `createLocalCardSource({ deckCount = 6, seed })`: an array shoe with a **Fisher–Yates** shuffle driven by
  a **seedable RNG** (e.g. mulberry32) so simulations are reproducible. Image URL:
  `https://deckofcardsapi.com/static/img/${code}.png` (the API's code uses `0` for ten; Ace of Diamonds is
  `aceDiamonds.png`). For speed, the simulator may use a synchronous variant with the same method names.

## Cut card (penetration)
The round logic, not the card source, decides reshuffles: after a round ends, if
`remaining() < deckCount * 52 * (1 - penetration)`, call `shuffle()` and reset the running count.

## Rule
Engine and strategy code must never know which implementation they're using.
