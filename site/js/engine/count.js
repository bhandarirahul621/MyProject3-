/**
 * count.js: Hi-Lo card counting (Docs/blackjack/counting-and-betting.md §1–3).
 *
 * Running count = sum of the tags of every card SEEN since the last shuffle.
 * True count = running count per deck still in the shoe.
 */

/**
 * Hi-Lo tag: low cards leaving the shoe are good for the player (+1), high cards bad (−1).
 * @param {string} rank
 * @returns {number} +1 for 2–6, 0 for 7–9, −1 for 10, J, Q, K, A
 */
export function hiLoTag(rank) {
  if (['2', '3', '4', '5', '6'].includes(rank)) return 1;
  if (['7', '8', '9'].includes(rank)) return 0;
  if (['10', 'J', 'Q', 'K', 'A'].includes(rank)) return -1;
  throw new Error(`Unknown card rank "${rank}"`);
}

/**
 * @param {number} running current running count
 * @param {{ rank: string }[]} cards cards that just became visible
 * @returns {number} the new running count
 */
export function addToCount(running, cards) {
  let count = running;
  for (const card of cards) count += hiLoTag(card.rank);
  return count;
}

/**
 * Exact true count. Written as running * 52 / remaining (not running / (remaining / 52))
 * so exact multiples come out exact, e.g. 6 * 52 / 104 is exactly 3.
 * @param {number} running
 * @param {number} cardsRemaining cards still undealt in the shoe
 * @returns {number} 0 when the shoe is empty
 */
export function trueCount(running, cardsRemaining) {
  if (cardsRemaining <= 0) return 0;
  return (running * 52) / cardsRemaining;
}

/**
 * True count rounded toward −∞, used for betting: +2.9 → 2, −0.3 → −1.
 * @param {number} running
 * @param {number} cardsRemaining
 * @returns {number}
 */
export function flooredTrueCount(running, cardsRemaining) {
  if (cardsRemaining <= 0) return 0;
  return Math.floor((running * 52) / cardsRemaining);
}
