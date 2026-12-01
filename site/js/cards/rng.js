/**
 * rng.js: a tiny seeded random number generator and an unbiased shuffle (Docs/adr/0004).
 *
 * Math.random can't be replayed, so simulations use mulberry32: the same seed always gives the
 * same sequence, which makes every run reproducible. Not cryptographic; never use it for secrets.
 */

/**
 * mulberry32: tiny seeded PRNG. Same seed → same sequence.
 * @param {number} seed any number; only its low 32 bits are used
 * @returns {() => number} a function returning floats in [0, 1)
 */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Fisher–Yates: walk from the back, swapping each card with a random earlier one (or itself).
 * Every order is equally likely, unlike the popular sort(() => Math.random() - 0.5) trick.
 * @template T
 * @param {T[]} array shuffled in place
 * @param {() => number} rng returns floats in [0, 1)
 * @returns {T[]} the same array
 */
export function shuffleInPlace(array, rng) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}
