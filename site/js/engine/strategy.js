/**
 * strategy.js: play strategies (basic strategy, mimic the dealer) and the hint text.
 *
 * The tables below are Vic's "Machine-ready tables" from Docs/blackjack/strategy-chart.md §5,
 * copied as is. Rule set: LAB-6D-S17 (6 decks, S17, DAS, no surrender).
 * Codes: H = hit, S = stand, D = double (else hit), Ds = double (else stand), P = split.
 *
 * A play strategy is any function (playerCards, dealerUpRank, rules, legal, ctx) → action,
 * and it always returns a member of `legal`.
 */

import { chartRank, dealerShouldHit, handTotal, isPair } from './hand.js';

// ---- Vic's block, verbatim (strategy-chart.md §5) ----------------------------------------

// LAB-6D-S17 basic strategy. Column order matches UP.
export const UP = ['2','3','4','5','6','7','8','9','10','A'];
const r = (s) => s.trim().split(/\s+/);   // helper: "H D D" -> ['H','D','D']

export const HARD = {
  4:  r('H H H H H H H H H H'),
  5:  r('H H H H H H H H H H'),
  6:  r('H H H H H H H H H H'),
  7:  r('H H H H H H H H H H'),
  8:  r('H H H H H H H H H H'),
  9:  r('H D D D D H H H H H'),
  10: r('D D D D D D D D H H'),
  11: r('D D D D D D D D D H'),
  12: r('H H S S S H H H H H'),
  13: r('S S S S S H H H H H'),
  14: r('S S S S S H H H H H'),
  15: r('S S S S S H H H H H'),
  16: r('S S S S S H H H H H'),
  17: r('S S S S S S S S S S'),
  18: r('S S S S S S S S S S'),
  19: r('S S S S S S S S S S'),
  20: r('S S S S S S S S S S'),
  21: r('S S S S S S S S S S'),
};

export const SOFT = {
  12: r('H H H H H H H H H H'),
  13: r('H H H D D H H H H H'),
  14: r('H H H D D H H H H H'),
  15: r('H H D D D H H H H H'),
  16: r('H H D D D H H H H H'),
  17: r('H D D D D H H H H H'),
  18: r('S Ds Ds Ds Ds S S H H H'),
  19: r('S S S S S S S S S S'),
  20: r('S S S S S S S S S S'),
  21: r('S S S S S S S S S S'),
};

// Key = value of one card of the pair: '2'..'10', 'A'
export const PAIRS = {
  '2':  r('P P P P P P H H H H'),
  '3':  r('P P P P P P H H H H'),
  '4':  r('H H H P P H H H H H'),
  '5':  r('D D D D D D D D H H'),
  '6':  r('P P P P P H H H H H'),
  '7':  r('P P P P P P H H H H'),
  '8':  r('P P P P P P P P P P'),
  '9':  r('P P P P P S P P S S'),
  '10': r('S S S S S S S S S S'),
  'A':  r('P P P P P P P P P P'),
};

// ---- Lookup ------------------------------------------------------------------------------

/**
 * Find the chart cell for a hand. Pairs are checked first, then soft totals, then hard totals.
 * @param {{ rank: string }[]} playerCards
 * @param {string} dealerUpRank raw rank, e.g. 'K' (treated as '10')
 * @param {{ ignorePair?: boolean }} [options] ignorePair = read the hand by its total (split not legal)
 * @returns {{ table: 'pair'|'soft'|'hard', row: string|number, code: string }}
 */
export function lookupStrategy(playerCards, dealerUpRank, { ignorePair = false } = {}) {
  const column = UP.indexOf(chartRank(dealerUpRank));
  if (column === -1) throw new Error(`Unknown dealer up card "${dealerUpRank}"`);

  if (!ignorePair && playerCards.length === 2 && isPair(playerCards)) {
    const row = chartRank(playerCards[0].rank);
    return { table: 'pair', row, code: PAIRS[row][column] };
  }
  const { total, soft } = handTotal(playerCards);
  const table = soft ? SOFT : HARD;
  const cells = table[total];
  if (!cells) throw new Error(`No strategy row for ${soft ? 'soft' : 'hard'} ${total}`);
  return { table: soft ? 'soft' : 'hard', row: total, code: cells[column] };
}

/**
 * Turn a chart code into an action, using Vic's fallbacks when the action isn't legal.
 * @param {string} code 'H' | 'S' | 'D' | 'Ds'
 * @param {string[]} legal
 * @returns {'hit'|'stand'|'double'}
 */
export function codeToAction(code, legal) {
  switch (code) {
    case 'H': return 'hit';
    case 'S': return 'stand';
    case 'D': return legal.includes('double') ? 'double' : 'hit';
    case 'Ds': return legal.includes('double') ? 'double' : 'stand';
    default: throw new Error(`Unknown strategy code "${code}"`);
  }
}

/**
 * Work out the chart cell actually used: a 'P' that can't be split is read by the hand's total.
 * Returned so both basicStrategy and strategyHint follow exactly the same path.
 */
function resolveLookup(playerCards, dealerUpRank, legal) {
  const first = lookupStrategy(playerCards, dealerUpRank);
  if (first.code !== 'P') return { first, used: first, action: codeToAction(first.code, legal) };
  if (legal.includes('split')) return { first, used: first, action: 'split' };
  // Split isn't legal (4 hands already, or not enough money): 8,8 → hard 16, A,A → soft 12.
  const used = lookupStrategy(playerCards, dealerUpRank, { ignorePair: true });
  return { first, used, action: codeToAction(used.code, legal) };
}

/**
 * Basic strategy for LAB-6D-S17. `rules` and `ctx` are unused in the first draft
 * (they are there so a later "Hi-Lo + index plays" strategy has the same signature).
 * @param {{ rank: string }[]} playerCards
 * @param {string} dealerUpRank
 * @param {object} rules
 * @param {string[]} legal
 * @param {{ trueCount?: number }} [ctx={}]
 * @returns {'hit'|'stand'|'double'|'split'}
 */
export function basicStrategy(playerCards, dealerUpRank, rules, legal, ctx = {}) {
  return resolveLookup(playerCards, dealerUpRank, legal).action;
}

/**
 * "Mimic the dealer" (strategy-chart.md §7): hit below 17, stand on 17+, hit soft 17 only under H17.
 * Never doubles or splits. A bad-strategy benchmark for the simulator.
 * @param {{ rank: string }[]} playerCards
 * @param {string} dealerUpRank unused: the dealer's rule doesn't look at the other hand
 * @param {{ dealerHitsSoft17: boolean }} rules
 * @returns {'hit'|'stand'}
 */
export function mimicDealer(playerCards, dealerUpRank, rules, legal, ctx = {}) {
  return dealerShouldHit(playerCards, rules) ? 'hit' : 'stand';
}

/** The strategies the simulator can use, by name (names cross the Web Worker boundary). */
export const PLAY_STRATEGIES = {
  basic: { label: 'Basic strategy', decide: basicStrategy },
  'mimic-dealer': { label: 'Mimic the dealer', decide: mimicDealer },
};

// ---- Hint text ---------------------------------------------------------------------------

const ACTION_WORD = { hit: 'Hit', stand: 'Stand', double: 'Double', split: 'Split' };
const CODE_WORD = { H: 'Hit', S: 'Stand', D: 'Double', Ds: 'Double', P: 'Split' };

function pairName(row) {
  return row === 'A' ? 'Pair of aces' : `Pair of ${row}s`;
}

function cellName(cell) {
  if (cell.table === 'pair') return pairName(cell.row);
  return `${cell.table === 'soft' ? 'Soft' : 'Hard'} ${cell.row}`;
}

/** True for a dealer 2–6: the cards that bust most often. */
function dealerIsWeak(upRank) {
  return ['2', '3', '4', '5', '6'].includes(chartRank(upRank));
}

/**
 * Vic's approved "why" sentences (Docs/blackjack/hint-reasons.md §1), keyed by his situation keys.
 * Copied word for word: change them only in that doc first.
 */
export const HINT_REASONS = Object.freeze({
  'P-A': 'Each ace is a strong start; together they only make a soft 12.',
  'P-8': 'Two 8s make 16, the worst total there is; two hands that each start with an 8 win more and lose less.',
  'P-WEAK': 'The dealer\'s weak card busts often, so two hands with a bet on each earn more than this pair played as one hand.',
  'P-OTHER': 'Two hands that each start with this card do better than the pair played as one total.',
  'D-WEAK': 'The dealer\'s weak card busts often, so this is a good moment to double your bet for just one card.',
  'D-STRONG': 'Your total is higher than the dealer\'s card, and a 10-value card gives you 20 or 21, so double your bet.',
  'S-10S': '20 is already a great hand; do not break it up.',
  'S-9S-7': '18 already beats what this dealer card usually makes.',
  'S-9S-STRONG': 'Against a 10 or an ace, two hands starting with 9 would do worse than one 18, so keep the 18.',
  'S-SOFT': 'Soft 18 or better is already a good total against this dealer card, so keep it.',
  'S-HARD17': 'Another card would bust this total too often, so stand and make the dealer beat it.',
  'S-STIFF': 'The dealer shows a weak card and must draw to 17, so let the dealer take the risk of busting.',
  'H-LOW': 'You cannot bust with one more card, so take it.',
  'H-SOFT18': 'Soft 18 loses more often than it wins against a dealer 9, 10 or ace, and one more card can\'t bust you, so take one.',
  'H-SOFT': 'A soft hand can\'t bust with one more card, and this total is too low to stand on, so take a card.',
  'H-12-WEAK': 'Only a 10-value card can bust your 12, and a dealer 2 or 3 doesn\'t bust often enough to rely on, so take a card.',
  'H-STIFF': 'The dealer\'s strong card will usually end on 17 or more, so a total of 16 or less has to try to improve.',
});

/**
 * How the reason should "see" the hand. Vic's rule: a pair that is hit or stood (not split) is read
 * by its hard total (4,4 = hard 8), except 9s and 10s, which keep their own stand sentences.
 * Without this, 4,4 vs 3 had no total and got a 12–16 sentence instead of "You cannot bust".
 * @returns {{ table: 'pair'|'soft'|'hard', row: string|number }}
 */
function cellForReason(action, cell) {
  const keepsPairReading = action === 'split' || cell.row === '9' || cell.row === '10';
  if (cell.table !== 'pair' || keepsPairReading) return cell;
  return { table: 'hard', row: 2 * Number(cell.row) }; // rows here are '2'..'8'
}

/** Split keys: aces, 8s, then any other pair by the dealer's card. */
function splitKey(cell, weak) {
  if (cell.row === 'A') return 'P-A';
  if (cell.row === '8') return 'P-8';
  return weak ? 'P-WEAK' : 'P-OTHER';
}

/** Stand keys, checked in Vic's order (the first match wins). */
function standKey(cell, up, weak) {
  if (cell.table === 'pair' && cell.row === '10') return 'S-10S';
  if (cell.table === 'pair' && cell.row === '9') return up === '7' ? 'S-9S-7' : 'S-9S-STRONG';
  if (cell.table === 'soft') return 'S-SOFT';
  if (cell.row >= 17) return 'S-HARD17';
  return weak ? 'S-STIFF' : 'S-HARD17'; // hard 12–16 is only ever stood on vs 2–6
}

/** Hit keys, checked in Vic's order (the first match wins). */
function hitKey(cell, up) {
  if (cell.table === 'hard' && cell.row <= 11) return 'H-LOW';
  if (cell.table === 'soft') return cell.row === 18 ? 'H-SOFT18' : 'H-SOFT';
  if (cell.row === 12 && (up === '2' || up === '3')) return 'H-12-WEAK';
  return 'H-STIFF';
}

/**
 * Which of Vic's situation keys (hint-reasons.md §1) explains this recommendation.
 * Exported so tests can check that every chart cell lands on the right key.
 * @param {'hit'|'stand'|'double'|'split'} action the action actually recommended (after fallbacks)
 * @param {{ table: 'pair'|'soft'|'hard', row: string|number }} cell the chart cell actually used
 * @param {string} upRank dealer up card, raw rank (e.g. 'K')
 * @returns {string} a key of HINT_REASONS, e.g. 'H-STIFF'
 */
export function reasonKey(action, cell, upRank) {
  const up = chartRank(upRank);
  const weak = dealerIsWeak(upRank);
  const seen = cellForReason(action, cell);
  if (action === 'split') return splitKey(seen, weak);
  if (action === 'double') return weak ? 'D-WEAK' : 'D-STRONG';
  if (action === 'stand') return standKey(seen, up, weak);
  return hitKey(seen, up);
}

/** One plain sentence explaining WHY (Vic's approved wording). */
function reasonFor(action, cell, upRank) {
  return HINT_REASONS[reasonKey(action, cell, upRank)];
}

/**
 * The hint shown by the Hint button: the action, the chart code and a one-line reason.
 * @param {{ rank: string }[]} playerCards the active hand
 * @param {string} dealerUpRank
 * @param {object} rules
 * @param {string[]} legal legalActions(state)
 * @returns {{ action: string, code: string, text: string }}
 *   e.g. 'Hard 16 vs 10: Hit. The dealer's strong card will usually end on 17 or more, ...'
 */
export function strategyHint(playerCards, dealerUpRank, rules, legal) {
  const { first, used, action } = resolveLookup(playerCards, dealerUpRank, legal);
  const vs = `vs ${chartRank(dealerUpRank)}`;
  const reason = reasonFor(action, used, dealerUpRank);
  const chartWord = CODE_WORD[first.code];
  const actionWord = ACTION_WORD[action];

  if (first.code === 'P' && action !== 'split') {
    return {
      action,
      code: used.code,
      text: `${cellName(first)} ${vs}: the chart says Split, but splitting isn't allowed now, `
        + `so play it as ${cellName(used).toLowerCase()}: ${actionWord}. ${reason}`,
    };
  }
  if (chartWord !== actionWord) {
    return {
      action,
      code: used.code,
      text: `${cellName(used)} ${vs}: the chart says ${chartWord}, but doubling isn't allowed now, `
        + `so ${actionWord}. ${reason}`,
    };
  }
  return { action, code: used.code, text: `${cellName(used)} ${vs}: ${actionWord}. ${reason}` };
}
