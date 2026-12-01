/**
 * rules.js: the house rules object and the cut-card threshold.
 *
 * LAB_RULES is copied exactly from Docs/blackjack/house-rules.md §2 (rule set "LAB-6D-S17").
 * Payouts and dealer behaviour are always read from a rules object, never hard-coded,
 * so later experiments (H17, 6:5, ...) only need a different rules object.
 */

export const LAB_RULES = Object.freeze({
  decks: 6,
  dealerHitsSoft17: false,
  blackjackPays: 1.5,
  doubleAnyTwo: true,
  das: true,
  maxHands: 4,
  resplitAces: false,
  hitSplitAces: false,
  surrender: false,
  penetration: 0.75,
});

const BOOLEAN_KEYS = ['dealerHitsSoft17', 'doubleAnyTwo', 'das', 'resplitAces', 'hitSplitAces', 'surrender'];

function checkInteger(name, value, min, max) {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`Rule "${name}" must be a whole number from ${min} to ${max} (got ${value})`);
  }
}

/**
 * Build a validated, frozen rules object: LAB_RULES with some values changed.
 * @param {Partial<typeof LAB_RULES>} [overrides={}]
 * @returns {Readonly<typeof LAB_RULES>}
 */
export function makeRules(overrides = {}) {
  for (const key of Object.keys(overrides)) {
    if (!(key in LAB_RULES)) throw new Error(`Unknown rule "${key}"`);
  }
  const rules = { ...LAB_RULES, ...overrides };
  checkInteger('decks', rules.decks, 1, 8);
  checkInteger('maxHands', rules.maxHands, 1, 4);
  if (typeof rules.penetration !== 'number' || rules.penetration < 0.5 || rules.penetration > 0.9) {
    throw new Error(`Rule "penetration" must be between 0.5 and 0.9 (got ${rules.penetration})`);
  }
  if (typeof rules.blackjackPays !== 'number' || !(rules.blackjackPays > 0)) {
    throw new Error(`Rule "blackjackPays" must be a number above 0 (got ${rules.blackjackPays})`);
  }
  for (const key of BOOLEAN_KEYS) {
    if (typeof rules[key] !== 'boolean') throw new Error(`Rule "${key}" must be true or false`);
  }
  // The engine only implements "split aces get one card, no re-split" for now.
  if (rules.resplitAces) throw new Error('Rule "resplitAces: true" is not supported in the first draft');
  if (rules.hitSplitAces) throw new Error('Rule "hitSplitAces: true" is not supported in the first draft');
  return Object.freeze(rules);
}

/**
 * @param {{ decks: number }} rules
 * @returns {number} cards in a full shoe (312 for 6 decks)
 */
export function shoeSize(rules) {
  return rules.decks * 52;
}

/**
 * Cards left at the cut card. Math.round avoids float surprises like 312 * 0.2 = 62.3999...
 * @param {{ decks: number, penetration: number }} rules
 * @returns {number} 78 for LAB_RULES
 */
export function cutCardRemaining(rules) {
  return Math.round(shoeSize(rules) * (1 - rules.penetration));
}

/**
 * Checked between rounds only: reshuffle once fewer cards than the cut-card reserve remain.
 * @param {number} cardsRemaining
 * @param {{ decks: number, penetration: number }} rules
 * @returns {boolean}
 */
export function needsReshuffle(cardsRemaining, rules) {
  return cardsRemaining < cutCardRemaining(rules);
}
