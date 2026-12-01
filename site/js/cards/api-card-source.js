/**
 * api-card-source.js: a CardSource backed by the Deck of Cards API (deckofcardsapi.com).
 *
 * Traps this code avoids (Docs/deck-of-cards-api-research.md):
 *  - some errors come back with HTTP 200, so we always check `success`;
 *  - over-drawing empties the deck, so we refuse to draw more than `remaining`;
 *  - a deck unused for two weeks is deleted (404), so we create a new one;
 *  - requests are awaited one at a time, because card order matters.
 * `fetchFn` is injectable so the unit tests never touch the network.
 */

import { fromApiCard } from './card-source.js';

export const API_BASE = 'https://deckofcardsapi.com/api/deck';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** An error the API itself reported (as opposed to a network problem). Not retried. */
function apiError(message, status) {
  const error = new Error(message);
  error.status = status;
  error.fromApi = true;
  return error;
}

/**
 * Timing: a dead API costs at most timeoutMs + retryDelayMs + timeoutMs = 2 + 0.5 + 2 = 4.5 seconds
 * before the error reaches withFallback, so the switch to the local shoe stays within the
 * 5 seconds that US-9 allows.
 * @param {{ deckCount?: number, fetchFn?: Function, timeoutMs?: number, retryDelayMs?: number }} [options]
 * @returns {import('./card-source.js').CardSource}
 */
export function createApiCardSource({
  deckCount = 6, fetchFn = globalThis.fetch, timeoutMs = 2000, retryDelayMs = 500,
} = {}) {
  let deckId = null;
  let cardsLeft = 0;
  let shuffleCount = 0;

  /** One GET with a timeout; throws on success:false (even with HTTP 200). */
  async function getOnce(path) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      let res;
      try {
        res = await fetchFn(`${API_BASE}/${path}`, { signal: controller.signal });
      } catch (error) {
        if (controller.signal.aborted) {
          throw new Error(`Card API did not answer within ${timeoutMs / 1000} seconds`);
        }
        throw new Error(`Card API unreachable (${error.message})`);
      }
      let data;
      try {
        data = await res.json();
      } catch {
        throw apiError(`Card API sent an unreadable reply (HTTP ${res.status})`, res.status);
      }
      if (!data || !data.success) {
        throw apiError((data && data.error) || `Card API error (HTTP ${res.status})`, res.status);
      }
      return data;
    } finally {
      clearTimeout(timer);
    }
  }

  /** Network errors and timeouts get one retry; errors the API reported do not. */
  async function apiGet(path) {
    try {
      return await getOnce(path);
    } catch (error) {
      if (error.fromApi) throw error;
      await sleep(retryDelayMs);
      return getOnce(path);
    }
  }

  async function createDeck() {
    const data = await apiGet(`new/shuffle/?deck_count=${deckCount}`);
    deckId = data.deck_id;
    cardsLeft = data.remaining;
  }

  const source = {
    kind: 'api',
    deckCount,

    /** Full reshuffle of the same shoe (all cards back in); a new shoe if ours expired. */
    async shuffle() {
      if (deckId === null) {
        await createDeck();
      } else {
        try {
          const data = await apiGet(`${deckId}/shuffle/`);
          cardsLeft = data.remaining;
        } catch (error) {
          if (error.status !== 404) throw error;
          await createDeck();
        }
      }
      shuffleCount += 1;
    },

    /** Draw n cards in one request. */
    async draw(n) {
      if (n === 0) return [];
      if (deckId === null) await source.shuffle();
      if (n > cardsLeft) throw new Error(`Shoe has only ${cardsLeft} cards, asked for ${n}`);
      let data;
      try {
        data = await apiGet(`${deckId}/draw/?count=${n}`);
      } catch (error) {
        if (error.status !== 404) throw error;
        // "Deck ID does not exist": the shoe expired. Start a new one (shuffles() goes up,
        // which tells the page to reset the count) and try the draw once more.
        deckId = null;
        await source.shuffle();
        data = await apiGet(`${deckId}/draw/?count=${n}`);
      }
      cardsLeft = data.remaining;
      if (!Array.isArray(data.cards) || data.cards.length !== n) {
        throw new Error(`Card API returned ${data.cards ? data.cards.length : 0} cards, expected ${n}`);
      }
      return data.cards.map(fromApiCard);
    },

    remaining: () => cardsLeft,
    shuffles: () => shuffleCount,
  };
  return source;
}
