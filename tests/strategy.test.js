import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  HARD, PAIRS, PLAY_STRATEGIES, SOFT, UP, basicStrategy, codeToAction, lookupStrategy, mimicDealer,
  strategyHint,
} from '../site/js/engine/strategy.js';
import { LAB_RULES, makeRules } from '../site/js/engine/rules.js';
import { c } from './helpers.js';

const ALL = ['hit', 'stand', 'double', 'split'];
const NO_DOUBLE = ['hit', 'stand', 'split'];
const HIT_STAND = ['hit', 'stand'];

// ---- Parse Vic's Markdown tables (the source of truth: the Markdown wins over the code block) ----

const chartText = readFileSync(new URL('../Docs/blackjack/strategy-chart.md', import.meta.url), 'utf8');

/** Rows of the Markdown table under a "## N." heading, as { label, cells[10] }. */
function markdownRows(headingStart) {
  const start = chartText.indexOf(headingStart);
  assert.ok(start >= 0, `heading "${headingStart}" not found`);
  const end = chartText.indexOf('\n## ', start + 1);
  const section = chartText.slice(start, end);
  return section.split('\n')
    .filter((line) => /^\|\s*[0-9A]/.test(line))
    .map((line) => {
      const parts = line.split('|').map((p) => p.trim()).filter((p) => p !== '');
      return { label: parts[0], cells: parts.slice(-10) };
    });
}

const hardRows = markdownRows('## 2. Hard totals');
const softRows = markdownRows('## 3. Soft totals');
const pairRows = markdownRows('## 4. Pairs');

test('Vic\'s Markdown chart has 18 hard, 10 soft and 10 pair rows (380 cells)', () => {
  assert.equal(hardRows.length, 18);
  assert.equal(softRows.length, 10);
  assert.equal(pairRows.length, 10);
});

test('every hard cell matches the Markdown chart', () => {
  let checked = 0;
  for (const { label, cells } of hardRows) {
    const total = Number(label);
    // Two (or three) non-pair cards making this hard total; ignorePair handles 2,2 and 10,10.
    const hand = total <= 11 ? c('2', String(total - 2)) : total <= 20 ? c('10', String(total - 10)) : c('10', '9', '2');
    UP.forEach((up, i) => {
      assert.equal(HARD[total][i], cells[i], `HARD table ${total} vs ${up}`);
      assert.equal(lookupStrategy(hand, up, { ignorePair: true }).code, cells[i], `lookup hard ${total} vs ${up}`);
      checked += 1;
    });
  }
  assert.equal(checked, 180);
});

test('every soft cell matches the Markdown chart', () => {
  let checked = 0;
  for (const { label, cells } of softRows) {
    const total = Number(label);
    const second = total === 12 ? 'A' : total === 21 ? 'K' : String(total - 11);
    const hand = c('A', second);
    UP.forEach((up, i) => {
      assert.equal(SOFT[total][i], cells[i], `SOFT table ${total} vs ${up}`);
      // A,K would be blackjack in play, but as a lookup it is simply soft 21.
      assert.equal(lookupStrategy(hand, up, { ignorePair: true }).code, cells[i], `lookup soft ${total} vs ${up}`);
      checked += 1;
    });
  }
  assert.equal(checked, 100);
});

test('every pair cell matches the Markdown chart', () => {
  let checked = 0;
  for (const { label, cells } of pairRows) {
    const key = label.split(',')[0]; // '8,8' → '8', '10,10' → '10', 'A,A' → 'A'
    UP.forEach((up, i) => {
      assert.equal(PAIRS[key][i], cells[i], `PAIRS table ${label} vs ${up}`);
      assert.equal(lookupStrategy(c(key, key), up).code, cells[i], `lookup pair ${label} vs ${up}`);
      checked += 1;
    });
  }
  assert.equal(checked, 100);
});

test('10-value cards are all "10": K,Q is the 10,10 pair; dealer K is column 10', () => {
  assert.deepEqual(lookupStrategy(c('K', 'Q'), '5'), { table: 'pair', row: '10', code: 'S' });
  assert.equal(basicStrategy(c('10', '6'), 'K', LAB_RULES, ALL), 'hit');
  assert.equal(basicStrategy(c('K', 'Q'), '6', LAB_RULES, ALL), 'stand', 'never split tens');
});

test('codeToAction fallbacks: D → H, Ds → S', () => {
  assert.equal(codeToAction('D', ALL), 'double');
  assert.equal(codeToAction('D', HIT_STAND), 'hit');
  assert.equal(codeToAction('Ds', ALL), 'double');
  assert.equal(codeToAction('Ds', HIT_STAND), 'stand');
  assert.equal(codeToAction('H', ALL), 'hit');
  assert.equal(codeToAction('S', ALL), 'stand');
});

test('P not legal → play the total: 8,8 → hard 16, A,A → soft 12, 2,2 → hard 4', () => {
  assert.equal(basicStrategy(c('8', '8'), '10', LAB_RULES, ['hit', 'stand', 'double']), 'hit');
  assert.equal(basicStrategy(c('8', '8'), '6', LAB_RULES, ['hit', 'stand', 'double']), 'stand');
  assert.equal(basicStrategy(c('A', 'A'), '6', LAB_RULES, HIT_STAND), 'hit');
  assert.equal(basicStrategy(c('2', '2'), '5', LAB_RULES, HIT_STAND), 'hit');
  assert.equal(basicStrategy(c('8', '8'), '10', LAB_RULES, ALL), 'split');
  assert.equal(basicStrategy(c('A', 'A'), 'A', LAB_RULES, ALL), 'split');
});

test('multi-card hands use the total (strategy-chart.md §5)', () => {
  assert.equal(basicStrategy(c('A', '2', '4'), '5', LAB_RULES, HIT_STAND), 'hit', 'soft 17 vs 5: D → hit');
  assert.equal(basicStrategy(c('A', '3', '4'), '4', LAB_RULES, HIT_STAND), 'stand', 'soft 18 vs 4: Ds → stand');
  assert.equal(basicStrategy(c('A', '2', '3', '2'), '9', LAB_RULES, HIT_STAND), 'hit', 'soft 18 vs 9');
  assert.equal(basicStrategy(c('10', '2', '4'), '10', LAB_RULES, HIT_STAND), 'hit', 'hard 16 vs 10');
  assert.equal(basicStrategy(c('5', '4', '2'), '6', LAB_RULES, HIT_STAND), 'hit', 'hard 11, 3 cards: D → hit');
});

test('after a split, DAS doubles: 8,3 vs 6 → double', () => {
  assert.equal(basicStrategy(c('8', '3'), '6', LAB_RULES, ALL), 'double');
});

test('US-6 hint examples', () => {
  const cases = [
    [c('A', '7'), '9', 'hit'],
    [c('10', '6'), '10', 'hit'],
    [c('6', '5'), '6', 'double'],
    [c('8', '8'), '10', 'split'],
    [c('10', '2'), '4', 'stand'],
    [c('A', '7'), '3', 'double'],
  ];
  for (const [hand, up, expected] of cases) {
    const hint = strategyHint(hand, up, LAB_RULES, ALL);
    assert.equal(hint.action, expected, `${hand.map((x) => x.rank)} vs ${up}`);
    assert.match(hint.text, new RegExp(`vs ${up === 'K' ? '10' : up}: .*\\. \\S`), 'action plus a reason sentence');
  }
});

test('hint text names the hand and explains fallbacks', () => {
  assert.match(strategyHint(c('10', '6'), 'K', LAB_RULES, ALL).text, /^Hard 16 vs 10: Hit\. /);
  assert.match(strategyHint(c('A', '7'), '4', LAB_RULES, ALL).text, /^Soft 18 vs 4: Double\. /);
  assert.match(strategyHint(c('8', '8'), 'A', LAB_RULES, ALL).text, /^Pair of 8s vs A: Split\. /);
  const noDouble = strategyHint(c('5', '4', '2'), '6', LAB_RULES, HIT_STAND);
  assert.equal(noDouble.action, 'hit');
  assert.match(noDouble.text, /^Hard 11 vs 6: the chart says Double, but doubling isn't allowed now, so Hit\./);
  const soft18 = strategyHint(c('A', '3', '4'), '4', LAB_RULES, HIT_STAND);
  assert.equal(soft18.action, 'stand');
  assert.match(soft18.text, /doubling isn't allowed now, so Stand/);
  const noSplit = strategyHint(c('8', '8'), '10', LAB_RULES, HIT_STAND);
  assert.equal(noSplit.action, 'hit');
  assert.match(noSplit.text, /splitting isn't allowed now, so play it as hard 16: Hit/);
});

test('basic strategy always returns a legal action', () => {
  const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10'];
  for (const x of ranks) {
    for (const y of ranks) {
      for (const up of UP) {
        for (const legal of [ALL, NO_DOUBLE, HIT_STAND, ['hit', 'stand', 'double']]) {
          assert.ok(legal.includes(basicStrategy(c(x, y), up, LAB_RULES, legal)));
        }
      }
    }
  }
});

test('mimic the dealer: hit below 17, stand on 17+, soft 17 depends on H17', () => {
  assert.equal(mimicDealer(c('10', '6'), '2', LAB_RULES, ALL), 'hit');
  assert.equal(mimicDealer(c('10', '7'), 'A', LAB_RULES, ALL), 'stand');
  assert.equal(mimicDealer(c('A', '6'), '5', LAB_RULES, ALL), 'stand');
  assert.equal(mimicDealer(c('A', '6'), '5', makeRules({ dealerHitsSoft17: true }), ALL), 'hit');
  assert.equal(mimicDealer(c('5', '6'), '6', LAB_RULES, ALL), 'hit', 'never doubles');
  assert.equal(mimicDealer(c('8', '8'), '6', LAB_RULES, ALL), 'hit', 'never splits');
});

test('PLAY_STRATEGIES registry', () => {
  assert.deepEqual(Object.keys(PLAY_STRATEGIES), ['basic', 'mimic-dealer']);
  assert.equal(PLAY_STRATEGIES.basic.decide, basicStrategy);
  assert.equal(PLAY_STRATEGIES['mimic-dealer'].decide, mimicDealer);
});
