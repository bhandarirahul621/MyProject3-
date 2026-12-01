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
 * One plain sentence explaining WHY, by chart region.
 * These are first-draft wordings; Vic owns the final texts (backlog open question 4).
 */
function reasonFor(action, cell, upRank) {
  const weak = dealerIsWeak(upRank);
  if (action === 'split') {
    if (cell.row === 'A') return 'Each ace is a strong start; together they only make a soft 12.';
    if (cell.row === '8') return 'Two 8s make 16, the worst total; two hands starting with 8 do much better.';
    return weak
      ? 'The dealer is likely to bust, so put more money on the table with two hands.'
      : 'Two hands starting from this card win more than the pair played as one total.';
  }
  if (action === 'double') {
    return weak
      ? 'The dealer shows a weak card and you are likely to improve, so get more money in.'
      : 'One more card will often give you a strong total, and the dealer is not ahead yet.';
  }
  const total = cell.table === 'pair' ? null : cell.row;
  if (action === 'stand') {
    if (cell.table === 'pair' && cell.row === '10') return '20 is already a great hand; do not break it up.';
    if (total !== null && total >= 17) return 'This total is strong enough; another card risks busting.';
    if (cell.table === 'pair' && cell.row === '9') return '18 already beats what this dealer card usually makes.';
    return 'The dealer shows a weak card and must draw to 17, so let the dealer take the risk of busting.';
  }
  // hit
  if (cell.table === 'soft') return 'A soft hand cannot bust with one card, so improving it is free.';
  if (total !== null && total <= 11) return 'You cannot bust with one more card, so take it.';
  return weak
    ? 'Even against this card, the dealer usually beats a total this low, so try to improve.'
    : 'The dealer will usually reach 17 or more, so standing on this total loses more often.';
}

/**
 * The hint shown by the Hint button: the action, the chart code and a one-line reason.
 * @param {{ rank: string }[]} playerCards the active hand
 * @param {string} dealerUpRank
 * @param {object} rules
 * @param {string[]} legal legalActions(state)
 * @returns {{ action: string, code: string, text: string }}
 *   e.g. 'Hard 16 vs 10: Hit. The dealer will usually reach 17 or more, ...'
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
