/**
 * hint-reasons.test.js: the "why" sentence behind every hint (QA report M3).
 *
 * Source of truth: Docs/blackjack/hint-reasons.md §1 (Vic's approved keys and wording).
 * Each case below is a representative hand from the "Situation" column of that table. We play it
 * through the real `strategyHint` (so the chart lookup and the split/double fallbacks are exercised)
 * and check that the hint ends with the sentence of the expected key.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { HINT_REASONS, reasonKey, strategyHint } from '../site/js/engine/strategy.js';
import { LAB_RULES } from '../site/js/engine/rules.js';
import { c } from './helpers.js';

const ALL = ['hit', 'stand', 'double', 'split'];
const NO_SPLIT = ['hit', 'stand', 'double'];
const HIT_STAND = ['hit', 'stand'];

// ---- Read Vic's table from the doc ------------------------------------------------------------

const docText = readFileSync(new URL('../Docs/blackjack/hint-reasons.md', import.meta.url), 'utf8');

/** Vic's §1 table as { key: sentence }. Columns: Key | Action | Situation | Approved sentence | vs first draft. */
function docReasons() {
  const start = docText.indexOf('## 1.');
  const end = docText.indexOf('\n## ', start + 1);
  const rows = docText.slice(start, end).split('\n')
    .filter((line) => /^\|\s*[PDSH]-/.test(line))
    .map((line) => line.split('|').map((part) => part.trim()));
  // After split('|') a row looks like ['', key, action, situation, sentence, note, ''].
  return Object.fromEntries(rows.map((parts) => [parts[1], parts[4]]));
}

// ---- Helpers -----------------------------------------------------------------------------------

/** The key whose sentence ends this hint text. Fails unless exactly one key matches. */
function keyOfHint(text) {
  const matches = Object.keys(HINT_REASONS).filter((key) => text.endsWith(` ${HINT_REASONS[key]}`));
  assert.equal(matches.length, 1, `expected one reason to match "${text}", got [${matches}]`);
  return matches[0];
}

// ---- Representative hands, one group per key (hint-reasons.md §1) -----------------------------
// [player ranks, dealer up card, legal actions, expected action, note]

const CASES = {
  'P-A': [
    [['A', 'A'], '6', ALL, 'split'],
    [['A', 'A'], 'A', ALL, 'split'],
  ],
  'P-8': [
    [['8', '8'], '10', ALL, 'split'],
    [['8', '8'], '3', ALL, 'split', 'the 8s key wins over P-WEAK'],
  ],
  'P-WEAK': [
    [['2', '2'], '4', ALL, 'split'],
    [['6', '6'], '2', ALL, 'split'],
    [['9', '9'], '6', ALL, 'split'],
  ],
  'P-OTHER': [
    [['2', '2'], '7', ALL, 'split'],
    [['3', '3'], '7', ALL, 'split'],
    [['7', '7'], '7', ALL, 'split'],
    [['9', '9'], '8', ALL, 'split'],
    [['9', '9'], '9', ALL, 'split'],
  ],
  'D-WEAK': [
    [['5', '4'], '3', ALL, 'double', 'hard 9 vs 3'],
    [['6', '5'], '6', ALL, 'double', 'hard 11 vs 6'],
    [['5', '5'], '5', ALL, 'double', 'pair of 5s'],
    [['A', '2'], '5', ALL, 'double', 'soft double'],
    [['A', '7'], '4', ALL, 'double', 'soft 18 Ds'],
  ],
  'D-STRONG': [
    [['6', '4'], '9', ALL, 'double', 'hard 10 vs 9'],
    [['7', '4'], 'K', ALL, 'double', 'hard 11 vs 10'],
    [['5', '5'], '8', ALL, 'double', 'pair of 5s vs 8'],
  ],
  'S-10S': [
    [['K', 'Q'], '5', ALL, 'stand'],
    [['10', '10'], 'A', ALL, 'stand'],
  ],
  'S-9S-7': [
    [['9', '9'], '7', ALL, 'stand'],
  ],
  'S-9S-STRONG': [
    [['9', '9'], '10', ALL, 'stand'],
    [['9', '9'], 'A', ALL, 'stand'],
  ],
  'S-SOFT': [
    [['A', '7'], '2', ALL, 'stand'],
    [['A', '7'], '8', ALL, 'stand'],
    [['A', '7'], '4', HIT_STAND, 'stand', 'Ds when doubling is not allowed'],
    [['A', '8'], '6', ALL, 'stand'],
    [['A', '9'], '10', ALL, 'stand'],
  ],
  'S-HARD17': [
    [['10', '7'], '10', ALL, 'stand'],
    [['10', '7'], 'A', ALL, 'stand'],
    [['K', '8'], '9', ALL, 'stand'],
    [['5', '4', '10'], '6', HIT_STAND, 'stand', 'three-card 19'],
  ],
  'S-STIFF': [
    [['10', '2'], '4', ALL, 'stand'],
    [['10', '6'], '6', ALL, 'stand'],
    [['7', '6'], '2', ALL, 'stand'],
  ],
  'H-LOW': [
    [['5', '3'], '6', ALL, 'hit', 'hard 8'],
    [['3', '2'], '10', ALL, 'hit', 'hard 5'],
    [['5', '4'], '7', ALL, 'hit', 'hard 9 vs 7'],
    [['2', '2'], '8', ALL, 'hit', 'pair of 2s read as hard 4'],
    [['2', '3', '4'], '6', HIT_STAND, 'hit', 'hard 9, double not legal'],
  ],
  'H-SOFT18': [
    [['A', '7'], '9', ALL, 'hit'],
    [['A', '7'], '10', ALL, 'hit'],
    [['A', '7'], 'A', ALL, 'hit'],
  ],
  'H-SOFT': [
    [['A', '6'], '2', ALL, 'hit', 'soft 17 vs 2'],
    [['A', '2'], '10', ALL, 'hit', 'soft 13 vs 10'],
    [['A', '6'], '7', ALL, 'hit', 'soft 17 vs 7'],
    [['A', 'A'], '6', NO_SPLIT, 'hit', 'aces that cannot split: soft 12'],
  ],
  'H-12-WEAK': [
    [['10', '2'], '2', ALL, 'hit'],
    [['10', '2'], '3', ALL, 'hit'],
    [['6', '6'], '2', NO_SPLIT, 'hit', '6s that cannot split: hard 12 vs 2'],
  ],
  'H-STIFF': [
    [['10', '6'], '10', ALL, 'hit'],
    [['10', '2'], '7', ALL, 'hit'],
    [['7', '7'], '8', ALL, 'hit', 'pair of 7s read as hard 14'],
    [['6', '6'], '7', ALL, 'hit', 'pair of 6s read as hard 12'],
    [['8', '8'], '10', NO_SPLIT, 'hit', '8s that cannot split: hard 16'],
  ],
};

// ---- Tests -------------------------------------------------------------------------------------

test('there are exactly 17 reason keys, the same set as Vic\'s doc', () => {
  const doc = docReasons();
  assert.equal(Object.keys(HINT_REASONS).length, 17);
  assert.deepEqual(Object.keys(HINT_REASONS).sort(), Object.keys(doc).sort());
});

test('every HINT_REASONS sentence matches the doc word for word', () => {
  const doc = docReasons();
  for (const [key, sentence] of Object.entries(HINT_REASONS)) {
    assert.equal(sentence, doc[key], `wording differs for ${key}`);
  }
});

test('the cases below cover all 17 keys', () => {
  assert.deepEqual(Object.keys(CASES).sort(), Object.keys(HINT_REASONS).sort());
});

for (const [key, cases] of Object.entries(CASES)) {
  for (const [ranks, up, legal, action, note] of cases) {
    const label = `${ranks.join(',')} vs ${up}${legal === ALL ? '' : ` (legal: ${legal.join('/')})`}`;
    test(`${key}: ${label}${note ? `, ${note}` : ''}`, () => {
      const hint = strategyHint(c(...ranks), up, LAB_RULES, legal);
      assert.equal(hint.action, action, `action for ${label}`);
      assert.equal(keyOfHint(hint.text), key, hint.text);
    });
  }
}

// ---- The pair-routing regression from the first draft ------------------------------------------

test('regression: 4,4 vs 3 is hit as hard 8 and gets "You cannot bust", not a 12–16 sentence', () => {
  const hint = strategyHint(c('4', '4'), '3', LAB_RULES, ALL);
  assert.equal(hint.action, 'hit');
  assert.equal(keyOfHint(hint.text), 'H-LOW');
  assert.ok(hint.text.endsWith('You cannot bust with one more card, so take it.'), hint.text);
});

test('regression: reasonKey reads a hit pair cell by its hard total', () => {
  assert.equal(reasonKey('hit', { table: 'pair', row: '4' }, '3'), 'H-LOW'); // 4,4 = hard 8
  assert.equal(reasonKey('hit', { table: 'pair', row: '7' }, '10'), 'H-STIFF'); // 7,7 = hard 14
  assert.equal(reasonKey('hit', { table: 'pair', row: '6' }, '3'), 'H-12-WEAK'); // 6,6 = hard 12
});

test('reasonKey keeps the pair reading for 9s and 10s, and treats J/Q/K up cards as 10', () => {
  assert.equal(reasonKey('stand', { table: 'pair', row: '10' }, '6'), 'S-10S');
  assert.equal(reasonKey('stand', { table: 'pair', row: '9' }, '7'), 'S-9S-7');
  assert.equal(reasonKey('stand', { table: 'pair', row: '9' }, 'Q'), 'S-9S-STRONG');
  assert.equal(reasonKey('hit', { table: 'hard', row: 16 }, 'K'), 'H-STIFF');
});
