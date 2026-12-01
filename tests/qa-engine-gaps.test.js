/**
 * qa-engine-gaps.test.js (Rita, QA): cases missing from the first-draft suite.
 * Covers counting at the peek, dealer multi-card draws, the 4-hand cap inside a real round,
 * bankroll-limited legality after a split, the simulator's count/true-count bookkeeping
 * (Vic E3, E9) audited against Rita's own tally, and Martingale ruin (Vic E8).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyAction, applyDealerCard, applyPlayerCard, createGame, dealerNeedsCard, legalActions,
  playerNeedsCard, settleRound, startRound,
} from '../site/js/engine/round.js';
import { LAB_RULES, makeRules, needsReshuffle } from '../site/js/engine/rules.js';
import { basicStrategy } from '../site/js/engine/strategy.js';
import { createSimulation, playRound } from '../site/js/sim/simulator.js';
import { createLocalShoe } from '../site/js/cards/local-card-source.js';
import { c } from './helpers.js';

// Rita's own Hi-Lo tag, so the audit below does not reuse count.js.
const tag = (r) => (['2', '3', '4', '5', '6'].includes(r) ? 1 : ['7', '8', '9'].includes(r) ? 0 : -1);

function stacked(list) {
  let i = 0;
  return { draw(n) { if (i + n > list.length) throw new Error('stack empty'); const d = list.slice(i, i + n); i += n; return d; }, remaining: () => 312 - i, used: () => i };
}

// ---- Counting at the peek and on naturals --------------------------------------------------

test('QA count: dealer blackjack at the peek reveals AND counts the hole card', () => {
  const s = startRound(createGame(), 1, c('9', 'A', '9', 'K')); // P 9,9 vs A + K
  assert.equal(s.phase, 'ROUND_OVER');
  assert.equal(s.dealer.holeRevealed, true);
  assert.equal(s.runningCount, 0 + -1 + 0 + -1, 'all four cards counted');
  assert.equal(s.roundNet, -1);
});

test('QA count: player natural reveals and counts the hole card; dealer draws nothing', () => {
  const s = startRound(createGame(), 2, c('A', '5', 'K', '6')); // P A,K vs 5 + 6
  assert.equal(s.phase, 'ROUND_OVER');
  assert.equal(s.runningCount, -1 + 1 - 1 + 1);
  assert.equal(s.dealer.cards.length, 2);
  assert.equal(s.roundNet, 3, '2-unit natural pays 3');
});

test('QA count: hole card stays uncounted during the whole player turn, including after a split', () => {
  let s = startRound(createGame(), 1, c('8', '10', '8', '2')); // hole is a 2 (+1)
  s = applyAction(s, 'split');
  s = applyPlayerCard(s, c('3')[0]);
  assert.equal(s.runningCount, 0 + -1 + 0 + 1, '8,10,8,3 counted; hole 2 not yet');
  s = applyAction(s, 'stand');
  s = applyPlayerCard(s, c('9')[0]);
  s = applyAction(s, 'stand');
  assert.equal(s.dealer.holeRevealed, true);
  assert.equal(s.runningCount, 0 + 1, 'hole counted once revealed');
});

// ---- Dealer drawing -----------------------------------------------------------------------

test('QA dealer: soft hand that turns hard keeps drawing (A,5 +K = hard 16 → hit → 21)', () => {
  let s = startRound(createGame(), 1, c('10', '5', '9', 'A')); // dealer 5 up, A hole = soft 16
  s = applyAction(s, 'stand');
  assert.equal(dealerNeedsCard(s), true, 'soft 16 hits');
  s = applyDealerCard(s, c('K')[0]);
  assert.equal(dealerNeedsCard(s), true, 'hard 16 hits');
  s = applyDealerCard(s, c('5')[0]);
  assert.equal(dealerNeedsCard(s), false, 'hard 21 stands');
  s = settleRound(s);
  assert.equal(s.roundNet, -1);
});

test('QA dealer: multi-card soft 17 (A,2,4) stands under S17 and hits under H17', () => {
  for (const [rules, hits] of [[LAB_RULES, false], [makeRules({ dealerHitsSoft17: true }), true]]) {
    let s = startRound(createGame(rules), 1, c('10', '2', '8', 'A'));
    s = applyAction(s, 'stand');
    s = applyDealerCard(s, c('4')[0]);
    assert.equal(dealerNeedsCard(s), hits);
  }
});

test('QA dealer: cannot draw after it should stand; settle refuses while the dealer must draw', () => {
  let s = startRound(createGame(), 1, c('10', '10', '8', '7'));
  s = applyAction(s, 'stand');
  assert.throws(() => applyDealerCard(s, c('2')[0]), /does not draw/);
  let t = startRound(createGame(), 1, c('10', '10', '8', '5'));
  t = applyAction(t, 'stand');
  assert.throws(() => settleRound(t), /must finish drawing/);
});

test('QA legal: no actions outside PLAYER_TURN; actions after the round throw', () => {
  assert.deepEqual(legalActions(createGame()), []);
  const over = startRound(createGame(), 1, c('A', '9', 'K', '7'));
  assert.deepEqual(legalActions(over), []);
  assert.throws(() => applyAction(over, 'hit', c('2')), /Illegal action/);
  let dealerTurn = startRound(createGame(), 1, c('10', '10', '8', '5'));
  dealerTurn = applyAction(dealerTurn, 'stand');
  assert.deepEqual(legalActions(dealerTurn), []);
});

// ---- Splits ----------------------------------------------------------------------------------

test('QA split: K,Q split, then A on a split K = 21 (not blackjack), auto-finished, pays 1:1', () => {
  const shoe = stacked(c('K', '7', 'Q', '10', 'A', '9', '2'));
  const script = ['split', 'stand'];
  const s = playRound(createGame(), shoe, () => script.shift(), 1);
  assert.equal(s.hands[0].result, 'win');
  assert.equal(s.hands[0].net, 1, '21 after split pays 1:1');
  assert.equal(s.hands[1].result, 'win', 'Q,9 = 19 beats 17');
  assert.equal(s.roundNet, 2);
});

test('QA split: at 4 hands, basic strategy plays 8,8 as hard 16 (hit vs 10) inside a real round', () => {
  // P 8, D 10, P 8, hole 7; then 8, 8, 8 (re-splits), then cards for hands.
  const deal = c('8', '10', '8', '7', '8', '8', '8', '8', '5', '3', '10', '2', '9', '10');
  const shoe = stacked(deal);
  const seen = [];
  const decide = (cards, up, rules, legal) => {
    const a = basicStrategy(cards, up, rules, legal);
    seen.push({ cards: cards.map((x) => x.rank).join(','), legal: legal.join('/'), a });
    return a;
  };
  const s = playRound(createGame(LAB_RULES, Infinity), shoe, decide, 1);
  assert.equal(s.hands.length, 4);
  const capped = seen.find((x) => x.cards === '8,8' && !x.legal.includes('split'));
  assert.ok(capped, `expected an 8,8 decision without split; saw ${JSON.stringify(seen)}`);
  assert.equal(capped.a, 'hit', '8,8 at the 4-hand cap → hard 16 vs 10 → hit');
});

test('QA bankroll: after a split uses the spare money, the split hand may not double (US-3)', () => {
  let s = startRound(createGame(LAB_RULES, 25), 10, c('8', '6', '8', '10'));
  assert.ok(legalActions(s).includes('split'));
  s = applyAction(s, 'split');
  s = applyPlayerCard(s, c('3')[0]); // 8,3 = 11, chart says double; only 5 free
  assert.deepEqual(legalActions(s), ['hit', 'stand']);
  assert.equal(basicStrategy(s.hands[0].cards, '6', LAB_RULES, legalActions(s)), 'hit', 'D → H fallback');
});

test('QA split aces: A,A split, an ace on an ace makes soft 12 and NO re-split / hit is offered', () => {
  let s = startRound(createGame(), 1, c('A', '6', 'A', '10'));
  s = applyAction(s, 'split');
  s = applyPlayerCard(s, c('A')[0]);
  assert.equal(s.hands[0].done, true);
  assert.equal(playerNeedsCard(s), true, 'second ace waits for its card');
  assert.deepEqual(legalActions(s), []);
});

// ---- Simulator bookkeeping audit (Vic E3, E9) against Rita's own tally ---------------------------

test('QA sim audit: RC, true count and reshuffle timing match an independent tally (hilo-ramp, 30,000 rounds)', () => {
  const seed = 2468;
  const sim = createSimulation({ play: 'basic', betting: 'hilo-ramp', seed, startingBankroll: Infinity });
  // Rita's mirror: same seeded shoe, same play loop, her own count.
  const shoe = createLocalShoe({ deckCount: 6, seed });
  shoe.shuffle();
  let rc = 0;
  const tallyShoe = { draw(n) { const d = shoe.draw(n); for (const x of d) rc += tag(x.rank); return d; }, remaining: () => shoe.remaining() };
  let state = createGame(LAB_RULES, Infinity);
  let reshuffles = 0;
  for (let i = 0; i < 30_000; i += 1) {
    if (shoe.remaining() < 78) { shoe.shuffle(); rc = 0; reshuffles += 1; state = { ...state, runningCount: 0 }; }
    const myTcFloor = Math.floor((rc * 52) / shoe.remaining());
    const myBet = myTcFloor >= 5 ? 8 : myTcFloor === 4 ? 6 : myTcFloor === 3 ? 4 : myTcFloor === 2 ? 2 : 1;
    const before = shoe.remaining();
    assert.ok(before >= 78, 'a round never starts past the cut card');
    state = playRound(state, tallyShoe, (cs, up, rules, legal) => basicStrategy(cs, up, rules, legal), myBet);
    assert.equal(state.runningCount, rc, `E3: RC after round ${i}`);
    const net = sim.step();
    const last = sim.lastRound();
    assert.equal(last.tcFloor, myTcFloor, `TC floor at round ${i}`);
    assert.equal(last.bet, myBet, `ramp bet at round ${i}`);
    assert.equal(net, state.roundNet, `net at round ${i}`);
  }
  assert.ok(reshuffles > 100, `reshuffles ${reshuffles}`);
});

test('QA cut card (E9): 77 left → reshuffle, 78 left → no reshuffle', () => {
  assert.equal(needsReshuffle(77, LAB_RULES), true);
  assert.equal(needsReshuffle(78, LAB_RULES), false);
});

// ---- Martingale ruin (Vic E8) -------------------------------------------------------------------

test('QA Martingale E8: bankroll 10, three straight 1-unit-style losses (−1, −2, −4) → bankroll 3, next bet 8 → ruined', () => {
  // Find a seed whose first three Martingale rounds are plain losses (net = −bet) and fourth needs 8.
  let found = null;
  for (let seed = 1; seed < 5000 && !found; seed += 1) {
    const sim = createSimulation({ play: 'basic', betting: 'martingale', seed, startingBankroll: 10, sessionRounds: 1000 });
    const nets = [sim.step(), sim.step(), sim.step()];
    if (nets[0] === -1 && nets[1] === -2 && nets[2] === -4) found = { seed, sim };
  }
  assert.ok(found, 'a seed with L(−1), L(−2), L(−4) exists');
  const { sim } = found;
  assert.equal(sim.summary().ruinedSessions, 0);
  sim.step(); // bankroll 3 < next bet 8 → ruined; a fresh session starts with bet 1
  const s = sim.summary();
  assert.equal(s.ruinedSessions, 1, `seed ${found.seed}`);
  assert.equal(sim.lastRound().bet, 1, 'new session restarts at the base bet');
  assert.equal(s.sessions, 2);
});
