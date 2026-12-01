import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compareStrategies, createSimulation, playRound } from '../site/js/sim/simulator.js';
import { createLocalShoe } from '../site/js/cards/local-card-source.js';
import { createGame, resetCount } from '../site/js/engine/round.js';
import { LAB_RULES, needsReshuffle } from '../site/js/engine/rules.js';
import { basicStrategy } from '../site/js/engine/strategy.js';
import { isBlackjack } from '../site/js/engine/hand.js';

test('same seed twice → identical results (Vic E1)', () => {
  const run = () => compareStrategies({ hands: 20_000, seed: 12345 });
  assert.deepEqual(run(), run());
});

test('wins + losses + pushes = hands; basic sanity of the summary', () => {
  const { a, b } = compareStrategies({ hands: 20_000, seed: 3 });
  for (const r of [a, b]) {
    assert.equal(r.wins + r.losses + r.pushes, r.hands);
    assert.equal(r.hands, 20_000);
    assert.ok(r.totalWagered >= r.totalInitialBet);
    assert.ok(r.sdPerHand > 0.9 && r.sdPerHand < 3);
  }
  assert.equal(a.avgInitialBet, 1);
  assert.equal(a.evPerHand, a.evPerInitialBet, 'flat betting: per hand = per unit');
});

test('different seeds → different results', () => {
  const one = createSimulation({ seed: 1 });
  const two = createSimulation({ seed: 2 });
  for (let i = 0; i < 2000; i += 1) { one.step(); two.step(); }
  assert.notEqual(one.summary().net, two.summary().net);
});

test('flat, Hi-Lo ramp and Martingale see identical cards: net/bet equal every round (Vic E2)', () => {
  const common = { seed: 777, startingBankroll: Infinity };
  const flat = createSimulation({ ...common, betting: 'flat' });
  const ramp = createSimulation({ ...common, betting: 'hilo-ramp' });
  const mart = createSimulation({ ...common, betting: 'martingale' });
  let rampBetsAbove1 = 0;
  for (let i = 0; i < 20_000; i += 1) {
    const f = flat.step();
    const r = ramp.step();
    const m = mart.step();
    const rBet = ramp.lastRound().bet;
    const mBet = mart.lastRound().bet;
    if (rBet > 1) rampBetsAbove1 += 1;
    assert.equal(r / rBet, f, `round ${i}: ramp`);
    assert.equal(m / mBet, f, `round ${i}: martingale`);
  }
  assert.ok(rampBetsAbove1 > 0, 'the ramp did raise its bet sometimes');
  assert.equal(flat.summary().blackjacks, ramp.summary().blackjacks);
});

test('Martingale runs, counts table-max hits and ruined sessions', () => {
  const sim = createSimulation({ betting: 'martingale', seed: 11 });
  for (let i = 0; i < 50_000; i += 1) sim.step();
  const r = sim.summary();
  assert.equal(r.hands, 50_000);
  assert.ok(r.tableMaxHits > 0, 'nine-loss streaks happen in 50,000 rounds');
  assert.ok(r.ruinedSessions > 0);
  assert.ok(r.sessions >= 50);
  assert.ok(r.avgInitialBet > 1);
});

test('test mode (Infinity bankroll) never ruins; flat sessions are 1,000 rounds', () => {
  const sim = createSimulation({ betting: 'martingale', seed: 11, startingBankroll: Infinity });
  for (let i = 0; i < 5_000; i += 1) sim.step();
  assert.equal(sim.summary().ruinedSessions, 0);
  const flat = createSimulation({ seed: 4 });
  for (let i = 0; i < 2_500; i += 1) flat.step();
  assert.equal(flat.summary().sessions, 3, 'two full sessions plus a partial one');
});

test('Martingale ruin (Vic E8 idea): a tiny bankroll ends sessions as ruined', () => {
  const sim = createSimulation({ betting: 'martingale', seed: 5, startingBankroll: 10 });
  for (let i = 0; i < 5_000; i += 1) sim.step();
  const r = sim.summary();
  assert.ok(r.ruinedSessions > 0);
  assert.ok(r.worstSessionNet >= -10, 'a session can never lose more than its bankroll');
});

test('unknown strategy or betting names throw', () => {
  assert.throws(() => createSimulation({ play: 'psychic' }), /Unknown play strategy "psychic"/);
  assert.throws(() => createSimulation({ betting: 'lucky' }), /Unknown betting system "lucky"/);
});

test('compareStrategies reports progress and a verdict', () => {
  const progress = [];
  const result = compareStrategies({
    hands: 10_000, seed: 8, progressEvery: 2_500, onProgress: (p) => progress.push(p.done),
  });
  assert.deepEqual(progress, [2_500, 5_000, 7_500, 10_000]);
  assert.equal(typeof result.diff.verdict, 'string');
  assert.ok(result.diff.margin95 > 0);
  assert.ok(result.diff.margin95PerInitialBet > 0);
});

test('blackjacks count every player natural, including natural-vs-natural pushes (Vic #13)', () => {
  const seed = 21;
  const rounds = 20_000;
  const sim = createSimulation({ seed, startingBankroll: Infinity });
  for (let i = 0; i < rounds; i += 1) sim.step();
  const r = sim.summary();

  // Recount by hand with the same seed: same shoe, same basic strategy, flat 1-unit bets.
  const shoe = createLocalShoe({ seed });
  shoe.shuffle();
  let state = createGame(LAB_RULES, Infinity);
  let wins = 0;
  let pushes = 0;
  for (let i = 0; i < rounds; i += 1) {
    if (needsReshuffle(shoe.remaining(), LAB_RULES)) { shoe.shuffle(); state = resetCount(state); }
    state = playRound(state, shoe, basicStrategy, 1);
    if (state.hands[0].result === 'blackjack') wins += 1;
    const first = state.hands[0];
    if (isBlackjack(first.cards, first.fromSplit) && first.result === 'push') pushes += 1;
  }
  assert.ok(pushes > 0, 'some naturals were pushes against a dealer natural');
  assert.equal(r.blackjacks, wins + pushes);
  assert.equal(r.bothBlackjacks, pushes);
});
