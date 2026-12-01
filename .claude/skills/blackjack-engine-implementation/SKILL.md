---
name: blackjack-engine-implementation
description: "How to implement the blackjack engine as pure, testable JavaScript functions, covering hand totals, soft detection, naturals, dealer play, legal actions, round transitions, settlement and strategy lookup. Use when writing or changing site/js/engine code."
---

# Blackjack engine implementation

Follow the rules in `blackjack-rules` and the state shape in `state-modeling`. Core functions:

```js
export const rankValue = (rank) => rank === 'A' ? 11 : ['K','Q','J'].includes(rank) ? 10 : Number(rank);

/** @returns {{ total:number, soft:boolean }} */
export function handTotal(cards) {
  let total = 0, acesAsEleven = 0;
  for (const c of cards) { total += rankValue(c.rank); if (c.rank === 'A') acesAsEleven++; }
  while (total > 21 && acesAsEleven > 0) { total -= 10; acesAsEleven--; }
  return { total, soft: acesAsEleven > 0 };
}
export const isBlackjack = (hand) => hand.cards.length === 2 && !hand.fromSplit && handTotal(hand.cards).total === 21;
export const isBust = (cards) => handTotal(cards).total > 21;
export function dealerShouldHit(cards, rules) {
  const { total, soft } = handTotal(cards);
  return total < 17 || (total === 17 && soft && rules.dealerHitsSoft17);
}
```

Also implement: `legalActions(state)`, `applyAction(state, action, cards)`, `playDealer(state, drawFn)`,
`settle(state)` → per-hand result (`win|lose|push|blackjack|surrender`) and net units, plus
`strategyAction(playerCards, dealerUpRank, rules, legal)` using the tables from `basic-strategy-charts`
encoded as data (objects keyed by row and dealer up card), with fallbacks (D→H, Ds→S, Rh→H) when an action isn't legal.

Rules of thumb: treat every 10-value card as "10" in strategy lookups; pairs are checked before totals;
split aces receive one card and are done; payouts are computed from the `rules` object, never hard-coded.
