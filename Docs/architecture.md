# Blackjack Strategy Lab: Architecture (first draft)

_Owner: Sam Okafor (solution-architect) · 2026-12-01 · Decisions: `Docs/adr/0001`–`0004`_

This is the build spec for the first draft. Every file, export and data shape the developer needs is here.
Blackjack rules come from Vic (`Docs/blackjack/`, written in parallel). If a rule there differs from this
document, **the rules doc wins** and the change goes into `DEFAULT_RULES` or the strategy tables only; the
module structure below does not change.

---

## 1. The big picture

Two features, one engine:
1. **Play**: the page deals real cards (Deck of Cards API, or a local shoe if the API fails or `?source=local`),
   shows a basic-strategy hint and a Hi-Lo count panel.
2. **Simulate**: a Web Worker plays 1,000,000 rounds for technique A and technique B on a seeded local shoe and
   reports EV ± 95% margin for each and for the difference.

The one design rule that makes this work: **the engine is pure and synchronous**. It never fetches, never
touches the DOM, never makes random numbers. Callers draw cards first (async for the page, sync for the
simulator) and pass them into pure transition functions `(state, ..., cards) → newState`.

```
                         ┌──────────────────────── site/index.html ────────────────────────┐
                         │  Play section                         Simulator section          │
                         └──────────────┬─────────────────────────────────┬────────────────┘
                                        │ DOM events / render(view)       │
                         ┌──────────────▼──────────────┐                  │
                         │ ui/table-view.js            │   ui/sim-view.js ◀┘
                         │ (DOM only, no game logic)   │        ▲
                         └──────────────▲──────────────┘        │ progress / result
                                        │                       │
  ┌─────────────────────────────────────┴───────────────────────┴───────────────────────┐
  │ main.js  (the ONLY file that knows the UI, the engine and the card sources)          │
  │   await source.draw(n) ──cards──▶ engine transition ──newState──▶ render             │
  │   worker.postMessage({type:'run',...}) ◀────────────▶ worker messages                 │
  └───────┬──────────────────────────────┬──────────────────────────────┬────────────────┘
          │ async CardSource             │ pure calls                   │ new Worker(module)
  ┌───────▼────────────────────┐  ┌──────▼─────────────────────┐  ┌─────▼───────────────────┐
  │ cards/select-card-source.js│  │ engine/  (pure, sync)      │  │ sim/sim-worker.js        │
  │  withFallback(api, local)  │  │  hand.js   rules.js        │  │   └▶ sim/simulator.js    │
  │  ├ api-card-source.js ─────┼─▶│  count.js  strategy.js     │◀─┤       (sync loop)        │
  │  │   fetch deckofcardsapi  │  │  betting.js round.js       │  │         │                │
  │  └ local-card-source.js    │  └────────────────────────────┘  │         ▼ sync shoe      │
  │      ├ createLocalShoe ◀───┼──────────────────────────────────┼── createLocalShoe        │
  │      └ rng.js (mulberry32, │                                  └──────────────────────────┘
  │         Fisher–Yates)      │      tests/*.test.js ──imports──▶ engine/, cards/, sim/simulator.js
  └────────────────────────────┘
```

Import rules (enforced in review):
- `engine/*` imports only other `engine/*` files. No `cards/`, `ui/`, `sim/`, DOM, `fetch`, `Math.random`.
- `cards/*` may import `cards/*` only. `sim/*` may import `engine/*` and `cards/local-card-source.js`, `cards/rng.js`.
- `ui/*` imports `engine/*` helpers for display only (e.g. `describeTotal`), never transitions.
- Only `main.js` imports `ui/`, `cards/select-card-source.js` and the engine transitions together.

---

## 2. File map

```
package.json                        {"name":"blackjack-strategy-lab","private":true,"type":"module",
                                     "scripts":{"test":"node --test tests/*.test.js"}}
netlify.toml                        [build] publish = "site"  (no command; owned by netlify-engineer)
site/
  index.html                        markup; <script type="module" src="js/main.js">
  css/styles.css
  js/
    main.js                         wiring (section 8)
    engine/hand.js                  card values, totals, soft, blackjack, bust, pairs, dealer rule
    engine/rules.js                 DEFAULT_RULES, makeRules, reshuffle threshold
    engine/count.js                 Hi-Lo tags, running count, true count
    engine/strategy.js              basic-strategy tables, hint, play strategies registry
    engine/betting.js               flat, martingale, hilo-ramp; table limits
    engine/round.js                 round state machine: createGame, startRound, legalActions, applyAction, ...
    cards/card-source.js            Card / CardSource typedefs, makeCard, fromApiCard, buildShoe, image URLs
    cards/rng.js                    mulberry32, shuffleInPlace (Fisher–Yates)
    cards/local-card-source.js      createLocalShoe (sync), createLocalCardSource (async)
    cards/api-card-source.js        createApiCardSource (Deck of Cards API)
    cards/select-card-source.js     withFallback, pickCardSource (reads ?source= and ?seed=)
    ui/table-view.js                renderTable, bindTableControls
    ui/sim-view.js                  readSimForm, renderSimProgress, renderSimResult, bindSimControls
    sim/simulator.js                playRound, createSimulation, compareStrategies
    sim/sim-worker.js               worker message handler
tests/
  hand.test.js  rules.test.js  count.test.js  strategy.test.js  betting.test.js  round.test.js
  local-card-source.test.js  api-card-source.test.js  select-card-source.test.js  simulator.test.js
```

Tests: `npm test` (= `node --test tests/*.test.js`). **Do not use `node --test tests/`**: it fails on Node 22,
which this container runs (see ADR 0003). No dependencies.

Conventions: `vanilla-js-html-css` skill (2-space indent, semicolons, single quotes, JSDoc on every export,
`.js` in every import path).

---

## 3. Data shapes

### 3.1 Card
```js
/** @typedef {{ code: string, rank: string, suit: string, image: string }} Card */
// rank: 'A','2','3','4','5','6','7','8','9','10','J','Q','K'
// suit: 'S','D','C','H'
// code: API code, ten is '0'  → '0H', 'KD', 'AS'
// image: full PNG URL
{ code: 'KH', rank: 'K', suit: 'H', image: 'https://deckofcardsapi.com/static/img/KH.png' }
```
The engine reads only `rank`. Tests may build cards with just `{ rank }` (plus `suit`/`code` if wanted).

### 3.2 Rules (`engine/rules.js`)
```js
export const DEFAULT_RULES = Object.freeze({
  decks: 6, dealerHitsSoft17: false, blackjackPays: 1.5, doubleAnyTwo: true, das: true,
  maxHands: 4, resplitAces: false, hitSplitAces: false, surrender: false, penetration: 0.75,
});
```

### 3.3 Game state (`engine/round.js`): plain data, never mutated in place
```js
/** @typedef {'BETTING'|'PLAYER_TURN'|'DEALER_TURN'|'ROUND_OVER'} Phase */
/** @typedef {'win'|'lose'|'push'|'blackjack'|'surrender'} HandResult */
/** @typedef {{
 *   cards: Card[], bet: number, doubled: boolean, fromSplit: boolean, splitAces: boolean,
 *   surrendered: boolean, done: boolean, result: HandResult|null, net: number|null
 * }} Hand */
/** @typedef {{
 *   rules: Rules,
 *   phase: Phase,
 *   bankroll: number,           // units (the page shows them as chips)
 *   runningCount: number,       // Hi-Lo, every card SEEN since the last shuffle
 *   hands: Hand[],              // 1..rules.maxHands; empty in BETTING
 *   activeHand: number,         // index into hands during PLAYER_TURN
 *   dealer: { cards: Card[], holeRevealed: boolean },  // cards[0] = up card, cards[1] = hole card
 *   roundNet: number|null,      // sum of hand nets, set at settlement
 *   roundsPlayed: number
 * }} GameState */
```
Example right after a deal of 8♠ 10♦ 8♥ 6♣ (player 8,8 vs dealer 10):
```js
{ rules, phase: 'PLAYER_TURN', bankroll: 1000, runningCount: -1, activeHand: 0, roundNet: null, roundsPlayed: 0,
  hands: [{ cards: [8S, 8H], bet: 10, doubled: false, fromSplit: false, splitAces: false,
            surrendered: false, done: false, result: null, net: null }],
  dealer: { cards: [0D, 6C], holeRevealed: false } }
```
(The 6 hole card is not counted yet: running count = 0 + 0 − 1 + 0 = −1.)

Immutability: each transition returns a new state object; copy the arrays/hands it changes with spread
(`{ ...state, hands: newHands }`). Do **not** use `structuredClone` (too slow for 1M simulated rounds).
Tests check the input state is unchanged.

### 3.4 Phases
```
 createGame ─▶ BETTING ──startRound(bet, 4 cards)──┐
                  ▲                                 │ dealer BJ or player BJ? ── yes ──▶ reveal hole, settle ─▶ ROUND_OVER
                  │                                 │ no
                  │                                 ▼
                  │                           PLAYER_TURN ──applyAction(...)── hand i done → next hand
                  │                                 │ all hands done: reveal hole (count it)
                  │                                 ├── every hand bust/surrendered ──▶ settle ─▶ ROUND_OVER
                  │                                 ▼
                  │                           DEALER_TURN ──applyDealerCard while dealerNeedsCard──▶ settleRound
                  │                                                                                   │
 (startRound also accepted from ROUND_OVER) ◀── caller: if needsReshuffle → shuffle + resetCount ◀── ROUND_OVER
```
Insurance is **not in the first draft** (basic strategy never takes it; no rules flag exists). There is no
INSURANCE phase. Peek is implicit: a dealer blackjack is only possible with an A or 10-value up card, so
checking `isBlackjack(dealer.cards)` right after the deal is the peek.

---

## 4. Engine modules (`site/js/engine/`)

### 4.1 `hand.js`
```js
export function rankValue(rank)                 // → number: 'A'→11, '10','J','Q','K'→10, else Number(rank)
export function chartRank(rank)                 // → '2'..'9','10','A' ('J','Q','K' → '10'); used by strategy
export function handTotal(cards)                // → { total: number, soft: boolean }
export function isBust(cards)                   // → boolean, total > 21
export function isBlackjack(cards, fromSplit = false)  // → boolean, 2 cards, total 21, !fromSplit
export function isPair(cards)                   // → boolean, 2 cards with equal rankValue (K,Q is a pair)
export function dealerShouldHit(cards, rules)   // → boolean: total < 17, or soft 17 and rules.dealerHitsSoft17
export function describeTotal(cards, fromSplit = false)
                                                // → 'blackjack' | 'bust (23)' | 'soft 17' | 'hard 15'
```
`handTotal`: count aces as 11, then while total > 21 and an ace still counts 11, subtract 10.
`soft` is true when an ace still counts 11 (A,A,9 → soft 21; A,6,10 → hard 17).

### 4.2 `rules.js`
```js
export const DEFAULT_RULES                      // section 3.2
export function makeRules(overrides = {})       // → frozen Rules = { ...DEFAULT_RULES, ...overrides }, validated
export function shoeSize(rules)                 // → rules.decks * 52                      (312)
export function reshuffleThreshold(rules)       // → Math.round(shoeSize * (1 - penetration))  (78)
export function needsReshuffle(cardsRemaining, rules)  // → cardsRemaining < reshuffleThreshold(rules)
```
`makeRules` throws `Error` with a clear message when: `decks` not an integer 1–8; `maxHands` not an integer
1–4; `penetration` outside 0.5–0.9; `blackjackPays` not > 0; any boolean flag not boolean; or
`resplitAces`/`hitSplitAces` is `true` ("not supported in the first draft"). Unknown keys also throw.

### 4.3 `count.js`
```js
export function hiLoTag(rank)                   // → +1 for 2–6, 0 for 7–9, −1 for 10,J,Q,K,A
export function addToCount(running, cards)      // → running + sum of tags
export function trueCount(running, cardsRemaining)        // → running / (cardsRemaining / 52); 0 if cardsRemaining <= 0
export function flooredTrueCount(running, cardsRemaining) // → Math.floor(trueCount(...))  (used for betting and strategy ctx)
```
"Cards remaining" is always the card source's `remaining()` at the moment of the calculation (the undealt
hole card is in neither count; that small inaccuracy is accepted).

### 4.4 `strategy.js`
Chart data for 4–8 decks, S17, DAS, no surrender, copied cell by cell from Vic's chart
(`Docs/blackjack/`, otherwise the `basic-strategy-charts` skill). Codes: `'H' 'S' 'D' 'Ds' 'P' 'Rh'`.
```js
export const DEALER_COLUMNS = ['2','3','4','5','6','7','8','9','10','A'];  // index of each row array
export const HARD_TABLE     // { 8: [...10 codes], 9: [...], ..., 17: [...] }   8 = "8 or less", 17 = "17 or more"
export const SOFT_TABLE     // { 13: [...], ..., 20: [...] }                   soft 13 = A,2 ... soft 20 = A,9
export const PAIR_TABLE     // { '2': [...], ..., '10': [...], 'A': [...] }   keyed by chartRank
export const H17_CHANGES    // [{ table:'hard', row:11, up:'A', code:'D' }, { table:'soft', row:18, up:'2', code:'Ds' },
                            //  { table:'soft', row:19, up:'6', code:'Ds' }]
export const NO_DAS_CHANGES // [{ table:'pair', row:'2', up:'2', code:'H' }, {..'2','3'..}, {..'3','2'..}, {..'3','3'..},
                            //  { table:'pair', row:'4', up:'5', code:'H' }, {..'4','6'..}, { table:'pair', row:'6', up:'2', code:'H' }]

export function lookupStrategy(playerCards, dealerUpRank, rules, { ignorePair = false } = {})
    // → { table: 'pair'|'soft'|'hard', row: string|number, code: string }
    // Pair table only if 2 cards && isPair && !ignorePair. Soft total <= 12 → code 'H'; soft 21 → 'S'.
    // Hard total clamped to 8..17. Then apply H17_CHANGES if rules.dealerHitsSoft17,
    // NO_DAS_CHANGES if !rules.das (a matching change replaces the table code).
export function codeToAction(code, legal)
    // 'H'→'hit'  'S'→'stand'  'D'→double if legal else 'hit'  'Ds'→double if legal else 'stand'
    // 'Rh'→surrender if legal else 'hit'   ('P' is handled by basicStrategy)
export function basicStrategy(playerCards, dealerUpRank, rules, legal, ctx = {})
    // → 'hit'|'stand'|'double'|'split'|'surrender'
    // look up; if code 'P' and 'split' is legal → 'split'; if 'P' and not legal → redo lookup with
    // ignorePair:true; then codeToAction. ctx (e.g. { trueCount }) is ignored in the first draft.
export function mimicDealer(playerCards, dealerUpRank, rules, legal, ctx = {})
    // → dealerShouldHit(playerCards, rules) ? 'hit' : 'stand'   (never doubles, splits or surrenders)
export function strategyHint(playerCards, dealerUpRank, rules, legal)
    // → { action, code, text }   text examples:
    //   'Hard 16 vs 10: Hit.'   'Soft 18 vs 4: Double.'   'Pair of 8s vs A: Split.'
    //   'Hard 11 vs 6: chart says Double, but you can only double on two cards, so Hit.'
export const PLAY_STRATEGIES = {
  basic:          { label: 'Basic strategy',   decide: basicStrategy },
  'mimic-dealer': { label: 'Mimic the dealer', decide: mimicDealer },
};
```
A **play strategy** is any function `(playerCards, dealerUpRank, rules, legal, ctx) → action` whose result is
in `legal`. `dealerUpRank` is the raw rank (`'K'` is fine; strategy normalises with `chartRank`).
Index plays (Illustrious 18) are a later item: they would be a third entry that reads `ctx.trueCount`.

### 4.5 `betting.js`
```js
export const TABLE_LIMITS = Object.freeze({ minBet: 1, maxBet: 500 });   // units
export const HILO_RAMP = Object.freeze([[5, 8], [4, 6], [3, 4], [2, 2]]); // [min floored TC, units]; else 1
export function hiloRampUnits(trueCount)        // → 8 if TC>=5, 6 if 4, 4 if 3, 2 if 2, else 1 (TC is floored)
/** @typedef {{ label: string, initialState: object,
 *   nextBet: (bState: object, ctx: { trueCount: number }) => number,
 *   afterRound: (bState: object, roundNet: number, bet: number) => object }} BettingSystem */
export const BETTING_SYSTEMS = {
  flat:        { label: 'Flat (1 unit)', initialState: {},           nextBet: () => 1, afterRound: (s) => s },
  martingale:  { label: 'Martingale',    initialState: { units: 1 }, nextBet: (s) => s.units, afterRound: ... },
  'hilo-ramp': { label: 'Hi-Lo ramp 1–8', initialState: {},          nextBet: (s, ctx) => hiloRampUnits(ctx.trueCount),
                 afterRound: (s) => s },
};
```
Martingale `afterRound`: round net < 0 → `units = Math.min(bet * 2, TABLE_LIMITS.maxBet)`; net > 0 → `units = 1`;
net === 0 → unchanged. Win/loss is the **sign of the whole round's net**, so doubles and splits count as one
result. Every `nextBet` result is clamped to `TABLE_LIMITS`. `afterRound` returns a new object (pure).

### 4.6 `round.js`
```js
export const CARDS_NEEDED = Object.freeze({ hit: 1, double: 1, split: 2, stand: 0, surrender: 0 });

export function createGame(rules = DEFAULT_RULES, bankroll = 1000)  // → GameState in 'BETTING', count 0
export function startRound(state, bet, cards)
    // phase must be 'BETTING' or 'ROUND_OVER'; bet > 0; cards.length === 4.
    // Deal order: cards[0] player, cards[1] dealer up, cards[2] player, cards[3] dealer hole.
    // Count cards[0..2]. Then: if isBlackjack(dealer) or isBlackjack(player) → reveal hole (count it),
    // settle, 'ROUND_OVER'. Otherwise 'PLAYER_TURN', activeHand 0.
export function legalActions(state)              // → subset of ['hit','stand','double','split','surrender'], in that order
export function applyAction(state, action, cards = [])
    // action must be in legalActions(state); cards.length must equal CARDS_NEEDED[action]. Count new cards.
export function dealerNeedsCard(state)           // → phase === 'DEALER_TURN' && dealerShouldHit(dealer.cards, rules)
export function applyDealerCard(state, card)     // requires dealerNeedsCard; appends + counts the card
export function settleRound(state)               // requires 'DEALER_TURN' && !dealerNeedsCard → 'ROUND_OVER'
export function settleHand(hand, dealerCards, rules)  // → { result: HandResult, net: number }  (pure helper)
export function resetCount(state)                // → { ...state, runningCount: 0 }  (call after every shuffle)
```
Every function throws `Error` with a readable message on misuse
(e.g. `'Illegal action "split" (legal: hit, stand, double)'`, `'split needs 2 cards, got 1'`).

**`legalActions`** (empty unless `phase === 'PLAYER_TURN'`; `hand = hands[activeHand]`, `two = hand.cards.length === 2`):
| Action | Legal when |
|---|---|
| hit, stand | always (an active hand is never done) |
| double | `two` && (`rules.doubleAnyTwo` or hard total is 10 or 11) && (`!hand.fromSplit` or `rules.das`) |
| split | `two` && `isPair(hand.cards)` && `hands.length < rules.maxHands` |
| surrender | `rules.surrender` && `two` && `hands.length === 1` && `!hand.fromSplit` |
The engine does **not** check the bankroll; the page disables Deal when the bet exceeds the bankroll.

**`applyAction` effects** on the active hand:
- `hit`: add card; hand is done if total >= 21 (auto-stand on 21).
- `stand`: done.
- `double`: `bet *= 2`, `doubled = true`, add card, done.
- `split`: hand `[x, y]` becomes two hands `[x, cards[0]]` and `[y, cards[1]]`, inserted in place (second
  right after the first), same bet each, `fromSplit: true`, `splitAces: x.rank === 'A'`. Split-aces hands are
  done at once (one card each). Any split hand at 21 is done (it is 21, not blackjack).
- `surrender`: `surrendered = true`, done.
Then **advance**: `activeHand` = first index >= current whose hand is not done. If none: reveal the hole card
(`holeRevealed = true`, count it); if every hand is bust or surrendered → settle → `'ROUND_OVER'`; else
`'DEALER_TURN'`.

**Settlement** (`settleHand`, `bet` already includes doubling):
1. surrendered → `surrender`, net `−bet/2`.
2. player bust → `lose`, `−bet` (even if the dealer busts later).
3. player blackjack (`isBlackjack(cards, fromSplit)`) and dealer blackjack → `push`, 0.
4. player blackjack → `blackjack`, `+bet × rules.blackjackPays`.
5. dealer blackjack → `lose`, `−bet`.
6. dealer bust → `win`, `+bet`; higher total wins `+bet`; lower `−bet`; equal → `push`, 0.
Settling a round fills each hand's `result`/`net`, sets `roundNet` = sum, `bankroll += roundNet`,
`roundsPlayed += 1`, `phase = 'ROUND_OVER'`.

**Count rule:** a card is added to `runningCount` the moment it becomes visible: player cards and the up card
at the deal, every hit/double/split/dealer card when applied, the hole card when revealed.

**Reshuffle rule (caller's job, between rounds only):** before `startRound`, if
`needsReshuffle(source.remaining(), rules)` → `source.shuffle()` then `state = resetCount(state)`.
With 78 cards minimum at the start of a round, a round can never run out of cards.

---

## 5. Card sources (`site/js/cards/`)

### 5.1 The interface (`card-source.js`)
```js
/** @typedef {Object} CardSource                      (async: the page uses this)
 * @property {'api'|'local'} kind                     current implementation (a getter on the fallback wrapper)
 * @property {number} deckCount
 * @property {() => Promise<void>} shuffle            full fresh shoe, every card back in
 * @property {(n: number) => Promise<Card[]>} draw    n >= 0; draw(0) → []; throws if n > remaining()
 * @property {() => number} remaining                 cards left, as of the last completed call
 * @property {() => number} shuffles                  how many full shuffles so far (detects auto-replaced shoes)
 */
/** @typedef {Object} SyncShoe                        (sync twin: the simulator uses this)
 * @property {'local'} kind  @property {number} deckCount  @property {number} seed
 * @property {() => void} shuffle  @property {(n: number) => Card[]} draw
 * @property {() => number} remaining  @property {() => number} shuffles
 */
export const RANKS = ['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
export const SUITS = ['S','D','C','H'];
export const CARD_IMAGE_BASE = 'https://deckofcardsapi.com/static/img';
export const CARD_BACK_IMAGE = `${CARD_IMAGE_BASE}/back.png`;
export function makeCard(rank, suit)     // → Card; code = (rank === '10' ? '0' : rank) + suit;
                                         //   image = code === 'AD' ? `${BASE}/aceDiamonds.png` : `${BASE}/${code}.png`
export function fromApiCard(apiCard)     // → Card; rank from value: ACE→A, JACK→J, QUEEN→Q, KING→K, '2'..'10' unchanged;
                                         //   suit = apiCard.code.slice(-1); code and image copied as given
export function buildShoe(deckCount)     // → Card[] of deckCount × 52, unshuffled (deck by deck, SUITS × RANKS)
```

### 5.2 Seeded RNG (`rng.js`)
```js
/** mulberry32: tiny seeded PRNG. Same seed → same sequence. Returns floats in [0, 1). */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher–Yates: unbiased in-place shuffle using the given rng. Returns the same array. */
export function shuffleInPlace(array, rng) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}
```

### 5.3 `local-card-source.js`
```js
export function createLocalShoe({ deckCount = 6, seed = 1 } = {})        // → SyncShoe
export function createLocalCardSource({ deckCount = 6, seed = 1 } = {})  // → CardSource (kind 'local', plus .seed)
```
`createLocalShoe` makes **one** rng = `mulberry32(seed)` for its lifetime. `shuffle()` rebuilds
`buildShoe(deckCount)` and `shuffleInPlace`s it with that rng (so shoe 2 differs from shoe 1, but the whole
sequence is reproducible from the seed), resets the draw pointer and increments `shuffles()`. `draw(n)` returns
the next n cards (pointer + `slice`), throws `Error('Shoe has only X cards, asked for N')` if n > remaining.
A new shoe starts **empty** (`remaining() === 0`) until the first `shuffle()`.
`createLocalCardSource` wraps a `createLocalShoe` with `async` methods.

### 5.4 `api-card-source.js`
```js
export const API_BASE = 'https://deckofcardsapi.com/api/deck';
export function createApiCardSource({ deckCount = 6, fetchFn = globalThis.fetch, timeoutMs = 5000,
                                      retryDelayMs = 500 } = {})   // → CardSource (kind 'api')
```
Internals (follow `fetch-and-async-js` and `deck-of-cards-api`):
- `apiGet(path)`: `fetchFn(url, { signal })` with an `AbortController` timeout; parse JSON; if `!data.success`
  throw an `Error(data.error)` with `.status = res.status` (some errors come back as HTTP 200). On a network
  error or timeout, wait `retryDelayMs` and retry **once**, then throw. `success:false` is not retried.
- `shuffle()`: no deck yet → `new/shuffle/?deck_count=${deckCount}` and store `deck_id`; otherwise
  `${deckId}/shuffle/` (full reset). On 404 (expired deck) create a new deck instead. Update `remaining`,
  increment `shuffles`.
- `draw(n)`: `n === 0` → `[]`; no deck → `await shuffle()` first; `n > remaining()` → throw (never over-draw:
  the API would empty the deck); `${deckId}/draw/?count=${n}`; on 404 → `shuffle()` (new deck) and retry the
  draw once; map with `fromApiCard`; update `remaining` from the response.
- Draws are awaited one at a time; never fire two requests in parallel.
- `fetchFn` is injectable so `tests/api-card-source.test.js` uses a fake; tests never touch the network.
  Fake shape: `async (url, { signal }) => ({ status: 200, json: async () => ({ success: true, ... }) })`.

### 5.5 `select-card-source.js` (fallback and URL flags)
```js
export function withFallback(primary, fallback, { onSwitch = () => {} } = {})   // → CardSource
export function pickCardSource({ search = '', deckCount = 6, onSwitch, fetchFn } = {})  // → CardSource
```
`withFallback`: forwards every call to the current source (starts as `primary`). If `primary.shuffle()` or
`primary.draw(n)` throws, it switches **permanently** to `fallback`, calls `await fallback.shuffle()`, then
completes the original call on the fallback (`draw(n)` → `fallback.draw(n)`; `shuffle()` → done), calls
`onSwitch(error.message)` and does not rethrow. `kind`, `remaining()` read the current source;
`shuffles()` returns `primary.shuffles() + fallback.shuffles()` (so a switch shows up as a shuffle).

`pickCardSource`: parse `new URLSearchParams(search)`.
- `seed` = integer from `?seed=` if valid, else `Date.now() >>> 0`.
- `local = createLocalCardSource({ deckCount, seed })`.
- `?source=local` → return `local` (forced; QA uses this in the container).
- otherwise → `withFallback(createApiCardSource({ deckCount, fetchFn }), local, { onSwitch })`.

QA URL: `http://localhost:8000/?source=local&seed=42` gives the same cards every load.

---

## 6. Simulator (`site/js/sim/`)

### 6.1 `simulator.js`
```js
export function playRound(state, shoe, decide, bet)
    // sync: one full round on a SyncShoe; returns the 'ROUND_OVER' state.
export function createSimulation({ rules = DEFAULT_RULES, play = 'basic', betting = 'flat',
                                   seed = 42, startingBankroll = 1000 } = {})
    // → { step(): number /* this round's net */, summary(): SimResult }
export function compareStrategies({ rules = DEFAULT_RULES, hands = 1_000_000, seed = 42,
                                    a = { play: 'basic', betting: 'flat' },
                                    b = { play: 'basic', betting: 'hilo-ramp' },
                                    onProgress = () => {}, progressEvery = 50_000 } = {})
    // → { a: SimResult, b: SimResult, diff: { evPerHand, sdPerHand, margin95, significant } }
```
`play` and `betting` are **names** looked up in `PLAY_STRATEGIES` and `BETTING_SYSTEMS` (throw on unknown names).
Named techniques the page offers: Basic (`basic`+`flat`), Mimic the dealer (`mimic-dealer`+`flat`),
Basic + Hi-Lo ramp (`basic`+`hilo-ramp`), plus `martingale` with either play strategy.

`playRound`:
```js
state = startRound(state, bet, shoe.draw(4));
while (state.phase === 'PLAYER_TURN') {
  const hand = state.hands[state.activeHand];
  const legal = legalActions(state);
  const ctx = { trueCount: flooredTrueCount(state.runningCount, shoe.remaining()) };
  const action = decide(hand.cards, state.dealer.cards[0].rank, state.rules, legal, ctx);
  state = applyAction(state, action, shoe.draw(CARDS_NEEDED[action]));
}
while (dealerNeedsCard(state)) state = applyDealerCard(state, shoe.draw(1)[0]);
if (state.phase === 'DEALER_TURN') state = settleRound(state);
return state;
```
`createSimulation` keeps: `shoe = createLocalShoe({ deckCount: rules.decks, seed })` (shuffled once at start),
`state = createGame(rules, 0)`, `bState = system.initialState`, and accumulators. Each `step()`:
1. if `needsReshuffle(shoe.remaining(), rules)` → `shoe.shuffle()`, `state = resetCount(state)`;
2. `bet = system.nextBet(bState, { trueCount: flooredTrueCount(state.runningCount, shoe.remaining()) })`;
3. `state = playRound(state, shoe, decide, bet)`; `net = state.roundNet`;
4. update accumulators; `bState = system.afterRound(bState, net, bet)`; return `net`.

```js
/** @typedef {{
 *   play: string, betting: string, seed: number, hands: number,
 *   totalInitialBet: number, totalWagered: number, net: number,
 *   evPerHand: number, sdPerHand: number, margin95PerHand: number,          // units per round
 *   evPerInitialBet: number, margin95PerInitialBet: number,                 // headline, as a fraction (−0.0043)
 *   evPerWagered: number,
 *   wins: number, losses: number, pushes: number,                           // by sign of round net
 *   blackjacks: number, maxDrawdown: number, ruinedAtHand: number|null
 * }} SimResult */
```
Formulas (n = rounds, x = round net):
- `evPerHand = Σx / n`; `sdPerHand = sqrt(Σx²/n − evPerHand²)`; `margin95PerHand = 1.96 × sdPerHand / √n`.
- `evPerInitialBet = net / totalInitialBet`; `margin95PerInitialBet = margin95PerHand / (totalInitialBet / n)`.
- `evPerWagered = net / totalWagered` (`totalWagered` = Σ final hand bets, so doubles/splits included).
- `blackjacks` = rounds where `hands[0].result === 'blackjack'`.
- `maxDrawdown` = largest drop of cumulative net below its running peak (units).
- `ruinedAtHand` = first round where cumulative net < −startingBankroll, else `null`. The run does **not**
  stop at ruin, so EVs stay comparable.

`compareStrategies` builds two simulations with the **same seed** (each has its own shoe) and steps them in
lockstep. For each round, `d = netB − netA`; `diff.evPerHand = Σd/n`, `diff.sdPerHand`, `diff.margin95 =
1.96 × sd / √n`, `significant = Math.abs(evPerHand) > margin95`. It calls `onProgress({ done, total })` every
`progressEvery` rounds and at the end. Expected speed: 2 × 1M rounds in well under a minute on a laptop
(target < 20 s); profile before optimising anything.

### 6.2 `sim-worker.js`
```js
import { compareStrategies } from './simulator.js';
self.onmessage = (event) => { /* see protocol */ };
```
Protocol (all plain objects):
| Direction | Message |
|---|---|
| page → worker | `{ type: 'run', runId, rules, hands, seed, a: { play, betting }, b: { play, betting } }` |
| worker → page | `{ type: 'progress', runId, done, total }` |
| worker → page | `{ type: 'result', runId, result }` (`result` = `compareStrategies` return value) |
| worker → page | `{ type: 'error', runId, message }` (catch everything, never let the worker die silently) |
The page ignores messages whose `runId` is not the latest. To cancel, `worker.terminate()` and create a new one.

---

## 7. UI (`site/js/ui/`) and `index.html`

Stable element ids (QA's Playwright tests rely on these; do not rename without telling QA):
| Area | Ids / attributes |
|---|---|
| Tabs | `#tab-play`, `#tab-sim` (buttons); sections `#play`, `#sim` (one has `hidden`) |
| Header | `#bankroll`, `#shoe-status` ("212 cards left · reshuffle below 78"), `#source-status` ("Cards: Deck of Cards API" / "Cards: local shoe (seed 42)") |
| Table | `#table` with `data-phase="<phase>"`; `#dealer-cards`, `#dealer-total`, `#player-hands` (one `.hand` per hand, `.active` on the active one, `data-result` after settlement) |
| Controls | `#bet-input` (number, min 1), `#deal-btn`, buttons `[data-action="hit"|"stand"|"double"|"split"|"surrender"]` (surrender button hidden when `rules.surrender` is false), `#hint-btn` |
| Messages | `#hint-text`, `#message` (`aria-live="polite"`: results, errors, "API unreachable, switched to local shoe") |
| Count | `#count-toggle`, `#count-panel` with `#running-count`, `#true-count`, `#decks-left`, `#ramp-bet` |
| Simulator | `#sim-a-play`, `#sim-a-betting`, `#sim-b-play`, `#sim-b-betting` (selects filled from the registries), `#sim-hands` (default 1000000), `#sim-seed` (default 42), `#sim-run`, `#sim-progress` (`<progress>`), `#sim-results` |

`ui/table-view.js`
```js
export function renderTable(view)          // rebuilds the Play section from a view model; no game logic
export function bindTableControls(handlers) // handlers: { onDeal(bet), onAction(action), onHint(), onToggleCount() }
/** @typedef {{
 *   state: GameState, legal: string[], busy: boolean, hint: string|null, message: string,
 *   count: { running: number, trueCount: number, decksLeft: number, rampBet: number },
 *   shoe: { remaining: number, threshold: number, sourceLabel: string }
 * }} TableView */
```
Rendering rules: action buttons enabled only if in `view.legal` and `!view.busy`; Deal enabled only in
BETTING/ROUND_OVER, `!busy`, and 1 <= bet <= bankroll. Hole card shows `CARD_BACK_IMAGE` (alt "Face-down card")
until `holeRevealed`; dealer total shows "showing 10" until then. Card `<img>`: `src=card.image`, width 80,
alt like "King of Hearts". **Every card image gets an `error` listener that replaces it with a text card**
("K♥"), because images cannot load in the offline test container. Results use words plus colour.

`ui/sim-view.js`
```js
export function readSimForm()                       // → { hands, seed, a: { play, betting }, b: { play, betting } }
export function bindSimControls({ onRun })          // onRun(readSimForm())
export function renderSimProgress({ done, total })  // updates #sim-progress and a "312,000 / 1,000,000" label
export function renderSimResult(result)             // table: technique, EV % ± margin %, hands, total wagered,
                                                    // max drawdown, blackjacks; then the B − A line and verdict
```
Verdict text: if `diff.significant`, "B beats A by X units per 100 hands (± Y)" (or "A beats B"); else
"No proven difference at this sample size (± Y units per 100 hands)". EV shown as e.g. `−0.43% ± 0.23%`.

---

## 8. Page flow and `main.js`

```js
const rules = DEFAULT_RULES;
let state = createGame(rules, 1000);
let busy = false, hint = null, message = '', seenShuffles = 0;
const source = pickCardSource({ search: location.search, deckCount: rules.decks,
  onSwitch: (reason) => { message = `Card API unavailable (${reason}). Switched to a local shoe; count reset.`; } });
```
- **Startup:** render; `busy = true`; `await source.shuffle()`; `syncShuffles()`; `busy = false`; render.
- **`drawCards(n)`** helper: `const cards = await source.draw(n); syncShuffles(); return cards;` where
  `syncShuffles()` does: if `source.shuffles() !== seenShuffles` → `state = resetCount(state)`,
  `seenShuffles = source.shuffles()`. (This is how an auto-replaced or fallback shoe resets the count
  **before** the new cards are applied.)
- **Deal** (`onDeal(bet)`): `busy = true`; if `needsReshuffle(source.remaining(), rules)` →
  `await source.shuffle()`, `syncShuffles()`, message "Cut card reached: new shoe, count reset";
  `state = startRound(state, bet, await drawCards(4))`; `await finishDealer()`; `busy = false`; render.
- **Action** (`onAction(a)`): `busy = true`; `state = applyAction(state, a, await drawCards(CARDS_NEEDED[a]))`;
  `hint = null`; `await finishDealer()`; `busy = false`; render.
- **`finishDealer()`**: `while (dealerNeedsCard(state)) { state = applyDealerCard(state, (await drawCards(1))[0]); render(); }`
  then `if (state.phase === 'DEALER_TURN') state = settleRound(state);`
- **Hint**: `strategyHint(hand.cards, state.dealer.cards[0].rank, rules, legalActions(state)).text`.
- **Count view**: `running = state.runningCount`; `trueCount = trueCount(running, source.remaining())` shown
  to one decimal; `decksLeft = remaining / 52`; `rampBet = hiloRampUnits(flooredTrueCount(...)) × bet input`.
- **Errors**: wrap every handler in try/catch; on error set `message` to a friendly sentence, `busy = false`,
  render. (With the fallback wrapper, card errors should be rare.)
- **Bankroll at 0 or below:** Deal stays disabled and `message` says "Out of chips. Reload to start again."
- **Simulator:** one module worker
  `new Worker(new URL('./sim/sim-worker.js', import.meta.url), { type: 'module' })`; `onRun(cfg)` posts
  `{ type: 'run', runId: ++lastRunId, rules, ...cfg }`, disables `#sim-run` until `result` or `error`.

No `setTimeout` animation delays in the first draft (keeps browser tests simple).

---

## 9. Tests (`tests/*.test.js`, `node:test` + `node:assert/strict`)

Helper used across files: `const c = (...ranks) => ranks.map((r) => ({ rank: r, suit: 'S', code: r + 'S' }));`
For round tests, build a rigged list of cards and pass them in; no card source needed.

| File | Must cover |
|---|---|
| hand.test.js | totals list from the `unit-testing` skill (A,9 soft 20 · A,9,A soft 21 · A,A,9 soft 21 · A,6,10 hard 17 · K,Q,2 bust · A,A,A,A soft 14); blackjack vs split 21 vs 3-card 21; K,Q is a pair; S17/H17 dealer on soft 17 |
| rules.test.js | defaults; threshold 78 for 6 decks/0.75; `needsReshuffle(77)` true, `(78)` false; invalid values throw |
| count.test.js | tags; a full `buildShoe(1)` sums to 0; true count = running ÷ (remaining/52); flooring of negatives |
| strategy.test.js | every cell of the three tables against Vic's chart (the `strategy-table-verification` skill); D/Ds/P/Rh fallbacks; 8,8 at maxHands → hard 16 row; mimic-dealer |
| betting.test.js | flat; martingale double/reset/push-unchanged/cap at 500; ramp at TC 1..5+ |
| round.test.js | deal order; peek outcomes (dealer BJ, player BJ, both); settlement table (BJ +1.5, doubled win +2, bust loses even when dealer busts, surrender −0.5 with `surrender:true`); legal actions (double only on 2 cards, DAS off, split only equal values, max 4 hands, split aces done); count updates incl. hole card only when revealed; input state not mutated |
| local-card-source.test.js | 52 × decks cards; each code appears `decks` times; same seed → same order; different seed → different order; empty before first shuffle; over-draw throws |
| api-card-source.test.js | fake `fetchFn`: value→rank mapping; `success:false` with HTTP 200 throws; 404 on draw recreates the deck; refuses over-draw without calling fetch; one retry on network error |
| select-card-source.test.js | `?source=local` gives kind 'local'; failing primary switches to fallback, calls `onSwitch`, `shuffles()` increases; `?seed=7` reproducible |
| simulator.test.js | same seed twice → identical `SimResult` (20,000 rounds); `wins+losses+pushes === hands`; martingale and flat run without errors. EV sanity bands (basic flat ≈ −0.4% to −0.45%, mimic ≈ −5.5%) are QA's statistical checks at 1M rounds, not unit tests |

---

## 10. Out of scope for the first draft (on purpose)
Insurance; index plays / Illustrious 18; re-split aces and hitting split aces (`makeRules` rejects them);
H17+surrender chart extras (Rs, Rp); a rules-settings screen; Paroli/D'Alembert/Fibonacci/1-3-2-6; saving the
bankroll between visits; animations. Each is a small, separate addition later because the seams
(rules object, `PLAY_STRATEGIES`, `BETTING_SYSTEMS`, `CardSource`) are already in place.
