/**
 * local-card-source.js: a shoe that lives in our own code, shuffled with a seeded RNG.
 *
 * createLocalShoe is synchronous (the simulator deals millions of cards with it).
 * createLocalCardSource wraps it with async methods so the page can use it exactly like the API.
 */

import { buildShoe } from './card-source.js';
import { mulberry32, shuffleInPlace } from './rng.js';

/**
 * A synchronous, seeded shoe. One RNG lives for the shoe's whole life, so shoe 2 differs from
 * shoe 1 but the whole sequence of shoes is reproducible from the seed.
 * The shoe is EMPTY until the first shuffle().
 * @param {{ deckCount?: number, seed?: number }} [options]
 * @returns {import('./card-source.js').SyncShoe}
 */
export function createLocalShoe({ deckCount = 6, seed = 1 } = {}) {
  const rng = mulberry32(seed);
  let cards = [];
  let next = 0; // index of the next card to deal
  let shuffleCount = 0;

  return {
    kind: 'local',
    deckCount,
    seed,
    shuffle() {
      cards = shuffleInPlace(buildShoe(deckCount), rng);
      next = 0;
      shuffleCount += 1;
    },
    draw(n) {
      const left = cards.length - next;
      if (n > left) throw new Error(`Shoe has only ${left} cards, asked for ${n}`);
      const drawn = cards.slice(next, next + n);
      next += n;
      return drawn;
    },
    remaining() {
      return cards.length - next;
    },
    shuffles() {
      return shuffleCount;
    },
  };
}

/**
 * The same shoe with async methods, matching the CardSource interface.
 * @param {{ deckCount?: number, seed?: number }} [options]
 * @returns {import('./card-source.js').CardSource & { seed: number }}
 */
export function createLocalCardSource({ deckCount = 6, seed = 1 } = {}) {
  const shoe = createLocalShoe({ deckCount, seed });
  return {
    kind: 'local',
    deckCount,
    seed,
    async shuffle() {
      shoe.shuffle();
    },
    async draw(n) {
      return shoe.draw(n);
    },
    remaining: () => shoe.remaining(),
    shuffles: () => shoe.shuffles(),
  };
}
