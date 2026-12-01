import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CARDS_NEEDED, applyAction, applyDealerCard, applyPlayerCard, createGame, dealerNeedsCard,
  legalActions, playerNeedsCard, resetCount, settleHand, settleRound, startRound,
} from '../site/js/engine/round.js';
import { LAB_RULES, makeRules } from '../site/js/engine/rules.js';
import { addToCount } from '../site/js/engine/count.js';
import { playRound } from '../site/js/sim/simulator.js';
import { c, cards, deepFreeze } from './helpers.js';

/** A tiny synchronous "shoe" that deals a fixed list of cards in order (a stacked deck). */
function stackedShoe(list) {
  let next = 0;
  return {
    draw(n) {
      if (next + n > list.length) throw new Error(`Stacked shoe ran out (asked for ${n})`);
      const drawn = list.slice(next, next + n);
      next += n;
      return drawn;
    },
    remaining: () => 312 - next,
    used: () => next,
  };
}

/** A decide function that replays a script of actions and fails loudly if the script runs out. */
function scripted(actions) {
  const queue = [...actions];
  return () => {
    if (queue.length === 0) throw new Error('Script ran out of actions');
    return queue.shift();
  };
}

/** Play one of Vic's worked examples through the same loop the simulator uses. */
function playExample(deal, actions, bet = 1) {
  const shoe = stackedShoe(deal);
  const state = playRound(createGame(LAB_RULES, 1000), shoe, scripted(actions), bet);
  assert.equal(shoe.used(), deal.length, 'every listed card is used, no more');
  return state;
}

const ranks = (hand) => hand.map((x) => x.rank);

// ---- Vic's worked examples (rules-spec.md §7) ---------------------------------------------

test('Example A: player blackjack pays +1.5, dealer draws nothing', () => {
  const s = playExample(cards('AS', '9D', 'KH', '7C'), []);
  assert.equal(s.phase, 'ROUND_OVER');
  assert.equal(s.roundNet, 1.5);
  assert.equal(s.hands[0].result, 'blackjack');
  assert.deepEqual(ranks(s.dealer.cards), ['9', '7']);
  assert.equal(s.dealer.holeRevealed, true);
  assert.equal(s.bankroll, 1001.5);
});

test('Example B: both blackjack is a push, no player turn', () => {
  const s = playExample(cards('AS', 'AD', 'QH', 'JC'), []);
  assert.equal(s.roundNet, 0);
  assert.equal(s.hands[0].result, 'push');
});

test('Example C: peek finds dealer blackjack, net −1', () => {
  const s = playExample(cards('10S', 'KD', '9H', 'AC'), []);
  assert.equal(s.roundNet, -1);
  assert.equal(s.hands[0].result, 'lose');
  assert.equal(s.dealer.holeRevealed, true);
});

test('Example D: hit to 25 busts, net −1, dealer draws nothing', () => {
  const s = playExample(cards('6S', '10D', '10H', '7C', '9S'), ['hit']);
  assert.equal(s.roundNet, -1);
  assert.deepEqual(ranks(s.dealer.cards), ['10', '7']);
});

test('Example E: double 11 → 20, dealer 16 → 24 busts, net +2', () => {
  const s = playExample(cards('5S', '6D', '6H', '10C', '9S', '8D'), ['double']);
  assert.equal(s.roundNet, 2);
  assert.equal(s.hands[0].bet, 2);
  assert.equal(s.hands[0].doubled, true);
  assert.deepEqual(ranks(s.dealer.cards), ['6', '10', '8']);
});

test('Example F: dealer A,6 stands on soft 17 (S17); 17 vs 17 pushes', () => {
  const s = playExample(cards('AS', '6D', '6H', 'AC'), ['stand']);
  assert.equal(s.roundNet, 0);
  assert.deepEqual(ranks(s.dealer.cards), ['6', 'A']);
  // Under H17 the dealer must hit that soft 17.
  let h17 = startRound(createGame(makeRules({ dealerHitsSoft17: true }), 1000), 1, cards('AS', '6D', '6H', 'AC'));
  h17 = applyAction(h17, 'stand');
  assert.equal(dealerNeedsCard(h17), true);
});

test('Example G: split aces, one card each; A,K is 21 not blackjack; net 0', () => {
  const s = playExample(cards('AS', '7D', 'AH', '10C', 'KS', '5D'), ['split']);
  assert.equal(s.hands.length, 2);
  assert.deepEqual(ranks(s.hands[0].cards), ['A', 'K']);
  assert.deepEqual(ranks(s.hands[1].cards), ['A', '5']);
  assert.equal(s.hands[0].result, 'win');
  assert.equal(s.hands[0].net, 1, 'paid 1:1, not 3:2');
  assert.equal(s.hands[1].result, 'lose');
  assert.equal(s.roundNet, 0);
});

test('Example H: split 8s, casino order, double both, dealer busts: net +4, 4 units wagered', () => {
  const s = playExample(cards('8S', '6D', '8H', '10C', '3S', '10D', '2C', '9S', '7H'), ['split', 'double', 'double']);
  assert.deepEqual(ranks(s.hands[0].cards), ['8', '3', '10'], '3♠ went to hand 1 before hand 2 got a card');
  assert.deepEqual(ranks(s.hands[1].cards), ['8', '2', '9']);
  assert.deepEqual(ranks(s.dealer.cards), ['6', '10', '7']);
  assert.equal(s.roundNet, 4);
  assert.equal(s.hands[0].bet + s.hands[1].bet, 4);
});

// ---- Deal and peek ----------------------------------------------------------------------

test('deal order: cards 1 and 3 to the player, 2 and 4 to the dealer; hole card not counted', () => {
  const s = startRound(createGame(), 10, cards('8S', '10D', '8H', '6C'));
  assert.equal(s.phase, 'PLAYER_TURN');
  assert.deepEqual(ranks(s.hands[0].cards), ['8', '8']);
  assert.deepEqual(ranks(s.dealer.cards), ['10', '6']);
  assert.equal(s.dealer.holeRevealed, false);
  assert.equal(s.runningCount, -1, '0 + 0 − 1, the 6 hole card is not seen yet');
  assert.equal(s.roundBet, 10);
});

test('dealer 10 up without blackjack: play continues (peek found nothing)', () => {
  const s = startRound(createGame(), 1, cards('9S', 'KD', '7H', '5C'));
  assert.equal(s.phase, 'PLAYER_TURN');
});

test('startRound validates bet, phase and card count', () => {
  const g = createGame(LAB_RULES, 100);
  assert.throws(() => startRound(g, 0, c('2', '3', '4', '5')), /Bet/);
  assert.throws(() => startRound(g, 101, c('2', '3', '4', '5')), /Bet/);
  assert.throws(() => startRound(g, 1, c('2', '3', '4')), /needs 4 cards, got 3/);
  const playing = startRound(g, 1, c('9', '7', '5', '5'));
  assert.throws(() => startRound(playing, 1, c('2', '3', '4', '5')), /not allowed in phase PLAYER_TURN/);
});

// ---- Settlement (rules-spec.md §4) ------------------------------------------------------

test('settleHand covers every row of Vic\'s settlement table', () => {
  const hand = (cs, extra = {}) => ({ cards: c(...cs), bet: 1, fromSplit: false, surrendered: false, ...extra });
  const R = LAB_RULES;
  const rows = [
    [hand(['A', 'K']), c('10', '7'), 'blackjack', 1.5],                  // 1
    [hand(['A', 'K']), c('A', 'Q'), 'push', 0],                          // 2
    [hand(['10', '9']), c('A', 'J'), 'lose', -1],                        // 3
    [hand(['10', '6', '9']), c('10', '6', '8'), 'lose', -1],             // 4 bust loses even if dealer busts
    [hand(['10', '2', 'K'], { bet: 2 }), c('10', '7'), 'lose', -2],      // 5 doubled bust
    [hand(['10', '9']), c('10', '8'), 'win', 1],                         // 6
    [hand(['10', '9']), c('10', '6', '8'), 'win', 1],                    // 6 dealer bust
    [hand(['6', '5', '9'], { bet: 2 }), c('10', '8'), 'win', 2],         // 7
    [hand(['10', '8']), c('10', '8'), 'push', 0],                        // 8
    [hand(['6', '5', '7'], { bet: 2 }), c('10', '8'), 'push', 0],        // 9
    [hand(['10', '7']), c('10', '9'), 'lose', -1],                       // 10
    [hand(['6', '5', '6'], { bet: 2 }), c('10', '9'), 'lose', -2],       // 11
    [hand(['A', 'K'], { fromSplit: true }), c('10', '7'), 'win', 1],     // 12
    [hand(['A', 'K'], { fromSplit: true }), c('10', '5', '6'), 'push', 0], // 13
    [hand(['7', '7', '7']), c('10', '5', '6'), 'push', 0],               // 14
    [hand(['10', '6'], { surrendered: true }), c('10', '7'), 'surrender', -0.5], // 15
  ];
  rows.forEach(([h, dealer, result, net], i) => {
    assert.deepEqual(settleHand(h, dealer, R), { result, net }, `row ${i + 1}`);
  });
});

test('payouts come from the rules: 6:5 pays 1.2; a 5-unit natural pays 7.5 (no rounding)', () => {
  const natural = { cards: c('A', 'K'), bet: 5, fromSplit: false, surrendered: false };
  assert.equal(settleHand(natural, c('10', '7'), LAB_RULES).net, 7.5);
  assert.equal(settleHand(natural, c('10', '7'), makeRules({ blackjackPays: 1.2 })).net, 6);
});

// ---- Legal actions ----------------------------------------------------------------------

test('legal actions on a fresh two-card hand', () => {
  const s = startRound(createGame(), 10, c('8', '10', '8', '6'));
  assert.deepEqual(legalActions(s), ['hit', 'stand', 'double', 'split']);
  const notPair = startRound(createGame(), 10, c('9', '10', '7', '6'));
  assert.deepEqual(legalActions(notPair), ['hit', 'stand', 'double']);
});

test('double only on two cards', () => {
  let s = startRound(createGame(), 10, c('2', '10', '3', '6'));
  s = applyAction(s, 'hit', c('4'));
  assert.deepEqual(legalActions(s), ['hit', 'stand']);
});

test('K,Q is an equal-value pair and may be split', () => {
  const s = startRound(createGame(), 10, c('K', '9', 'Q', '6'));
  assert.ok(legalActions(s).includes('split'));
});

test('DAS: double after split allowed under LAB rules, not with das:false', () => {
  for (const das of [true, false]) {
    let s = startRound(createGame(makeRules({ das }), 1000), 10, c('8', '6', '8', '10'));
    s = applyAction(s, 'split');
    s = applyPlayerCard(s, c('3')[0]);
    assert.equal(legalActions(s).includes('double'), das);
  }
});

test('doubleAnyTwo:false allows doubling only hard 10 and 11', () => {
  const rules = makeRules({ doubleAnyTwo: false });
  const nine = startRound(createGame(rules), 1, c('5', '6', '4', '10'));
  assert.equal(legalActions(nine).includes('double'), false);
  const eleven = startRound(createGame(rules), 1, c('5', '6', '6', '10'));
  assert.equal(legalActions(eleven).includes('double'), true);
});

test('split up to 4 hands, then split is no longer legal', () => {
  let s = startRound(createGame(), 1, c('8', '6', '8', '10'));
  s = applyAction(s, 'split');             // 2 hands
  s = applyPlayerCard(s, c('8')[0]);
  s = applyAction(s, 'split');             // 3 hands
  s = applyPlayerCard(s, c('8')[0]);
  s = applyAction(s, 'split');             // 4 hands
  s = applyPlayerCard(s, c('8')[0]);
  assert.equal(s.hands.length, 4);
  assert.deepEqual(ranks(s.hands[0].cards), ['8', '8']);
  assert.equal(legalActions(s).includes('split'), false);
});

test('bankroll short blocks double and split', () => {
  const s = startRound(createGame(LAB_RULES, 15), 10, c('8', '6', '8', '10'));
  assert.deepEqual(legalActions(s), ['hit', 'stand']);
  const exact = startRound(createGame(LAB_RULES, 20), 10, c('8', '6', '8', '10'));
  assert.deepEqual(legalActions(exact), ['hit', 'stand', 'double', 'split']);
});

test('surrender appears only when the rule is on, on the original two cards', () => {
  const on = makeRules({ surrender: true });
  let s = startRound(createGame(on), 2, c('10', '10', '6', '7'));
  assert.deepEqual(legalActions(s), ['hit', 'stand', 'double', 'surrender']);
  s = applyAction(s, 'surrender');
  assert.equal(s.phase, 'ROUND_OVER');
  assert.equal(s.roundNet, -1);
  assert.equal(s.dealer.cards.length, 2, 'dealer draws nothing');
});

test('illegal actions and wrong card counts throw readable errors', () => {
  const s = startRound(createGame(), 1, c('9', '6', '7', '10'));
  assert.throws(() => applyAction(s, 'split'), /Illegal action "split" \(legal: hit, stand, double\)/);
  assert.throws(() => applyAction(s, 'hit', []), /hit needs 1 card, got 0/);
  assert.throws(() => applyAction(s, 'stand', c('2')), /stand needs 0 cards, got 1/);
  assert.equal(CARDS_NEEDED.split, 0);
});

test('hitting to exactly 21 stands automatically', () => {
  let s = startRound(createGame(), 1, c('10', '7', '5', '10'));
  s = applyAction(s, 'hit', c('6'));
  assert.equal(s.phase, 'DEALER_TURN');
  assert.equal(s.hands[0].done, true);
});

// ---- Splits -----------------------------------------------------------------------------

test('split: second hand gets its card only when play reaches it', () => {
  let s = startRound(createGame(), 1, c('8', '6', '8', '10'));
  s = applyAction(s, 'split');
  assert.equal(playerNeedsCard(s), true);
  assert.deepEqual(legalActions(s), [], 'no actions until the split hand has two cards');
  s = applyPlayerCard(s, c('3')[0]);
  assert.deepEqual(ranks(s.hands[1].cards), ['8'], 'hand 2 still waiting');
  s = applyAction(s, 'stand');
  assert.equal(s.activeHand, 1);
  assert.equal(playerNeedsCard(s), true);
});

test('split aces: one card each, A on A = soft 12 and finished, no re-split', () => {
  let s = startRound(createGame(), 1, c('A', '7', 'A', '10'));
  s = applyAction(s, 'split');
  s = applyPlayerCard(s, c('A')[0]);
  assert.equal(s.hands[0].done, true);
  assert.equal(s.activeHand, 1);
  s = applyPlayerCard(s, c('9')[0]);
  assert.equal(s.phase, 'DEALER_TURN', 'both ace hands finished, no actions offered');
  assert.deepEqual(ranks(s.hands[0].cards), ['A', 'A']);
});

test('a split hand reaching 21 on its second card is finished', () => {
  let s = startRound(createGame(), 1, c('K', '6', 'K', '10'));
  s = applyAction(s, 'split');
  s = applyPlayerCard(s, c('A')[0]);
  assert.equal(s.hands[0].done, true);
  assert.equal(s.activeHand, 1);
});

test('one bust split hand does not stop the dealer playing for the other', () => {
  let s = startRound(createGame(), 1, c('8', '6', '8', '10'));
  s = applyAction(s, 'split');
  s = applyPlayerCard(s, c('10')[0]);
  s = applyAction(s, 'hit', c('9'));        // 27 bust
  s = applyPlayerCard(s, c('10')[0]);
  s = applyAction(s, 'stand');              // 18
  assert.equal(s.phase, 'DEALER_TURN');
  assert.equal(dealerNeedsCard(s), true);
  s = applyDealerCard(s, c('5')[0]);        // dealer 21
  s = settleRound(s);
  assert.deepEqual(s.hands.map((h) => h.result), ['lose', 'lose']);
  assert.equal(s.roundNet, -2);
});

// ---- Counting ---------------------------------------------------------------------------

test('hole card is counted only when revealed', () => {
  let s = startRound(createGame(), 1, c('10', '9', '9', '5'));
  assert.equal(s.runningCount, -1);
  s = applyAction(s, 'stand');
  assert.equal(s.dealer.holeRevealed, true);
  assert.equal(s.runningCount, 0, 'the 5 joins the count when turned over');
});

test('RC invariant: after a round, RC = sum of tags of every card dealt', () => {
  const deal = cards('8S', '6D', '8H', '10C', '3S', '10D', '2C', '9S', '7H');
  const shoe = stackedShoe(deal);
  const s = playRound(createGame(), shoe, scripted(['split', 'double', 'double']), 1);
  assert.equal(s.runningCount, addToCount(0, deal));
  assert.equal(resetCount(s).runningCount, 0);
});

test('transitions never modify the input state', () => {
  const game = deepFreeze(createGame());
  const dealt = deepFreeze(startRound(game, 1, c('8', '6', '8', '10')));
  const split = deepFreeze(applyAction(dealt, 'split'));
  const card1 = deepFreeze(applyPlayerCard(split, c('3')[0]));
  const doubled = deepFreeze(applyAction(card1, 'double', c('10')));
  const card2 = deepFreeze(applyPlayerCard(doubled, c('9')[0]));
  const stood = deepFreeze(applyAction(card2, 'stand'));
  const drew = deepFreeze(applyDealerCard(stood, c('7')[0]));
  settleRound(drew);
  // deepFreeze makes any in-place change throw, so reaching here means nothing was mutated.
  assert.equal(game.phase, 'BETTING');
  assert.equal(dealt.hands.length, 1);
});
