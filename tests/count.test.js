import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addToCount, flooredTrueCount, hiLoTag, trueCount } from '../site/js/engine/count.js';
import { hiLoBet } from '../site/js/engine/betting.js';
import { buildShoe } from '../site/js/cards/card-source.js';
import { c } from './helpers.js';

test('Hi-Lo tags', () => {
  for (const r of ['2', '3', '4', '5', '6']) assert.equal(hiLoTag(r), 1);
  for (const r of ['7', '8', '9']) assert.equal(hiLoTag(r), 0);
  for (const r of ['10', 'J', 'Q', 'K', 'A']) assert.equal(hiLoTag(r), -1);
});

test('a full 6-deck shoe sums to 0 (balanced count, Vic E4)', () => {
  const shoe = buildShoe(6);
  assert.equal(shoe.length, 312);
  assert.equal(addToCount(0, shoe), 0);
});

test('running count of visible 2, 3, K, 7, 5 is +2 (US-7)', () => {
  assert.equal(addToCount(0, c('2', '3', 'K', '7', '5')), 2);
});

test('true count = RC × 52 / remaining', () => {
  assert.equal(trueCount(6, 156), 2);
  assert.equal(trueCount(6, 104), 3);
  assert.equal(trueCount(5, 0), 0);
});

test('floored true count rounds toward minus infinity (Vic E5)', () => {
  assert.equal(flooredTrueCount(-1, 260), -1, '−0.2 floors to −1');
  assert.equal(flooredTrueCount(5, 156), 1, '1.667 floors to 1');
  assert.equal(flooredTrueCount(6, 104), 3, 'exactly 3, no float error');
  assert.equal(flooredTrueCount(12, 78), 8);
  assert.equal(Math.floor(-0.3), -1);
  // And the bets those produce (E5)
  assert.equal(hiLoBet(flooredTrueCount(5, 156)), 1);
  assert.equal(hiLoBet(flooredTrueCount(6, 104)), 4);
  assert.equal(hiLoBet(flooredTrueCount(-1, 260)), 1);
  assert.equal(hiLoBet(flooredTrueCount(12, 78)), 8);
});
