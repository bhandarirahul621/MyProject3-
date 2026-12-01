/**
 * select-card-source.js: choose the page's card source and fall back when the API fails.
 *
 * URL flags (QA uses these because the test container can't reach the API):
 *   ?source=local   use the local shoe only (no API requests at all)
 *   ?seed=42        seed for the local shoe, so every page load deals the same cards
 */

import { createApiCardSource } from './api-card-source.js';
import { createLocalCardSource } from './local-card-source.js';

/**
 * Use `primary` until it fails once, then switch to `fallback` for good.
 * The failed call is completed on the fallback (after a fresh shuffle), so the caller
 * never sees the error; `onSwitch(reason)` tells it what happened.
 * @param {import('./card-source.js').CardSource} primary
 * @param {import('./card-source.js').CardSource} fallback
 * @param {{ onSwitch?: (reason: string) => void }} [options]
 * @returns {import('./card-source.js').CardSource}
 */
export function withFallback(primary, fallback, { onSwitch = () => {} } = {}) {
  let current = primary;

  async function switchToFallback(error) {
    current = fallback;
    await fallback.shuffle();
    onSwitch(error.message);
  }

  return {
    get kind() {
      return current.kind;
    },
    deckCount: primary.deckCount,
    /** The local shoe's seed once we are on it (shown in the page header). */
    get seed() {
      return current.seed;
    },
    async shuffle() {
      if (current === fallback) return fallback.shuffle();
      try {
        await primary.shuffle();
      } catch (error) {
        await switchToFallback(error); // a fresh fallback shoe is already shuffled
      }
    },
    async draw(n) {
      if (current === fallback) return fallback.draw(n);
      try {
        return await primary.draw(n);
      } catch (error) {
        await switchToFallback(error);
        return fallback.draw(n);
      }
    },
    remaining: () => current.remaining(),
    // A switch counts as a shuffle, so the page knows to reset the running count.
    shuffles: () => primary.shuffles() + fallback.shuffles(),
  };
}

/** Whole-number seed from ?seed=, or null if missing or invalid. */
function seedFromParams(params) {
  const raw = params.get('seed');
  if (raw === null || !/^\d+$/.test(raw.trim())) return null;
  return Number(raw) >>> 0;
}

/**
 * Pick the page's card source from the URL query string.
 * @param {{ search?: string, deckCount?: number, onSwitch?: Function, fetchFn?: Function }} [options]
 * @returns {import('./card-source.js').CardSource}
 */
export function pickCardSource({ search = '', deckCount = 6, onSwitch, fetchFn } = {}) {
  const params = new URLSearchParams(search);
  const seed = seedFromParams(params) ?? (Date.now() >>> 0);
  const local = createLocalCardSource({ deckCount, seed });
  if (params.get('source') === 'local') return local;
  const apiOptions = fetchFn ? { deckCount, fetchFn } : { deckCount };
  return withFallback(createApiCardSource(apiOptions), local, { onSwitch });
}
