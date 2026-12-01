import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  chartRank, dealerShouldHit, describeTotal, handTotal, isBlackjack, isBust, isPair, rankValue,
} from '../site/js/engine/hand.js';
import { LAB_RULES, makeRules } from '../site/js/engine/rules.js';
import { c } from './helpers.js';

test('rankValue: aces 11, faces 10, numbers face value', () => {
  assert.equal(rankValue('A'), 11);
  for (const r of ['10', 'J', 'Q', 'K']) assert.equal(rankValue(r), 10);
  for (let n = 2; n <= 9; n += 1) assert.equal(rankValue(String(n)), n);
  assert.throws(() => rankValue('X'), /Unknown card rank/);
});

test('chartRank maps J, Q, K to 10', () => {
  assert.deepEqual(['J', 'Q', 'K', '10', 'A', '7'].map(chartRank), ['10', '10', '10', '10', 'A', '7']);
});

test('hand totals and soft/hard (architecture §9 cases)', () => {
  assert.deepEqual(handTotal(c('A', '9')), { total: 20, soft: true });
  assert.deepEqual(handTotal(c('A', '9', 'A')), { total: 21, soft: true });
  assert.deepEqual(handTotal(c('A', 'A', '9')), { total: 21, soft: true });
  assert.deepEqual(handTotal(c('A', '6', '10')), { total: 17, soft: false });
  assert.deepEqual(handTotal(c('K', 'Q', '2')), { total: 22, soft: false });
  assert.deepEqual(handTotal(c('A', 'A', 'A', 'A')), { total: 14, soft: true });
  assert.deepEqual(handTotal(c('A', '6')), { total: 17, soft: true });
  assert.deepEqual(handTotal(c('10', '7')), { total: 17, soft: false });
});

test('isBust', () => {
  assert.equal(isBust(c('K', 'Q', '2')), true);
  assert.equal(isBust(c('K', 'Q', 'A')), false);
});

test('blackjack vs split 21 vs three-card 21', () => {
  assert.equal(isBlackjack(c('A', 'K')), true);
  assert.equal(isBlackjack(c('10', 'A')), true);
  assert.equal(isBlackjack(c('A', 'K'), true), false, 'A,K after a split is 21, not blackjack');
  assert.equal(isBlackjack(c('7', '7', '7')), false);
  assert.equal(isBlackjack(c('A', '5', '5')), false);
});

test('pairs are equal VALUE: K,Q is a pair', () => {
  assert.equal(isPair(c('K', 'Q')), true);
  assert.equal(isPair(c('10', 'J')), true);
  assert.equal(isPair(c('8', '8')), true);
  assert.equal(isPair(c('A', 'A')), true);
  assert.equal(isPair(c('9', '8')), false);
  assert.equal(isPair(c('8', '8', '8')), false);
});

test('dealer rule: stands on soft 17 under S17, hits it under H17', () => {
  const h17 = makeRules({ dealerHitsSoft17: true });
  assert.equal(dealerShouldHit(c('A', '6'), LAB_RULES), false);
  assert.equal(dealerShouldHit(c('A', '6'), h17), true);
  assert.equal(dealerShouldHit(c('10', '7'), h17), false, 'hard 17 always stands');
  assert.equal(dealerShouldHit(c('10', '6'), LAB_RULES), true);
  assert.equal(dealerShouldHit(c('A', '7'), h17), false, 'soft 18 stands');
  assert.equal(dealerShouldHit(c('A', '5', 'A'), LAB_RULES), false, 'A,5,A = soft 17 stands under S17');
});

test('describeTotal', () => {
  assert.equal(describeTotal(c('A', 'K')), 'blackjack');
  assert.equal(describeTotal(c('A', 'K'), true), 'soft 21');
  assert.equal(describeTotal(c('A', '6')), 'soft 17');
  assert.equal(describeTotal(c('10', '5')), 'hard 15');
  assert.equal(describeTotal(c('10', '5', '8')), 'bust (23)');
});
