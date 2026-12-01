# Blackjack Strategy Lab: Architecture (first draft)

_Owner: Sam Okafor (solution-architect) · 2026-12-01 · Decisions: `Docs/adr/0001`–`0004`_

This is the build spec for the first draft. Every file, export and data shape the developer needs is here.
**Blackjack behaviour comes from Vic's docs in `Docs/blackjack/`** (`house-rules.md`, `rules-spec.md`,
`strategy-chart.md`, `counting-and-betting.md`). This document says *where* each rule lives in code and *how*
the pieces connect. If a rule here ever disagrees with Vic's docs, **Vic's docs win**; the fix goes into the
engine function concerned, and the module structure below does not change.

---

## 1. The big picture

Two features, one engine:
1. **Play**: the page deals real cards (Deck of Cards API, or a local shoe if the API fails or `?source=local`),
   shows a basic-strategy hint and a Hi-Lo count panel.
2. **Simulate**: a Web Worker plays 1,000,000 rounds for technique A and technique B on a seeded local shoe and
   reports EV ± 95% margin for each and for the difference.

The one design rule that makes this work: **the engine is pure and synchronous**. It never fetches, never
touches the DOM, never makes random numbers. Callers draw cards first (async on the page, sync in the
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
  │  ├ api-card-source.js      │  │  count.js  strategy.js     │◀─┤       (sync loop)        │
  │  │   fetch deckofcardsapi  │  │  betting.js round.js       │  │         │                │
  │  └ local-card-source.js    │  └────────────────────────────┘  │         ▼ sync shoe      │
  │      ├ createLocalShoe ◀───┼──────────────────────────────────┼── createLocalShoe        │
  │      └ rng.js (mulberry32, │                                  └──────────────────────────┘
  │         Fisher–Yates)      │      tests/*.test.js ──imports──▶ engine/, cards/, sim/simulator.js
  └────────────────────────────┘
```

Import rules (checked in review):
- `engine/*` imports only other `engine/*` files. No `cards/`, `ui/`, `sim/`, DOM, `fetch`, `Math.random`.
- `cards/*` imports only `cards/*`.
- `sim/*` imports `engine/*`, `cards/local-card-source.js` and `cards/rng.js` only.
- `ui/*` may import pure display helpers from `engine/*` (e.g. `describeTotal`) and `cards/card-source.js`
  (`CARD_BACK_IMAGE`), never transitions.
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
    engine/rules.js                 LAB_RULES, makeRules, cut-card threshold
    engine/count.js                 Hi-Lo tags, running count, true count
    engine/strategy.js              basic-strategy tables, hint, mimic-the-dealer, PLAY_STRATEGIES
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

Conventions: the `vanilla-js-html-css` skill (2-space indent, semicolons, single quotes, JSDoc on every export,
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

### 3.2 Rules (`engine/rules.js`): exactly Vic's `LAB_RULES` (`Docs/blackjack/house-rules.md` §2)
```js
export const LAB_RULES = Object.freeze({
  decks: 6, dealerHitsSoft17: false, blackjackPays: 1.5, doubleAnyTwo: true, das: true,
  maxHands: 4, resplitAces: false, hitSplitAces: false, surrender: false, penetration: 0.75,
});
```

### 3.3 Game state (`engine/round.js`): plain data, never mutated in place
```js
/** @typedef {'BETTING'|'PLAYER_TURN'|'DEALER_TURN'|'ROUND_OVER'} Phase */
/** @typedef {'blackjack'|'win'|'push'|'lose'|'surrender'} HandResult */
/** @typedef {{
 *   cards: Card[], bet: number, doubled: boolean, fromSplit: boolean, splitAces: boolean,
 *   surrendered: boolean, done: boolean, result: HandResult|null, net: number|null
 * }} Hand */
/** @typedef {{
 *   rules: Rules,
 *   phase: Phase,
 *   bankroll: number,           // units; changes only at settlement; may be Infinity (simulator test mode)
 *   runningCount: number,       // Hi-Lo, every card SEEN since the last shuffle
 *   hands: Hand[],              // 1..rules.maxHands; empty in BETTING
 *   activeHand: number,         // index into hands during PLAYER_TURN
 *   dealer: { cards: Card[], holeRevealed: boolean },  // cards[0] = up card, cards[1] = hole card
 *   roundBet: number|null,      // the initial bet of the current/last round
 *   roundNet: number|null,      // sum of hand nets, set at settlement
 *   roundsPlayed: number
 * }} GameState */
```
Example right after a deal of 8♠ 10♦ 8♥ 6♣ (player 8,8 vs dealer 10):
```js
{ rules, phase: 'PLAYER_TURN', bankroll: 1000, runningCount: -1, activeHand: 0,
  roundBet: 10, roundNet: null, roundsPlayed: 0,
  hands: [{ cards: [8S, 8H], bet: 10, doubled: false, fromSplit: false, splitAces: false,
            surrendered: false, done: false, result: null, net: null }],
  dealer: { cards: [0D, 6C], holeRevealed: false } }
```
(The 6 hole card is not counted yet: running count = 0 + 0 − 1 + 0 = −1.)

Immutability: each transition returns a new state object; copy only the arrays/hands it changes with spread
(`{ ...state, hands: newHands }`). Do **not** use `structuredClone` (too slow for 1M simulated rounds).
Tests check the input state is unchanged.

### 3.4 Phases
```
 createGame ─▶ BETTING ──startRound(bet, 4 cards)──┐
                  ▲                                 │ dealer BJ or player BJ? ── yes ──▶ reveal hole, settle ─▶ ROUND_OVER
                  │                                 │ no
                  │                                 ▼
                  │                       ┌──▶ PLAYER_TURN ──applyAction(...)──┐
                  │                       │       │  ▲                          │ hand done → next unfinished hand
                  │                       │       │  └─ applyPlayerCard ◀── playerNeedsCard (split hand with 1 card)
                  │                       └───────┘
                  │                               │ all hands done: reveal hole (count it)
                  │                               ├── every hand bust/surrendered ──▶ settle ─▶ ROUND_OVER
                  │                               ▼
                  │                         DEALER_TURN ──applyDealerCard while dealerNeedsCard──▶ settleRound
                  │                                                                                 │
 (startRound also accepted from ROUND_OVER) ◀── caller: if needsReshuffle → shuffle + resetCount ◀─ ROUND_OVER
```
- Insurance/even money is **not offered** in the first draft (Vic, `house-rules.md` rule 12). No INSURANCE phase.
- Peek is implicit: dealer blackjack is only possible with an A or 10-value up card, so checking
  `isBlackjack(dealer.cards)` right after the deal *is* the peek.

---

## 4. Engine modules (`site/js/engine/`)

### 4.1 `hand.js`
```js
export function rankValue(rank)                 // → number: 'A'→11, '10','J','Q','K'→10, else Number(rank)
export function chartRank(rank)                 // → '2'..'9','10','A' ('J','Q','K' → '10'); used by strategy
export function handTotal(cards)                // → { total: number, soft: boolean }
export function isBust(cards)                   // → boolean, total > 21
export function isBlackjack(cards, fromSplit = false)  // → boolean: 2 cards, total 21, !fromSplit
export function isPair(cards)                   // → boolean: 2 cards with equal rankValue (K,Q is a pair)
export function dealerShouldHit(cards, rules)   // → boolean: total < 17, or soft 17 && rules.dealerHitsSoft17
export function describeTotal(cards, fromSplit = false)
                                                // → 'blackjack' | 'bust (23)' | 'soft 17' | 'hard 15'
```
`handTotal`: count aces as 11, then while total > 21 and an ace still counts 11, subtract 10. `soft` is true
when an ace still counts 11 (A,A,9 → soft 21; A,6,10 → hard 17).

### 4.2 `rules.js`
```js
export const LAB_RULES                          // section 3.2
export function makeRules(overrides = {})       // → frozen { ...LAB_RULES, ...overrides }, validated
export function shoeSize(rules)                 // → rules.decks * 52                            (312)
export function cutCardRemaining(rules)         // → Math.round(shoeSize * (1 - penetration))   (78)
export function needsReshuffle(cardsRemaining, rules)  // → cardsRemaining < cutCardRemaining(rules)
```
`makeRules` throws `Error` with a clear message when: an unknown key is given; `decks` is not an integer 1–8;
`maxHands` is not an integer 1–4; `penetration` is outside 0.5–0.9; `blackjackPays` is not > 0; a boolean flag
is not boolean; or `resplitAces`/`hitSplitAces` is `true` ("not supported in the first draft").
The first draft only ever uses `LAB_RULES`; `makeRules` exists so tests can flip S17/H17, DAS, surrender etc.

### 4.3 `count.js` (Vic: `counting-and-betting.md` §2–3)
```js
export function hiLoTag(rank)                   // → +1 for 2–6, 0 for 7–9, −1 for 10,J,Q,K,A
export function addToCount(running, cards)      // → running + sum of tags
export function trueCount(running, cardsRemaining)        // → running * 52 / cardsRemaining  (exact; 0 if cardsRemaining <= 0)
export function flooredTrueCount(running, cardsRemaining) // → Math.floor(running * 52 / cardsRemaining) (0 if <= 0)
```
Write it as `running * 52 / cardsRemaining` (not `running / (cardsRemaining / 52)`) so exact multiples floor
correctly. `cardsRemaining` is always the card source's `remaining()` at that moment.
- **Betting** uses the floored TC taken at BETTING (after any reshuffle, before the deal).
- **Play strategies** receive the exact TC in `ctx.trueCount` (unused in the first draft; ready for index plays).

### 4.4 `strategy.js` (Vic: `strategy-chart.md`)
Copy Vic's "Machine-ready tables" block (§5 of `strategy-chart.md`) **as is**: `UP`, `HARD` (rows 4–21),
`SOFT` (rows 12–21), `PAIRS` (keys `'2'..'10','A'`). Codes: `'H' 'S' 'D' 'Ds' 'P'`. No surrender codes and no
H17/no-DAS overlays in the first draft (Vic §6 says those are not used yet).
```js
export const UP, HARD, SOFT, PAIRS              // Vic's block, verbatim

export function lookupStrategy(playerCards, dealerUpRank, { ignorePair = false } = {})
    // → { table: 'pair'|'soft'|'hard', row: string|number, code: 'H'|'S'|'D'|'Ds'|'P' }
    // pair table if 2 cards && isPair && !ignorePair (key = chartRank of the card);
    // else soft table if handTotal().soft (key = total); else hard table (key = total).
    // column = UP.indexOf(chartRank(dealerUpRank)).
export function codeToAction(code, legal)
    // 'H'→'hit'  'S'→'stand'  'D'→('double' if legal, else 'hit')  'Ds'→('double' if legal, else 'stand')
export function basicStrategy(playerCards, dealerUpRank, rules, legal, ctx = {})
    // → 'hit'|'stand'|'double'|'split'
    // lookup; 'P' and 'split' legal → 'split'; 'P' but not legal → lookup again with ignorePair:true
    // (8,8 → hard 16, A,A → soft 12); then codeToAction. rules and ctx are unused in the first draft.
export function mimicDealer(playerCards, dealerUpRank, rules, legal, ctx = {})
    // → dealerShouldHit(playerCards, rules) ? 'hit' : 'stand'   (Vic §7: never doubles/splits/surrenders)
export function strategyHint(playerCards, dealerUpRank, rules, legal)
    // → { action, code, text }   text examples:
    //   'Hard 16 vs 10: Hit.'   'Soft 18 vs 4: Double.'   'Pair of 8s vs A: Split.'
    //   'Hard 11 vs 6: the chart says Double, but doubling isn't allowed now, so Hit.'
export const PLAY_STRATEGIES = {
  basic:          { label: 'Basic strategy',   decide: basicStrategy },
  'mimic-dealer': { label: 'Mimic the dealer', decide: mimicDealer },
};
```
A **play strategy** is any function `(playerCards, dealerUpRank, rules, legal, ctx) → action` that returns a
member of `legal`. `dealerUpRank` is the raw rank (`'K'` is fine). A later "Hi-Lo + I18" strategy is just a
third entry that reads `ctx.trueCount`.

### 4.5 `betting.js` (Vic: `counting-and-betting.md` §4 and §7)
```js
export const TABLE_LIMITS = Object.freeze({ minBet: 1, maxBet: 500 });   // units, per initial bet
export function hiLoBet(tcFloor)                // → 8 if >=5, 6 if 4, 4 if 3, 2 if 2, else 1 (Vic's function, verbatim)
/** @typedef {{ label: string, initialState: object,
 *   nextBet: (bState: object, ctx: { tcFloor: number }) => number,
 *   afterRound: (bState: object, roundNet: number, bet: number) => object }} BettingSystem */
export const BETTING_SYSTEMS = {
  flat:        { label: 'Flat (1 unit)',  initialState: {},                              nextBet: () => 1, ... },
  martingale:  { label: 'Martingale',     initialState: { units: 1, hitTableMax: false }, nextBet: (s) => s.units, ... },
  'hilo-ramp': { label: 'Hi-Lo ramp 1–8', initialState: {},                              nextBet: (s, ctx) => hiLoBet(ctx.tcFloor), ... },
};
```
`afterRound` is pure (returns a new object). Flat and hilo-ramp return the state unchanged.
Martingale `afterRound(s, net, bet)` (Vic §7.2): `net > 0` → `{ units: 1, hitTableMax: false }`;
`net === 0` → `{ units: bet, hitTableMax: false }`; `net < 0` → if `2 × bet > TABLE_LIMITS.maxBet` then
`{ units: 1, hitTableMax: true }` (progression failed, the simulator counts it) else `{ units: 2 × bet, hitTableMax: false }`.
"Win/loss" is the sign of the **whole round's** net, so doubles and splits count once.

### 4.6 `round.js` (Vic: `rules-spec.md`)
```js
export const CARDS_NEEDED = Object.freeze({ hit: 1, double: 1, split: 0, stand: 0, surrender: 0 });

export function createGame(rules = LAB_RULES, bankroll = 1000)  // → GameState in 'BETTING', count 0
export function startRound(state, bet, cards)
    // phase must be 'BETTING' or 'ROUND_OVER'; 0 < bet <= bankroll; cards.length === 4.
    // Deal order: cards[0] player, cards[1] dealer up, cards[2] player, cards[3] dealer hole.
    // Count cards[0..2]. If isBlackjack(dealer) or isBlackjack(player) → reveal hole (count it), settle,
    // 'ROUND_OVER'. Otherwise 'PLAYER_TURN', activeHand 0.
export function legalActions(state)              // → subset of ['hit','stand','double','split','surrender'], in that order
export function applyAction(state, action, cards = [])
    // action in legalActions(state); cards.length === CARDS_NEEDED[action]. Counts new cards.
export function playerNeedsCard(state)           // → PLAYER_TURN && active hand has exactly 1 card (a fresh split hand)
export function applyPlayerCard(state, card)     // requires playerNeedsCard; deals that hand its 2nd card, counts it
export function dealerNeedsCard(state)           // → phase === 'DEALER_TURN' && dealerShouldHit(dealer.cards, rules)
export function applyDealerCard(state, card)     // requires dealerNeedsCard; appends + counts the card
export function settleRound(state)               // requires 'DEALER_TURN' && !dealerNeedsCard → 'ROUND_OVER'
export function settleHand(hand, dealerCards, rules)  // → { result: HandResult, net: number }  (pure helper)
export function resetCount(state)                // → { ...state, runningCount: 0 }  (after every shuffle)
```
Every function throws `Error` with a readable message on misuse
(e.g. `'Illegal action "split" (legal: hit, stand, double)'`, `'hit needs 1 card, got 0'`).

**`legalActions`**: empty unless `phase === 'PLAYER_TURN'` and `!playerNeedsCard(state)`.
With `hand = hands[activeHand]`, `two = hand.cards.length === 2`,
`free = state.bankroll − Σ hands[i].bet` (money not yet on the table):
| Action | Legal when |
|---|---|
| hit, stand | always (an unfinished hand is always below 21 and never a finished split ace) |
| double | `two` && (`rules.doubleAnyTwo` or hand is hard 10/11) && (`!hand.fromSplit` or `rules.das`) && `free >= hand.bet` |
| split | `two` && `isPair(hand.cards)` && `hands.length < rules.maxHands` && `free >= hand.bet` |
| surrender | `rules.surrender` && `two` && `hands.length === 1` && `!hand.fromSplit` |
When the bankroll can't cover a double/split, it's simply not legal; the strategy's fallbacks take over.

**`applyAction` effects** on the active hand:
- `hit`: add the card; the hand is done if total >= 21 (auto-stand on 21).
- `stand`: done.
- `double`: `bet *= 2`, `doubled = true`, add the card, done.
- `split` (no cards): hand `[x, y]` becomes `[x]` and `[y]`, the new hand inserted **directly after**, same bet,
  both `fromSplit: true`, `splitAces: x.rank === 'A'`. `activeHand` stays on the first one, which now
  `playerNeedsCard`.
- `surrender`: `surrendered = true`, done.

**`applyPlayerCard`**: add the card to the active (one-card) hand and count it. The hand is done if it is a
split-ace hand (one card each, `hitSplitAces` is false) or its total is 21 (21, not blackjack).
This gives Vic's casino order (`rules-spec.md` §5): a split hand gets its 2nd card only when play reaches it;
for split aces, first ace then second ace, back to back.

**Advance** (after every `applyAction` / `applyPlayerCard`): `activeHand` = first index >= current whose hand
is not done. If none: reveal the hole card (`holeRevealed = true`, count it); if every hand is bust or
surrendered → settle → `'ROUND_OVER'`; otherwise `'DEALER_TURN'`.

**Settlement** (`settleHand`; Vic's `rules-spec.md` §4; `hand.bet` already includes any double):
1. surrendered → `surrender`, `−bet/2`.
2. player bust → `lose`, `−bet` (even if the dealer busts).
3. player blackjack (`isBlackjack(cards, fromSplit)`) and dealer blackjack → `push`, 0.
4. player blackjack → `blackjack`, `+bet × rules.blackjackPays` (no rounding: 5 units pays 7.5).
5. dealer blackjack → `lose`, `−bet`.
6. dealer bust → `win`, `+bet`; higher total → `win`, `+bet`; lower → `lose`, `−bet`; equal → `push`, 0.
Settling a round fills each hand's `result`/`net`, sets `roundNet` = Σ nets, `bankroll += roundNet`,
`roundsPlayed += 1`, `phase = 'ROUND_OVER'`.

**Count rule:** a card is added to `runningCount` the moment it becomes visible: player cards and the up card
at the deal, every hit/double/split/dealer card when applied, the hole card when revealed. QA invariant: after
every round, `runningCount` = Σ tags of every card dealt since the last shuffle.

**Reshuffle rule (caller's job, between rounds only):** before `startRound`, if
`needsReshuffle(source.remaining(), rules)` → `source.shuffle()` then `state = resetCount(state)`.
With at least 78 cards at the start of a round, a round cannot run out of cards (if a draw ever does, the card
source throws: that's a bug).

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
the next n cards (pointer + `slice`) and throws `Error('Shoe has only X cards, asked for N')` if n > remaining.
A new shoe is **empty** (`remaining() === 0`) until the first `shuffle()`.
`createLocalCardSource` wraps a `createLocalShoe` with `async` methods.

### 5.4 `api-card-source.js`
```js
export const API_BASE = 'https://deckofcardsapi.com/api/deck';
export function createApiCardSource({ deckCount = 6, fetchFn = globalThis.fetch, timeoutMs = 2000,
                                      retryDelayMs = 500 } = {})   // → CardSource (kind 'api')
```
Worst case for an unreachable API: 2 s timeout + 0.5 s wait + 2 s retry = **4.5 s** before the fallback to the
local shoe, inside US-9's 5-second limit.
Internals (follow the `fetch-and-async-js` and `deck-of-cards-api` skills):
- `apiGet(path)`: `fetchFn(url, { signal })` with an `AbortController` timeout; parse JSON; if `!data.success`
  throw an `Error(data.error)` with `.status = res.status` (some errors arrive with HTTP 200). On a network
  error or timeout, wait `retryDelayMs` and retry **once**, then throw. `success:false` is not retried.
- `shuffle()`: no deck yet → `new/shuffle/?deck_count=${deckCount}` and store `deck_id`; otherwise
  `${deckId}/shuffle/` (full reset). On 404 (expired deck) create a new deck instead. Update `remaining`,
  increment `shuffles`.
- `draw(n)`: `n === 0` → `[]`; no deck → `await shuffle()` first; `n > remaining()` → throw (never over-draw:
  the API would empty the deck); `${deckId}/draw/?count=${n}`; on 404 → `shuffle()` (new deck) and retry the
  draw once; map with `fromApiCard`; update `remaining` from the response.
- Requests are awaited one at a time; never two in parallel.
- `fetchFn` is injectable so `tests/api-card-source.test.js` uses a fake and never touches the network.
  Fake shape: `async (url, { signal }) => ({ status: 200, json: async () => ({ success: true, ... }) })`.

### 5.5 `select-card-source.js` (fallback and URL flags)
```js
export function withFallback(primary, fallback, { onSwitch = () => {} } = {})   // → CardSource
export function pickCardSource({ search = '', deckCount = 6, onSwitch, fetchFn } = {})  // → CardSource
```
`withFallback`: forwards every call to the current source (starts as `primary`). If `primary.shuffle()` or
`primary.draw(n)` throws, it switches **permanently** to `fallback`, calls `await fallback.shuffle()`, then
completes the original call on the fallback (`draw(n)` → `fallback.draw(n)`; `shuffle()` → done), calls
`onSwitch(error.message)` and does not rethrow. `kind` and `remaining()` read the current source;
`shuffles()` returns `primary.shuffles() + fallback.shuffles()` (so a switch shows up as a shuffle).

`pickCardSource`: parse `new URLSearchParams(search)`.
- `seed` = integer from `?seed=` if valid, else `Date.now() >>> 0`.
- `local = createLocalCardSource({ deckCount, seed })`.
- `?source=local` → return `local` (forced; QA uses this in the container, which can't reach the API).
- otherwise → `withFallback(createApiCardSource({ deckCount, fetchFn }), local, { onSwitch })`.

QA URL: `http://localhost:8000/?source=local&seed=42` gives the same cards on every load.

---

## 6. Simulator (`site/js/sim/`)

### 6.1 `simulator.js`
```js
export function playRound(state, shoe, decide, bet)
    // sync: one full round on a SyncShoe; returns the 'ROUND_OVER' state.
export function createSimulation({ rules = LAB_RULES, play = 'basic', betting = 'flat', seed = 42,
                                   startingBankroll = 1000, sessionRounds = 1000 } = {})
    // → { step(): number /* this round's net */, summary(): SimResult }
export function compareStrategies({ rules = LAB_RULES, hands = 1_000_000, seed = 42,
                                    startingBankroll = 1000, sessionRounds = 1000,
                                    a = { play: 'basic', betting: 'flat' },
                                    b = { play: 'basic', betting: 'hilo-ramp' },
                                    onProgress = () => {}, progressEvery = 50_000 } = {})
    // → { a: SimResult, b: SimResult, diff: { evPerHand, sdPerHand, margin95, significant } }
```
`play` and `betting` are **names** looked up in `PLAY_STRATEGIES` / `BETTING_SYSTEMS` (throw on unknown names).
The page's technique menu (Vic, `counting-and-betting.md` §8) is built from these pairs:
| Technique | play | betting |
|---|---|---|
| Basic strategy (flat) | `basic` | `flat` |
| Mimic the dealer | `mimic-dealer` | `flat` |
| Hi-Lo counting (basic + ramp, no index plays) | `basic` | `hilo-ramp` |
| Martingale | `basic` | `martingale` |

`playRound`:
```js
state = startRound(state, bet, shoe.draw(4));
while (state.phase === 'PLAYER_TURN') {
  if (playerNeedsCard(state)) { state = applyPlayerCard(state, shoe.draw(1)[0]); continue; }
  const hand = state.hands[state.activeHand];
  const legal = legalActions(state);
  const ctx = { trueCount: trueCount(state.runningCount, shoe.remaining()) };
  const action = decide(hand.cards, state.dealer.cards[0].rank, state.rules, legal, ctx);
  state = applyAction(state, action, shoe.draw(CARDS_NEEDED[action]));
}
while (dealerNeedsCard(state)) state = applyDealerCard(state, shoe.draw(1)[0]);
if (state.phase === 'DEALER_TURN') state = settleRound(state);
return state;
```
`createSimulation` keeps `shoe = createLocalShoe({ deckCount: rules.decks, seed })` (shuffled once at start),
`state = createGame(rules, startingBankroll)`, `bState = system.initialState`, session counters and
accumulators. Sessions follow Vic's `counting-and-betting.md` §7.3. Each `step()`:
1. if `needsReshuffle(shoe.remaining(), rules)` → `shoe.shuffle()`, `state = resetCount(state)`;
2. if the session has played `sessionRounds` rounds → end the session (not ruined);
3. `bet = system.nextBet(bState, { tcFloor: flooredTrueCount(state.runningCount, shoe.remaining()) })`;
4. if `state.bankroll < bet` → end the session **ruined**, then recompute `bet` with the fresh `bState`;
5. `state = playRound(state, shoe, decide, bet)`; `net = state.roundNet`;
6. update accumulators; `bState = system.afterRound(bState, net, bet)`; if `bState.hitTableMax` → `tableMaxHits++`;
   return `net`.
"End the session" = record the session's net (Σ its round nets) and ruined flag, then
`state = { ...state, bankroll: startingBankroll }`, `bState = system.initialState`, session round count 0.
The shoe and the running count carry on. The last (possibly partial) session is recorded by `summary()`.
`startingBankroll: Infinity` is **test mode**: no ruin, no bankroll-short fallbacks (Vic §7.3).

```js
/** @typedef {{
 *   play: string, betting: string, seed: number, hands: number,
 *   totalInitialBet: number, totalWagered: number, net: number, avgInitialBet: number,
 *   evPerHand: number, sdPerHand: number, margin95PerHand: number,          // units per round
 *   evPerInitialBet: number, margin95PerInitialBet: number,                 // headline, a fraction (−0.0043)
 *   evPerWagered: number,
 *   wins: number, losses: number, pushes: number,                           // by sign of the round net
 *   blackjacks: number, maxDrawdown: number, tableMaxHits: number,
 *   roundsAtTcFloor2Plus: number,                                          // rounds whose betting tcFloor >= 2 (Vic test #8)
 *   sessions: number, ruinedSessions: number, avgSessionNet: number, worstSessionNet: number
 * }} SimResult */
```
Formulas (n = rounds, x = round net):
- `evPerHand = Σx / n`; `sdPerHand = sqrt(Σx²/n − evPerHand²)`; `margin95PerHand = 1.96 × sdPerHand / √n`.
- `evPerInitialBet = net / totalInitialBet`; `margin95PerInitialBet = margin95PerHand / avgInitialBet`,
  where `avgInitialBet = totalInitialBet / n`.
- `evPerWagered = net / totalWagered` (`totalWagered` = Σ final hand bets, so doubles and splits included).
- `blackjacks` = rounds where `hands[0].result === 'blackjack'`.
- `roundsAtTcFloor2Plus` is counted for every technique (it reads the shoe, not the bet), so QA can check the TC code.
- `maxDrawdown` = largest drop of cumulative net below its running peak (units, across the whole run).

`compareStrategies` builds two simulations with the **same seed** (each has its own shoe from that seed) and
steps them in lockstep. Per round `d = netB − netA`; `diff.evPerHand = Σd/n`, `diff.sdPerHand`,
`diff.margin95 = 1.96 × sd / √n`, `significant = Math.abs(evPerHand) > margin95`. Calls
`onProgress({ done, total })` every `progressEvery` rounds and once at the end.
Because flat and hilo-ramp make identical play decisions, on the same seed with `startingBankroll: Infinity`
they see identical cards and `roundNet / bet` is identical round by round (Vic's exact test E2 in
`Docs/blackjack/expected-results.md`; Martingale too, since it also plays basic strategy).
Speed target: 2 × 1M rounds in under ~20 s on a laptop; profile before optimising anything.

### 6.2 `sim-worker.js`
```js
import { compareStrategies } from './simulator.js';
self.onmessage = (event) => { /* see protocol */ };
```
| Direction | Message (plain objects) |
|---|---|
| page → worker | `{ type: 'run', runId, rules, hands, seed, a: { play, betting }, b: { play, betting } }` |
| worker → page | `{ type: 'progress', runId, done, total }` |
| worker → page | `{ type: 'result', runId, result }` (`result` = the `compareStrategies` return value) |
| worker → page | `{ type: 'error', runId, message }` (catch everything; never let the worker die silently) |
The page ignores messages whose `runId` isn't the latest. To cancel, `worker.terminate()` and create a new one.

---

## 7. UI (`site/js/ui/`) and `index.html`

Stable element ids (QA's Playwright tests rely on these; tell QA before renaming any):
| Area | Ids / attributes |
|---|---|
| Tabs | `#tab-play`, `#tab-sim` (buttons); sections `#play`, `#sim` (the inactive one has `hidden`) |
| Header | `#bankroll`, `#shoe-status` ("212 cards left · reshuffle below 78"), `#source-status` ("Cards: Deck of Cards API" / "Cards: local shoe (seed 42)") |
| Table | `#table` with `data-phase="<phase>"`; `#dealer-cards`, `#dealer-total`, `#player-hands` (one `.hand` per hand, `.active` on the active one, `data-result` after settlement) |
| Controls | `#bet-input` (number, min 1, default 10), `#deal-btn`, buttons `[data-action="hit"\|"stand"\|"double"\|"split"\|"surrender"]` (surrender hidden while `rules.surrender` is false), `#hint-btn` |
| Messages | `#hint-text`; `#source-notice` (`role="status"`, persistent for the whole session: "Using local cards (?source=local)." or "Card API unavailable: using local cards."; `hidden` while the API is in use; added for QA M1); `#message` (`aria-live="polite"`: per-round results, errors and the one-time fallback reason; cleared at every deal) |
| Count | `#count-toggle`, `#count-panel` with `#running-count`, `#true-count`, `#decks-left`, `#ramp-bet` |
| Simulator | `#sim-a-play`, `#sim-a-betting`, `#sim-b-play`, `#sim-b-betting` (selects filled from the registries; A defaults to basic/flat, B to basic/hilo-ramp), `#sim-hands` (default 1000000), `#sim-seed` (default 12345, per US-10; the engine functions' own `seed = 42` default in §6 is unchanged), `#sim-run`, `#sim-progress` (`<progress>`), `#sim-results` |

`ui/table-view.js`
```js
export function renderTable(view)           // rebuilds the Play section from a view model; no game logic
export function bindTableControls(handlers) // handlers: { onDeal(bet), onAction(action), onHint(), onToggleCount() }
/** @typedef {{
 *   state: GameState, legal: string[], busy: boolean, hint: string|null, message: string,
 *   count: { running: number, trueCount: number, decksLeft: number, rampBet: number },
 *   shoe: { remaining: number, cutCard: number, sourceLabel: string }
 * }} TableView */
```
Rendering rules: action buttons enabled only if in `view.legal` and `!view.busy`; Deal enabled only in
BETTING/ROUND_OVER, `!busy`, and 1 <= bet <= bankroll. The hole card shows `CARD_BACK_IMAGE` (alt
"Face-down card") until `holeRevealed`; the dealer total shows "showing 10" until then. Card `<img>`:
`src = card.image`, width 80, alt like "King of Hearts". **Every card image gets an `error` listener that swaps
it for a text card** ("K♥"), because images can't load in the offline test container. Results use words plus
colour. Money shows 2 decimals (a 3:2 payout on an odd bet is fractional).

`ui/sim-view.js`
```js
export function readSimForm()                       // → { hands, seed, a: { play, betting }, b: { play, betting } }
export function bindSimControls({ onRun })          // onRun(readSimForm())
export function renderSimProgress({ done, total })  // updates #sim-progress and a "312,000 / 1,000,000" label
export function renderSimResult(result)             // table per technique: EV % ± margin %, hands, total wagered,
                                                    // max drawdown, sessions ruined %, table-max hits; then B − A and verdict
```
Verdict: if `diff.significant`, "B beats A by X units per 100 hands (± Y)" (or "A beats B"); otherwise
"No proven difference at this sample size (± Y units per 100 hands)". EV shown like `−0.43% ± 0.23%`.

---

## 8. Page flow and `main.js`

```js
const rules = LAB_RULES;
let state = createGame(rules, 1000);
let busy = false, hint = null, message = '', seenShuffles = 0;
let sourceNotice = forcedLocal ? 'Using local cards (?source=local).' : ''; // never cleared by a deal (QA M1)
const source = pickCardSource({ search: location.search, deckCount: rules.decks,
  onSwitch: (reason) => {
    sourceNotice = 'Card API unavailable: using local cards.';
    message = `Reason: ${reason}. The count was reset to 0.`;
  } });
```
- **Startup:** render; `busy = true`; `await source.shuffle()`; `syncShuffles()`; `busy = false`; render.
- **`drawCards(n)`**: `const cards = await source.draw(n); syncShuffles(); return cards;` where `syncShuffles()`
  does: if `source.shuffles() !== seenShuffles` → `state = resetCount(state)`, `seenShuffles = source.shuffles()`.
  This is how an auto-replaced or fallback shoe resets the count **before** its new cards are applied.
- **Deal** (`onDeal(bet)`): `busy = true`; if `needsReshuffle(source.remaining(), rules)` →
  `await source.shuffle()`, `syncShuffles()`, message "Cut card reached: new shoe, count reset";
  `state = startRound(state, bet, await drawCards(4))`; `await continueRound()`; `busy = false`; render.
- **Action** (`onAction(a)`): `busy = true`; `state = applyAction(state, a, await drawCards(CARDS_NEEDED[a]))`;
  `hint = null`; `await continueRound()`; `busy = false`; render.
- **`continueRound()`**:
  ```js
  while (playerNeedsCard(state)) state = applyPlayerCard(state, (await drawCards(1))[0]);
  while (dealerNeedsCard(state)) { state = applyDealerCard(state, (await drawCards(1))[0]); render(); }
  if (state.phase === 'DEALER_TURN') state = settleRound(state);
  ```
- **Hint**: `strategyHint(hand.cards, state.dealer.cards[0].rank, rules, legalActions(state)).text`.
- **Count view**: `running = state.runningCount`; `trueCount(running, source.remaining())` shown to 1 decimal;
  `decksLeft = remaining / 52` to 1 decimal; `rampBet = hiLoBet(flooredTrueCount(...)) × bet input`.
  The face-down hole card is never in the count (Vic).
- **Errors**: wrap every handler in try/catch; on error set a friendly `message`, `busy = false`, render.
- **Bankroll below the bet:** Deal disabled; at 0 the message says "Out of chips. Reload to start again."
- **Simulator:** one module worker
  `new Worker(new URL('./sim/sim-worker.js', import.meta.url), { type: 'module' })`; `onRun(cfg)` posts
  `{ type: 'run', runId: ++lastRunId, rules, ...cfg }` and disables `#sim-run` until `result` or `error`.

No animation delays in the first draft (keeps browser tests simple).

---

## 9. Tests (`tests/*.test.js`, `node:test` + `node:assert/strict`)

Shared helper: `const c = (...ranks) => ranks.map((r) => ({ rank: r, suit: 'S', code: r + 'S' }));`
Round tests pass rigged card lists straight into the transitions; no card source needed.
Vic's worked examples (`rules-spec.md` §7, `counting-and-betting.md`) are the oracles.

| File | Must cover |
|---|---|
| hand.test.js | A,9 soft 20 · A,9,A soft 21 · A,A,9 soft 21 · A,6,10 hard 17 · K,Q,2 bust · A,A,A,A soft 14; blackjack vs split 21 vs 3-card 21; K,Q is a pair; S17/H17 dealer on soft 17 |
| rules.test.js | `LAB_RULES` values; cut card 78; `needsReshuffle(77)` true, `(78)` false; invalid values throw |
| count.test.js | tags; `buildShoe(6)` sums to 0; TC = RC × 52 / remaining; floor of −0.3 is −1; RC 6 with 104 left floors to exactly 3 |
| strategy.test.js | all 380 cells vs Vic's Markdown tables (`strategy-table-verification`); D→H, Ds→S, P-not-legal → total (8,8 → hard 16, A,A → soft 12); multi-card soft hands; mimic-dealer |
| betting.test.js | flat; martingale win/push/loss, the 1,2,…,256 then reset sequence with `hitTableMax`; `hiLoBet` for TC ≤1..≥5 |
| round.test.js | deal order; peek outcomes (dealer BJ, player BJ, both); every settlement row in Vic's §4; legal actions (double only on 2 cards, DAS off, equal-value split, 4-hand max, bankroll short blocks double/split); split order (2nd card only when the hand is reached; split aces one card each, A on A = soft 12, done); hole card counted only when revealed; RC invariant after a round; input state not mutated |
| local-card-source.test.js | 52 × decks cards; each code appears `decks` times; same seed → same order; different seed → different order; empty before first shuffle; over-draw throws |
| api-card-source.test.js | fake `fetchFn`: value → rank mapping; `success:false` with HTTP 200 throws; 404 on draw recreates the deck; over-draw refused without calling fetch; one retry on network error |
| select-card-source.test.js | `?source=local` gives kind 'local'; a failing primary switches to the fallback, calls `onSwitch`, `shuffles()` increases; `?seed=7` reproducible |
| simulator.test.js | same seed twice → identical `SimResult` (20,000 rounds); `wins + losses + pushes === hands`; flat vs hilo-ramp, same seed, `startingBankroll: Infinity` → identical `roundNet / bet` every round; martingale runs and counts `tableMaxHits` |
EV sanity bands at 1M rounds (basic flat about −0.40% to −0.43%, mimic about −5.5%) are QA's statistical
checks (`statistical-validation`), not unit tests.

---

## 10. Out of scope for the first draft (on purpose)
Insurance/even money; index plays (Illustrious 18); re-split aces and hitting split aces (`makeRules` rejects
them); surrender, H17 and no-DAS strategy overlays (engine supports surrender/H17/DAS flags, the chart doesn't
yet); a rules-settings screen; Paroli, D'Alembert, Fibonacci, 1-3-2-6; saving the bankroll between visits;
animations. Each is a small later addition because the seams already exist: the rules object,
`PLAY_STRATEGIES`, `BETTING_SYSTEMS` and `CardSource`.
