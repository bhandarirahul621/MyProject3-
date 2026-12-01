/**
 * round.js: the round state machine (Docs/blackjack/rules-spec.md, Docs/architecture.md §3–4.6).
 *
 * Every function is pure and synchronous: callers draw cards first (async on the page,
 * sync in the simulator) and pass them in. Each transition returns a NEW state object and
 * copies only the parts it changes, so the old state is never modified.
 *
 * Phases: BETTING → PLAYER_TURN → DEALER_TURN → ROUND_OVER (→ next round).
 */

import { LAB_RULES } from './rules.js';
import { addToCount } from './count.js';
import { dealerShouldHit, handTotal, isBlackjack, isBust, isPair } from './hand.js';

/** How many cards each action needs from the shoe. A split deals its cards later. */
export const CARDS_NEEDED = Object.freeze({ hit: 1, double: 1, split: 0, stand: 0, surrender: 0 });

const ACTION_ORDER = ['hit', 'stand', 'double', 'split', 'surrender'];

// ---- Small helpers -----------------------------------------------------------------------

function newHand(cards, bet, { fromSplit = false, splitAces = false } = {}) {
  return {
    cards, bet, doubled: false, fromSplit, splitAces,
    surrendered: false, done: false, result: null, net: null,
  };
}

function requirePhase(state, phases, what) {
  if (!phases.includes(state.phase)) {
    throw new Error(`${what} is not allowed in phase ${state.phase}`);
  }
}

function requireCards(cards, count, what) {
  if (!Array.isArray(cards) || cards.length !== count) {
    const got = Array.isArray(cards) ? cards.length : 0;
    throw new Error(`${what} needs ${count} card${count === 1 ? '' : 's'}, got ${got}`);
  }
}

/** Money not yet on the table: what is left to cover a double or a split. */
function freeBankroll(state) {
  let onTable = 0;
  for (const hand of state.hands) onTable += hand.bet;
  return state.bankroll - onTable;
}

/** Replace one hand in the list without touching the others. */
function replaceHand(hands, index, hand) {
  const copy = hands.slice();
  copy[index] = hand;
  return copy;
}

// ---- Creating a game and dealing ---------------------------------------------------------

/**
 * A new game waiting for the first bet. Running count starts at 0 (fresh shoe).
 * @param {object} [rules=LAB_RULES]
 * @param {number} [bankroll=1000] units; Infinity is the simulator's "test mode"
 * @returns {object} GameState in phase 'BETTING'
 */
export function createGame(rules = LAB_RULES, bankroll = 1000) {
  return {
    rules,
    phase: 'BETTING',
    bankroll,
    runningCount: 0,
    hands: [],
    activeHand: 0,
    dealer: { cards: [], holeRevealed: false },
    roundBet: null,
    roundNet: null,
    roundsPlayed: 0,
  };
}

/**
 * Place the bet and deal the opening four cards.
 * Deal order (rules-spec.md §2): cards[0] player, cards[1] dealer up, cards[2] player, cards[3] dealer hole.
 * The hole card is face down, so it is NOT counted yet.
 * If either side has blackjack the round is settled at once (the peek is implicit: the dealer can
 * only have blackjack with an A or 10-value up card).
 * @param {object} state phase 'BETTING' or 'ROUND_OVER'
 * @param {number} bet initial bet, 0 < bet <= bankroll
 * @param {object[]} cards exactly 4 cards
 * @returns {object} new GameState ('PLAYER_TURN' or 'ROUND_OVER')
 */
export function startRound(state, bet, cards) {
  requirePhase(state, ['BETTING', 'ROUND_OVER'], 'Starting a round');
  if (typeof bet !== 'number' || !(bet > 0) || bet > state.bankroll) {
    throw new Error(`Bet must be more than 0 and at most the bankroll (${state.bankroll}); got ${bet}`);
  }
  requireCards(cards, 4, 'The opening deal');

  const playerCards = [cards[0], cards[2]];
  const dealerCards = [cards[1], cards[3]];
  const dealt = {
    ...state,
    phase: 'PLAYER_TURN',
    runningCount: addToCount(state.runningCount, [cards[0], cards[1], cards[2]]),
    hands: [newHand(playerCards, bet)],
    activeHand: 0,
    dealer: { cards: dealerCards, holeRevealed: false },
    roundBet: bet,
    roundNet: null,
  };

  if (isBlackjack(dealerCards) || isBlackjack(playerCards)) {
    return settle(revealHole(dealt));
  }
  return dealt;
}

// ---- Player turn -------------------------------------------------------------------------

/**
 * True while the active hand is a fresh split hand holding only one card.
 * The caller then deals it a card with applyPlayerCard before any action is allowed.
 * @param {object} state
 * @returns {boolean}
 */
export function playerNeedsCard(state) {
  return state.phase === 'PLAYER_TURN' && state.hands[state.activeHand].cards.length === 1;
}

/**
 * The actions allowed right now for the active hand, in a fixed order.
 * @param {object} state
 * @returns {string[]} subset of ['hit','stand','double','split','surrender']
 */
export function legalActions(state) {
  if (state.phase !== 'PLAYER_TURN' || playerNeedsCard(state)) return [];
  const { rules } = state;
  const hand = state.hands[state.activeHand];
  const twoCards = hand.cards.length === 2;
  const canAffordAnotherBet = freeBankroll(state) >= hand.bet;
  const legal = ['hit', 'stand'];

  const { total, soft } = handTotal(hand.cards);
  const doubleTotalOk = rules.doubleAnyTwo || (!soft && (total === 10 || total === 11));
  if (twoCards && doubleTotalOk && (!hand.fromSplit || rules.das) && canAffordAnotherBet) {
    legal.push('double');
  }
  if (twoCards && isPair(hand.cards) && state.hands.length < rules.maxHands && canAffordAnotherBet) {
    legal.push('split');
  }
  if (rules.surrender && twoCards && state.hands.length === 1 && !hand.fromSplit) {
    legal.push('surrender');
  }
  return ACTION_ORDER.filter((action) => legal.includes(action));
}

/** What one action does to the active hand. Returns the new list of hands. */
function actOnHands(hands, index, action, cards) {
  const hand = hands[index];
  switch (action) {
    case 'hit': {
      const newCards = [...hand.cards, cards[0]];
      // A hand that reaches 21 or more is finished: 21 stands automatically, over 21 is bust.
      return replaceHand(hands, index, { ...hand, cards: newCards, done: handTotal(newCards).total >= 21 });
    }
    case 'stand':
      return replaceHand(hands, index, { ...hand, done: true });
    case 'double':
      return replaceHand(hands, index, {
        ...hand, bet: hand.bet * 2, doubled: true, cards: [...hand.cards, cards[0]], done: true,
      });
    case 'split': {
      const [first, second] = hand.cards;
      const splitAces = first.rank === 'A';
      const options = { fromSplit: true, splitAces };
      const copy = hands.slice();
      // The new hand goes directly after the one being split, so order stays left to right.
      copy.splice(index, 1, newHand([first], hand.bet, options), newHand([second], hand.bet, options));
      return copy;
    }
    case 'surrender':
      return replaceHand(hands, index, { ...hand, surrendered: true, done: true });
    default:
      throw new Error(`Unknown action "${action}"`);
  }
}

/**
 * Apply a player action to the active hand.
 * @param {object} state phase 'PLAYER_TURN'
 * @param {string} action one of legalActions(state)
 * @param {object[]} [cards=[]] exactly CARDS_NEEDED[action] cards
 * @returns {object} new GameState
 */
export function applyAction(state, action, cards = []) {
  const legal = legalActions(state);
  if (!legal.includes(action)) {
    throw new Error(`Illegal action "${action}" (legal: ${legal.join(', ') || 'none'})`);
  }
  requireCards(cards, CARDS_NEEDED[action], action);
  const hands = actOnHands(state.hands, state.activeHand, action, cards);
  return advance({ ...state, hands, runningCount: addToCount(state.runningCount, cards) });
}

/**
 * Give a fresh split hand its second card (casino order: only when play reaches that hand).
 * A split ace gets this one card and is finished; any hand reaching 21 is finished.
 * @param {object} state where playerNeedsCard(state) is true
 * @param {object} card
 * @returns {object} new GameState
 */
export function applyPlayerCard(state, card) {
  if (!playerNeedsCard(state)) throw new Error('No split hand is waiting for a card');
  if (!card) throw new Error('applyPlayerCard needs 1 card, got 0');
  const hand = state.hands[state.activeHand];
  const cards = [...hand.cards, card];
  const done = (hand.splitAces && !state.rules.hitSplitAces) || handTotal(cards).total === 21;
  const hands = replaceHand(state.hands, state.activeHand, { ...hand, cards, done });
  return advance({ ...state, hands, runningCount: addToCount(state.runningCount, [card]) });
}

/**
 * Move to the next unfinished hand. When every hand is finished, turn over the hole card and
 * either settle (every hand bust or surrendered: the dealer draws nothing) or start the dealer's turn.
 */
function advance(state) {
  for (let i = state.activeHand; i < state.hands.length; i += 1) {
    if (!state.hands[i].done) return i === state.activeHand ? state : { ...state, activeHand: i };
  }
  const revealed = revealHole(state);
  const nothingLeftToBeat = state.hands.every((hand) => hand.surrendered || isBust(hand.cards));
  return nothingLeftToBeat ? settle(revealed) : { ...revealed, phase: 'DEALER_TURN' };
}

// ---- Dealer turn -------------------------------------------------------------------------

/** Turn the hole card face up; this is the moment it joins the running count. */
function revealHole(state) {
  if (state.dealer.holeRevealed) return state;
  return {
    ...state,
    dealer: { ...state.dealer, holeRevealed: true },
    runningCount: addToCount(state.runningCount, [state.dealer.cards[1]]),
  };
}

/**
 * @param {object} state
 * @returns {boolean} true in 'DEALER_TURN' while the dealer's rule says draw
 */
export function dealerNeedsCard(state) {
  return state.phase === 'DEALER_TURN' && dealerShouldHit(state.dealer.cards, state.rules);
}

/**
 * Add one card to the dealer's hand (face up, so it is counted).
 * @param {object} state where dealerNeedsCard(state) is true
 * @param {object} card
 * @returns {object} new GameState
 */
export function applyDealerCard(state, card) {
  if (!dealerNeedsCard(state)) throw new Error('The dealer does not draw now');
  if (!card) throw new Error('applyDealerCard needs 1 card, got 0');
  return {
    ...state,
    dealer: { ...state.dealer, cards: [...state.dealer.cards, card] },
    runningCount: addToCount(state.runningCount, [card]),
  };
}

// ---- Settlement --------------------------------------------------------------------------

/**
 * Settle one hand against the dealer (rules-spec.md §4). `hand.bet` already includes any double.
 * @param {{ cards: object[], bet: number, fromSplit: boolean, surrendered: boolean }} hand
 * @param {object[]} dealerCards
 * @param {{ blackjackPays: number }} rules
 * @returns {{ result: 'blackjack'|'win'|'push'|'lose'|'surrender', net: number }}
 */
export function settleHand(hand, dealerCards, rules) {
  const { bet } = hand;
  if (hand.surrendered) return { result: 'surrender', net: -bet / 2 };
  const player = handTotal(hand.cards).total;
  // A bust loses straight away, even if the dealer busts later: this is the house's edge.
  if (player > 21) return { result: 'lose', net: -bet };

  const playerNatural = isBlackjack(hand.cards, hand.fromSplit);
  const dealerNatural = isBlackjack(dealerCards);
  if (playerNatural && dealerNatural) return { result: 'push', net: 0 };
  if (playerNatural) return { result: 'blackjack', net: bet * rules.blackjackPays };
  if (dealerNatural) return { result: 'lose', net: -bet };

  const dealer = handTotal(dealerCards).total;
  if (dealer > 21 || player > dealer) return { result: 'win', net: bet };
  if (player < dealer) return { result: 'lose', net: -bet };
  return { result: 'push', net: 0 };
}

/** Settle every hand, pay the bankroll and end the round. */
function settle(state) {
  let roundNet = 0;
  const hands = state.hands.map((hand) => {
    const { result, net } = settleHand(hand, state.dealer.cards, state.rules);
    roundNet += net;
    return { ...hand, done: true, result, net };
  });
  return {
    ...state,
    phase: 'ROUND_OVER',
    hands,
    roundNet,
    bankroll: state.bankroll + roundNet,
    roundsPlayed: state.roundsPlayed + 1,
  };
}

/**
 * Finish the round after the dealer has drawn.
 * @param {object} state phase 'DEALER_TURN' with dealerNeedsCard(state) false
 * @returns {object} new GameState in 'ROUND_OVER'
 */
export function settleRound(state) {
  requirePhase(state, ['DEALER_TURN'], 'Settling');
  if (dealerNeedsCard(state)) throw new Error('The dealer must finish drawing before settling');
  return settle(state);
}

/**
 * Reset the running count to 0. Call it after every shuffle.
 * @param {object} state
 * @returns {object} new GameState
 */
export function resetCount(state) {
  return { ...state, runningCount: 0 };
}
