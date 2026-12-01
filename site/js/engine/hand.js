/**
 * hand.js: card values and hand totals.
 *
 * Everything here is a small pure function that looks only at `card.rank`.
 * Rules come from Docs/blackjack/rules-spec.md §1 (Vic).
 */

const TEN_VALUE_RANKS = ['10', 'J', 'Q', 'K'];

/**
 * The blackjack value of one rank, with an ace counted as 11.
 * @param {string} rank 'A', '2'..'10', 'J', 'Q', 'K'
 * @returns {number}
 */
export function rankValue(rank) {
  if (rank === 'A') return 11;
  if (TEN_VALUE_RANKS.includes(rank)) return 10;
  const value = Number(rank);
  if (!Number.isInteger(value) || value < 2 || value > 9) {
    throw new Error(`Unknown card rank "${rank}"`);
  }
  return value;
}

/**
 * The rank as the strategy chart sees it: every 10-value card is just '10'.
 * @param {string} rank
 * @returns {string} '2'..'9', '10' or 'A'
 */
export function chartRank(rank) {
  return TEN_VALUE_RANKS.includes(rank) ? '10' : rank;
}

/**
 * Total of a hand, and whether it is soft (an ace still counts as 11).
 * We count every ace as 11 first, then turn aces into 1s only while we would bust.
 * @param {{ rank: string }[]} cards
 * @returns {{ total: number, soft: boolean }}
 */
export function handTotal(cards) {
  let total = 0;
  let acesCountingEleven = 0;
  for (const card of cards) {
    total += rankValue(card.rank);
    if (card.rank === 'A') acesCountingEleven += 1;
  }
  while (total > 21 && acesCountingEleven > 0) {
    total -= 10; // this ace now counts as 1 instead of 11
    acesCountingEleven -= 1;
  }
  return { total, soft: acesCountingEleven > 0 };
}

/**
 * @param {{ rank: string }[]} cards
 * @returns {boolean} true when the total is over 21
 */
export function isBust(cards) {
  return handTotal(cards).total > 21;
}

/**
 * A natural: exactly two cards making 21 on an ORIGINAL hand.
 * A + K after a split is "21", not blackjack, so split hands pass fromSplit = true.
 * @param {{ rank: string }[]} cards
 * @param {boolean} [fromSplit=false]
 * @returns {boolean}
 */
export function isBlackjack(cards, fromSplit = false) {
  return !fromSplit && cards.length === 2 && handTotal(cards).total === 21;
}

/**
 * A pair is two cards of equal VALUE, so K,Q counts (Vic: house-rules.md rule 6).
 * @param {{ rank: string }[]} cards
 * @returns {boolean}
 */
export function isPair(cards) {
  return cards.length === 2 && rankValue(cards[0].rank) === rankValue(cards[1].rank);
}

/**
 * The dealer's fixed rule: draw below 17; on soft 17 draw only under H17.
 * @param {{ rank: string }[]} cards
 * @param {{ dealerHitsSoft17: boolean }} rules
 * @returns {boolean}
 */
export function dealerShouldHit(cards, rules) {
  const { total, soft } = handTotal(cards);
  if (total < 17) return true;
  return total === 17 && soft && rules.dealerHitsSoft17;
}

/**
 * A short human description of a hand, for the UI and hint text.
 * @param {{ rank: string }[]} cards
 * @param {boolean} [fromSplit=false]
 * @returns {string} 'blackjack' | 'bust (23)' | 'soft 17' | 'hard 15'
 */
export function describeTotal(cards, fromSplit = false) {
  if (isBlackjack(cards, fromSplit)) return 'blackjack';
  const { total, soft } = handTotal(cards);
  if (total > 21) return `bust (${total})`;
  return `${soft ? 'soft' : 'hard'} ${total}`;
}
