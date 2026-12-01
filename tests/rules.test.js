import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LAB_RULES, cutCardRemaining, makeRules, needsReshuffle, shoeSize } from '../site/js/engine/rules.js';

test('LAB_RULES matches Vic\'s house-rules.md §2 exactly', () => {
  assert.deepEqual({ ...LAB_RULES }, {
    decks: 6, dealerHitsSoft17: false, blackjackPays: 1.5, doubleAnyTwo: true, das: true,
    maxHands: 4, resplitAces: false, hitSplitAces: false, surrender: false, penetration: 0.75,
  });
  assert.equal(Object.isFrozen(LAB_RULES), true);
});

test('shoe size and cut card', () => {
  assert.equal(shoeSize(LAB_RULES), 312);
  assert.equal(cutCardRemaining(LAB_RULES), 78);
  assert.equal(needsReshuffle(77, LAB_RULES), true);
  assert.equal(needsReshuffle(78, LAB_RULES), false);
  // Math.round protects against 312 * (1 - 0.8) = 62.39999...
  assert.equal(cutCardRemaining(makeRules({ penetration: 0.8 })), 62);
});

test('makeRules overrides and freezes', () => {
  const h17 = makeRules({ dealerHitsSoft17: true });
  assert.equal(h17.dealerHitsSoft17, true);
  assert.equal(h17.decks, 6);
  assert.equal(Object.isFrozen(h17), true);
});

test('makeRules rejects invalid values', () => {
  assert.throws(() => makeRules({ colour: 'red' }), /Unknown rule/);
  assert.throws(() => makeRules({ decks: 0 }), /decks/);
  assert.throws(() => makeRules({ decks: 2.5 }), /decks/);
  assert.throws(() => makeRules({ decks: 9 }), /decks/);
  assert.throws(() => makeRules({ maxHands: 5 }), /maxHands/);
  assert.throws(() => makeRules({ penetration: 0.95 }), /penetration/);
  assert.throws(() => makeRules({ penetration: 0.4 }), /penetration/);
  assert.throws(() => makeRules({ blackjackPays: 0 }), /blackjackPays/);
  assert.throws(() => makeRules({ das: 'yes' }), /das/);
  assert.throws(() => makeRules({ resplitAces: true }), /not supported/);
  assert.throws(() => makeRules({ hitSplitAces: true }), /not supported/);
});
