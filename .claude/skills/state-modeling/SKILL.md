---
name: state-modeling
description: "The blackjack round state machine and the shape of the game state object for the Blackjack Strategy Lab, including phases, transitions, legal actions and how multiple split hands are tracked. Use when designing or implementing round flow, legal-action logic, or UI enabling rules."
---

# State modeling

## Phases
```
BETTING ──deal──▶ DEALING ──▶ INSURANCE? ──▶ PEEK ──dealer BJ──▶ SETTLEMENT
                                              │no
                                              ▼
                                   PLAYER_TURN (hand i of n) ──all hands done──▶ DEALER_TURN ──▶ SETTLEMENT
                                                                                                    │
                                              BETTING ◀── RESHUFFLE? (cut card reached) ◀───────────┘
```
Player blackjack skips PLAYER_TURN. If every player hand busts or surrenders, DEALER_TURN only reveals the hole card.

## State shape (plain data so it can be logged, tested and sent to workers)
```js
{
  phase: "BETTING",
  rules: { decks:6, dealerHitsSoft17:false, blackjackPays:1.5, das:true, maxHands:4,
           surrender:false, penetration:0.75 },
  bankroll: 1000,
  hands: [ { cards:[], bet:10, doubled:false, fromSplit:false, splitAces:false, done:false, result:null } ],
  activeHand: 0,
  dealer: { cards:[], holeRevealed:false },
  count: { running:0 },           // updated on every card *seen*
  history: []                     // finished rounds, for stats
}
```

## Design rules
- Transitions are **pure functions**: `(state, action, cards?) → newState`. Network calls happen outside,
  and the cards drawn are passed in.
- `legalActions(state)` returns the allowed subset of `["hit","stand","double","split","surrender","insurance"]`.
  The UI enables buttons from it, and the simulator's strategy picks from it.
- Hole card: count it only when revealed.
