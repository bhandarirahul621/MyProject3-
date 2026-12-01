/**
 * helpers.js: shared test helpers (not a test file itself; `npm test` only runs *.test.js).
 */

/** Cards from ranks, e.g. c('A', 'K'). Suits don't matter to the engine. */
export const c = (...ranks) => ranks.map((r) => ({ rank: r, suit: 'S', code: (r === '10' ? '0' : r) + 'S' }));

/** One card from a short code like 'AS', '10D', 'KH'. */
export function card(text) {
  const rank = text.slice(0, -1);
  const suit = text.slice(-1);
  return { rank, suit, code: (rank === '10' ? '0' : rank) + suit };
}

/** Several cards from codes: cards('AS', '9D'). */
export const cards = (...texts) => texts.map(card);

/** Deep-freeze an object so any accidental mutation throws in strict mode. */
export function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const key of Object.keys(value)) deepFreeze(value[key]);
  }
  return value;
}
