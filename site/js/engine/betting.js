/**
 * betting.js: betting systems for the simulator (Docs/blackjack/counting-and-betting.md §4 and §7).
 *
 * A betting system is plain data plus two pure functions:
 *   nextBet(bState, { tcFloor })      → initial bet in units for the coming round
 *   afterRound(bState, roundNet, bet) → the new bState (never mutates the old one)
 * Systems are looked up by name because names, not functions, cross the Web Worker boundary.
 */

/** Table limits in units, per initial bet (house-rules.md §3). */
export const TABLE_LIMITS = Object.freeze({ minBet: 1, maxBet: 500 });

/**
 * Vic's 1–8 Hi-Lo bet ramp, verbatim.
 * @param {number} tcFloor floored true count at BETTING
 * @returns {number} units: 1, 2, 4, 6 or 8
 */
export function hiLoBet(tcFloor) {
  if (tcFloor >= 5) return 8;
  if (tcFloor === 4) return 6;
  if (tcFloor === 3) return 4;
  if (tcFloor === 2) return 2;
  return 1;
}

const MARTINGALE_START = Object.freeze({ units: 1, hitTableMax: false });

/**
 * Martingale after a round (Vic §7.2). Win/loss is the sign of the WHOLE round's net,
 * so a split that won one hand and lost one counts once.
 * @param {{ units: number }} bState
 * @param {number} roundNet
 * @param {number} bet the initial bet just played
 * @returns {{ units: number, hitTableMax: boolean }}
 */
function martingaleAfterRound(bState, roundNet, bet) {
  if (roundNet > 0) return MARTINGALE_START;
  if (roundNet === 0) return { units: bet, hitTableMax: false };
  // A loss: double the previous INITIAL bet, unless that breaks the table maximum.
  if (2 * bet > TABLE_LIMITS.maxBet) return { units: 1, hitTableMax: true };
  return { units: 2 * bet, hitTableMax: false };
}

const unchanged = (bState) => bState;

/**
 * @typedef {{ label: string, initialState: object,
 *   nextBet: (bState: object, ctx: { tcFloor: number }) => number,
 *   afterRound: (bState: object, roundNet: number, bet: number) => object }} BettingSystem
 */

/** @type {Record<string, BettingSystem>} */
export const BETTING_SYSTEMS = {
  flat: {
    label: 'Flat (1 unit)',
    initialState: Object.freeze({}),
    nextBet: () => 1,
    afterRound: unchanged,
  },
  martingale: {
    label: 'Martingale',
    initialState: MARTINGALE_START,
    nextBet: (bState) => bState.units,
    afterRound: martingaleAfterRound,
  },
  'hilo-ramp': {
    label: 'Hi-Lo ramp 1–8',
    initialState: Object.freeze({}),
    nextBet: (bState, ctx) => hiLoBet(ctx.tcFloor),
    afterRound: unchanged,
  },
};
