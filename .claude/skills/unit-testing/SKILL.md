---
name: unit-testing
description: "How to write and run unit tests for the Blackjack Strategy Lab engine with Node's built-in test runner (no dependencies), including the must-have test cases. Use when adding tests, changing engine code, or running QA."
---

# Unit testing

- Runner: Node's built-in `node:test` + `node:assert/strict`. Tests live in `tests/*.test.js` and import from
  `../site/js/engine/...`. Run with `node --test tests/`. Add `{"type":"module"}` in a root `package.json` if needed.
- Use a tiny helper: `const c = (...ranks) => ranks.map(r => ({ rank: r, suit: 'S', code: r + 'S' }))`.

## Must-have cases
| Area | Cases |
|---|---|
| Totals | A,9 = soft 20 · A,9,A = soft 21 · A,A,9 = soft 21 · A,6,10 = hard 17 · K,Q,2 = 22 bust · A,A,A,A = soft 14 |
| Naturals | A,K = blackjack · split A + K = 21 not blackjack · 3-card 21 isn't blackjack |
| Dealer | soft 17 stands (S17) / hits (H17) · hard 17 stands · 16 hits |
| Legal actions | double only on 2 cards · split only on equal value · no actions after split aces get a card · max 4 hands |
| Settlement | BJ pays 1.5 · BJ vs dealer BJ = push · player bust loses even if dealer busts · doubled win = +2 · surrender = −0.5 |
| Count | Hi-Lo tags · full deck sums to 0 · true count uses cards remaining / 52 |
| Shoe | local shoe has 52×decks cards · each code appears `decks` times · same seed gives the same order |

Report: the command run, pass/fail counts, and the failing test names with the actual vs expected values.
