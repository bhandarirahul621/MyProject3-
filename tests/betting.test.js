import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BETTING_SYSTEMS, TABLE_LIMITS, hiLoBet } from '../site/js/engine/betting.js';

/** Play a list of round results ('W', 'L', 'P') through Martingale; return the bets placed. */
function martingaleBets(results) {
  const system = BETTING_SYSTEMS.martingale;
  let bState = system.initialState;
  const bets = [];
  let tableMaxHits = 0;
  for (const outcome of results) {
    const bet = system.nextBet(bState, { tcFloor: 0 });
    bets.push(bet);
    const net = outcome === 'W' ? bet : outcome === 'L' ? -bet : 0;
    bState = system.afterRound(bState, net, bet);
    if (bState.hitTableMax) tableMaxHits += 1;
  }
  bets.push(system.nextBet(bState, { tcFloor: 0 }));
  return { bets, tableMaxHits };
}

test('table limits', () => {
  assert.deepEqual({ ...TABLE_LIMITS }, { minBet: 1, maxBet: 500 });
});

test('flat always bets 1', () => {
  const flat = BETTING_SYSTEMS.flat;
  assert.equal(flat.nextBet(flat.initialState, { tcFloor: 7 }), 1);
  assert.equal(flat.afterRound(flat.initialState, -2, 1), flat.initialState);
});

test('Hi-Lo ramp boundaries (Vic E6)', () => {
  for (const tc of [-3, 0, 1]) assert.equal(hiLoBet(tc), 1);
  assert.equal(hiLoBet(2), 2);
  assert.equal(hiLoBet(3), 4);
  assert.equal(hiLoBet(4), 6);
  assert.equal(hiLoBet(5), 8);
  assert.equal(hiLoBet(9), 8);
  const ramp = BETTING_SYSTEMS['hilo-ramp'];
  assert.equal(ramp.nextBet(ramp.initialState, { tcFloor: 3 }), 4);
});

test('Martingale: L, L, L, W → 1, 2, 4, 8 then 1 (Vic E7)', () => {
  assert.deepEqual(martingaleBets(['L', 'L', 'L', 'W']).bets, [1, 2, 4, 8, 1]);
});

test('Martingale: a push keeps the bet: L, P, L → 1, 2, 2 then 4', () => {
  assert.deepEqual(martingaleBets(['L', 'P', 'L']).bets, [1, 2, 2, 4]);
});

test('Martingale: nine losses → 1..256, then reset to 1 with one table-max hit', () => {
  const { bets, tableMaxHits } = martingaleBets(Array(9).fill('L'));
  assert.deepEqual(bets, [1, 2, 4, 8, 16, 32, 64, 128, 256, 1]);
  assert.equal(tableMaxHits, 1);
});

test('Martingale: a doubled loss still just doubles the previous INITIAL bet', () => {
  const m = BETTING_SYSTEMS.martingale;
  const next = m.afterRound(m.initialState, -2, 1); // doubled and lost: −2 on a 1-unit bet
  assert.equal(m.nextBet(next, { tcFloor: 0 }), 2);
});

test('afterRound does not mutate its input', () => {
  const m = BETTING_SYSTEMS.martingale;
  const before = { units: 4, hitTableMax: false };
  m.afterRound(before, -1, 4);
  assert.deepEqual(before, { units: 4, hitTableMax: false });
});
