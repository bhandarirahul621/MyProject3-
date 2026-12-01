/**
 * qa-strategy-independent.test.js (Rita, QA): strategy-table verification against Vic's chart.
 *
 * Independence rules for this file:
 *  - Vic's chart (Docs/blackjack/strategy-chart.md §2–4, the MARKDOWN tables, which win over the code
 *    block) is typed in by hand below. Nothing is imported from the app's HARD/SOFT/PAIRS, and
 *    Jordan's Markdown parser is not reused.
 *  - Hand totals are computed with Rita's own tiny function, not hand.js.
 *  - Only the app's public decision function `basicStrategy` is exercised (plus playRound for the
 *    in-play fuzz), so we test what the player and the simulator actually get.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { basicStrategy, strategyHint } from '../site/js/engine/strategy.js';
import { LAB_RULES, makeRules } from '../site/js/engine/rules.js';
import { createGame } from '../site/js/engine/round.js';
import { playRound } from '../site/js/sim/simulator.js';
import { createLocalShoe } from '../site/js/cards/local-card-source.js';
import { needsReshuffle } from '../site/js/engine/rules.js';

// ---- Vic's chart, typed by hand from the Markdown tables (columns 2 3 4 5 6 7 8 9 10 A) ----------

const COLS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'A'];
const row = (s) => s.split(' ');

const VIC_HARD = {
  4: row('H H H H H H H H H H'),
  5: row('H H H H H H H H H H'),
  6: row('H H H H H H H H H H'),
  7: row('H H H H H H H H H H'),
  8: row('H H H H H H H H H H'),
  9: row('H D D D D H H H H H'),
  10: row('D D D D D D D D H H'),
  11: row('D D D D D D D D D H'),
  12: row('H H S S S H H H H H'),
  13: row('S S S S S H H H H H'),
  14: row('S S S S S H H H H H'),
  15: row('S S S S S H H H H H'),
  16: row('S S S S S H H H H H'),
  17: row('S S S S S S S S S S'),
  18: row('S S S S S S S S S S'),
  19: row('S S S S S S S S S S'),
  20: row('S S S S S S S S S S'),
  21: row('S S S S S S S S S S'),
};

const VIC_SOFT = {
  12: row('H H H H H H H H H H'),
  13: row('H H H D D H H H H H'),
  14: row('H H H D D H H H H H'),
  15: row('H H D D D H H H H H'),
  16: row('H H D D D H H H H H'),
  17: row('H D D D D H H H H H'),
  18: row('S Ds Ds Ds Ds S S H H H'),
  19: row('S S S S S S S S S S'),
  20: row('S S S S S S S S S S'),
  21: row('S S S S S S S S S S'),
};

const VIC_PAIRS = {
  '2': row('P P P P P P H H H H'),
  '3': row('P P P P P P H H H H'),
  '4': row('H H H P P H H H H H'),
  '5': row('D D D D D D D D H H'),
  '6': row('P P P P P H H H H H'),
  '7': row('P P P P P P H H H H'),
  '8': row('P P P P P P P P P P'),
  '9': row('P P P P P S P P S S'),
  '10': row('S S S S S S S S S S'),
  'A': row('P P P P P P P P P P'),
};

// ---- Rita's own helpers -----------------------------------------------------------------------

const TENS = ['10', 'J', 'Q', 'K'];
const val = (r) => (r === 'A' ? 11 : TENS.includes(r) ? 10 : Number(r));
const col = (up) => COLS.indexOf(TENS.includes(up) ? '10' : up);
const hand = (...ranks) => ranks.map((r, i) => ({ rank: r, suit: 'SHDC'[i % 4], code: r + 'SHDC'[i % 4] }));

function ritaTotal(ranks) {
  let total = 0;
  let elevens = 0;
  for (const r of ranks) { total += val(r); if (r === 'A') elevens += 1; }
  while (total > 21 && elevens > 0) { total -= 10; elevens -= 1; }
  return { total, soft: elevens > 0 };
}

/** Resolve a chart code against legal actions, per strategy-chart.md §1 and §5. */
function resolve(code, legal) {
  if (code === 'H') return 'hit';
  if (code === 'S') return 'stand';
  if (code === 'D') return legal.includes('double') ? 'double' : 'hit';
  if (code === 'Ds') return legal.includes('double') ? 'double' : 'stand';
  throw new Error(`oracle: unexpected code ${code}`);
}

/** Rita's oracle: Vic's §5 lookup algorithm, written from the spec text. */
function oracle(ranks, up, legal) {
  const c = col(up);
  if (ranks.length === 2 && val(ranks[0]) === val(ranks[1]) && legal.includes('split')) {
    const key = ranks[0] === 'A' ? 'A' : String(val(ranks[0]));
    if (VIC_PAIRS[key][c] === 'P') return 'split';
  }
  const { total, soft } = ritaTotal(ranks);
  const code = soft ? VIC_SOFT[total][c] : VIC_HARD[total][c];
  return resolve(code, legal);
}

const ALL = ['hit', 'stand', 'double', 'split'];
const NO_SPLIT = ['hit', 'stand', 'double'];
const HIT_STAND = ['hit', 'stand'];
const UPS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];

function check(mismatches, ranks, up, legal, label) {
  const expected = oracle(ranks, up, legal);
  const actual = basicStrategy(hand(...ranks), up, LAB_RULES, legal);
  if (actual !== expected) mismatches.push(`${label} [${ranks}] | ${up} | ${expected} | ${actual}`);
}

const report = (m) => `${m.length} mismatch(es):\nrow [cards] | dealer | expected | actual\n${m.slice(0, 40).join('\n')}`;

// ---- 1. Sanity of my own transcription --------------------------------------------------------

test('QA transcription: 18 hard + 10 soft + 10 pair rows, 10 columns each = 380 cells', () => {
  assert.equal(Object.keys(VIC_HARD).length, 18);
  assert.equal(Object.keys(VIC_SOFT).length, 10);
  assert.equal(Object.keys(VIC_PAIRS).length, 10);
  for (const t of [VIC_HARD, VIC_SOFT, VIC_PAIRS]) for (const r of Object.values(t)) assert.equal(r.length, 10);
  // Vic's own consistency note: every non-P pair cell equals the cell for that pair's total.
  for (const [key, cells] of Object.entries(VIC_PAIRS)) {
    const { total, soft } = ritaTotal([key, key]);
    cells.forEach((code, i) => {
      if (code !== 'P') assert.equal(code, (soft ? VIC_SOFT : VIC_HARD)[total][i], `pair ${key} col ${COLS[i]}`);
    });
  }
});

// ---- 2. Every cell, two-card hands, all actions legal ----------------------------------------

test('QA strategy: every HARD cell (5–20, every two-card non-pair composition) with all actions legal', () => {
  const m = [];
  let n = 0;
  const ranks = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  for (let i = 0; i < ranks.length; i += 1) {
    for (let j = i; j < ranks.length; j += 1) {
      const a = ranks[i]; const b = ranks[j];
      if (val(a) === val(b)) continue; // pairs are checked in their own table
      for (const up of UPS) { check(m, [a, b], up, ALL, `hard ${val(a) + val(b)}`); n += 1; }
    }
  }
  assert.equal(m.length, 0, report(m));
  assert.ok(n > 400, `checked ${n}`);
});

test('QA strategy: every SOFT cell (A,2–A,9) with all actions legal', () => {
  const m = [];
  for (const x of ['2', '3', '4', '5', '6', '7', '8', '9']) {
    for (const up of UPS) { check(m, ['A', x], up, ALL, `soft ${11 + val(x)}`); check(m, [x, 'A'], up, ALL, `soft ${11 + val(x)}`); }
  }
  assert.equal(m.length, 0, report(m));
});

test('QA strategy: every PAIR cell (2,2–A,A, all 10-value mixes) with split legal', () => {
  const m = [];
  const pairs = [['2', '2'], ['3', '3'], ['4', '4'], ['5', '5'], ['6', '6'], ['7', '7'], ['8', '8'], ['9', '9'],
    ['10', '10'], ['J', 'Q'], ['K', '10'], ['Q', 'Q'], ['A', 'A']];
  for (const p of pairs) for (const up of UPS) check(m, p, up, ALL, `pair ${p}`);
  assert.equal(m.length, 0, report(m));
});

// ---- 3. Fallbacks ----------------------------------------------------------------------------

test('QA fallback: pairs when split is NOT legal (maxHands reached / bankroll short) play the total', () => {
  const m = [];
  for (const p of ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'A']) {
    for (const up of UPS) {
      check(m, [p, p], up, NO_SPLIT, `pair ${p},${p} no-split`);
      check(m, [p, p], up, HIT_STAND, `pair ${p},${p} no-split-no-double`);
    }
  }
  assert.equal(m.length, 0, report(m));
  // Vic's named examples
  assert.equal(basicStrategy(hand('8', '8'), '10', LAB_RULES, NO_SPLIT), 'hit', '8,8 → hard 16 vs 10');
  assert.equal(basicStrategy(hand('8', '8'), '5', LAB_RULES, NO_SPLIT), 'stand', '8,8 → hard 16 vs 5');
  assert.equal(basicStrategy(hand('2', '2'), '6', LAB_RULES, NO_SPLIT), 'hit', '2,2 → hard 4');
  assert.equal(basicStrategy(hand('A', 'A'), '6', LAB_RULES, NO_SPLIT), 'hit', 'A,A → soft 12');
  assert.equal(basicStrategy(hand('5', '5'), '6', LAB_RULES, HIT_STAND), 'hit', '5,5 → hard 10, D→H');
});

test('QA fallback: D → H and Ds → S on 3+ card hands (every hard and soft cell reachable)', () => {
  const m = [];
  // Hard 3-card hands for totals 6..21, several compositions each.
  for (let t = 6; t <= 21; t += 1) {
    const combos = [];
    for (const a of ['2', '3', '4', '5', '6']) for (const b of ['2', '3', '4', '5', '6', '7', '8']) {
      const rest = t - val(a) - val(b);
      if (rest >= 2 && rest <= 10) combos.push([a, b, rest === 10 ? 'K' : String(rest)]);
    }
    assert.ok(combos.length > 0, `no 3-card hard ${t}`);
    for (const cs of combos) {
      if (ritaTotal(cs).soft) continue;
      for (const up of UPS) check(m, cs, up, HIT_STAND, `hard ${t} (3+ cards)`);
    }
  }
  // Soft multi-card hands for soft 13..21.
  for (let t = 13; t <= 21; t += 1) {
    const rest = t - 11; // two small cards making `rest`
    for (let a = 2; a <= 9 && a < rest; a += 1) {
      const b = rest - a;
      if (b < 2 || b > 9) continue;
      for (const up of UPS) check(m, ['A', String(a), String(b)], up, HIT_STAND, `soft ${t} (3 cards)`);
    }
  }
  // A,A,x soft hands (two aces, one counts 1).
  for (const x of ['2', '3', '4', '5', '6', '7', '8', '9']) for (const up of UPS) check(m, ['A', 'A', x], up, HIT_STAND, 'A,A,x');
  assert.equal(m.length, 0, report(m));
  // Vic's named examples (strategy-chart.md §5)
  assert.equal(basicStrategy(hand('A', '2', '4'), '5', LAB_RULES, HIT_STAND), 'hit');
  assert.equal(basicStrategy(hand('A', '3', '4'), '4', LAB_RULES, HIT_STAND), 'stand');
  assert.equal(basicStrategy(hand('A', '2', '3', '2'), '9', LAB_RULES, HIT_STAND), 'hit');
  assert.equal(basicStrategy(hand('10', '2', '4'), '10', LAB_RULES, HIT_STAND), 'hit');
  // Edge cases Rita likes: A+A+9 is soft 21 → stand; A,6,10 is HARD 17 → stand, not the soft row.
  assert.equal(basicStrategy(hand('A', 'A', '9'), '10', LAB_RULES, HIT_STAND), 'stand');
  assert.equal(basicStrategy(hand('A', '6', '10'), 'A', LAB_RULES, HIT_STAND), 'stand');
  assert.equal(basicStrategy(hand('A', '5', '10'), '7', LAB_RULES, HIT_STAND), 'hit', 'A,5,10 = hard 16');
});

test('QA fallback: two-card hands where double is not legal (DAS off or bankroll short)', () => {
  const m = [];
  for (const x of ['2', '3', '4', '5', '6', '7', '8', '9']) for (const up of UPS) check(m, ['A', x], up, HIT_STAND, `soft A,${x} no-double`);
  for (const [a, b] of [['5', '4'], ['6', '4'], ['7', '4'], ['8', '3'], ['9', '2']]) for (const up of UPS) check(m, [a, b], up, HIT_STAND, `hard ${val(a) + val(b)} no-double`);
  assert.equal(m.length, 0, report(m));
});

test('QA hint: the hint action always equals basicStrategy (same path for hint and simulator)', () => {
  const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10'];
  for (const x of ranks) for (const y of ranks) for (const up of UPS) for (const legal of [ALL, NO_SPLIT, HIT_STAND]) {
    const cs = hand(x, y);
    assert.equal(strategyHint(cs, up, LAB_RULES, legal).action, basicStrategy(cs, up, LAB_RULES, legal), `${x},${y} vs ${up} ${legal}`);
  }
});

// ---- 4. In-play fuzz: every decision the simulator really makes matches the oracle -------------

test('QA fuzz: 50,000 simulated rounds, every basic-strategy decision matches Rita\'s oracle', () => {
  const shoe = createLocalShoe({ deckCount: 6, seed: 9090 });
  shoe.shuffle();
  let state = createGame(LAB_RULES, Infinity);
  let decisions = 0;
  const m = [];
  const decide = (cards, up, rules, legal) => {
    const actual = basicStrategy(cards, up, rules, legal);
    const expected = oracle(cards.map((x) => x.rank), up, legal);
    decisions += 1;
    if (actual !== expected && m.length < 40) m.push(`[${cards.map((x) => x.rank)}] | ${up} | ${expected} | ${actual} (legal ${legal})`);
    return actual;
  };
  for (let i = 0; i < 50_000; i += 1) {
    if (needsReshuffle(shoe.remaining(), LAB_RULES)) shoe.shuffle();
    state = playRound(state, shoe, decide, 1);
  }
  assert.equal(m.length, 0, report(m));
  assert.ok(decisions > 50_000, `decisions ${decisions}`);
});

// ---- 5. Rule variants ---------------------------------------------------------------------------

test('QA variant H17: strategy changes from strategy-chart.md §6a are NOT applied (first draft scope)', { todo: 'H17 strategy overlay is out of scope for the first draft (architecture §10); engine accepts dealerHitsSoft17:true but basicStrategy ignores rules' }, () => {
  const h17 = makeRules({ dealerHitsSoft17: true });
  assert.equal(basicStrategy(hand('6', '5'), 'A', h17, ALL), 'double', 'H17: 11 vs A → D');
  assert.equal(basicStrategy(hand('A', '7'), '2', h17, ALL), 'double', 'H17: A,7 vs 2 → Ds');
  assert.equal(basicStrategy(hand('A', '8'), '6', h17, ALL), 'double', 'H17: A,8 vs 6 → Ds');
});
