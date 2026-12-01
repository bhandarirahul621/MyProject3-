/**
 * card-source.js: the Card shape, the CardSource interface and shared card helpers.
 *
 * The engine never knows where cards come from (Docs/adr/0002). The page uses an async
 * CardSource (Deck of Cards API, or a local shoe); the simulator uses a synchronous SyncShoe
 * with the same method names.
 */

/**
 * @typedef {{ code: string, rank: string, suit: string, image: string }} Card
 *   rank: 'A','2'..'10','J','Q','K'   suit: 'S','D','C','H'   code: API code, ten is '0' ('0H')
 */

/**
 * @typedef {Object} CardSource  (async: the page uses this)
 * @property {'api'|'local'} kind
 * @property {number} deckCount
 * @property {() => Promise<void>} shuffle          full fresh shoe, every card back in
 * @property {(n: number) => Promise<Card[]>} draw  throws if n > remaining()
 * @property {() => number} remaining               cards left, as of the last completed call
 * @property {() => number} shuffles                how many full shuffles so far
 */

/**
 * @typedef {Object} SyncShoe  (sync twin: the simulator uses this)
 * @property {'local'} kind
 * @property {number} deckCount
 * @property {number} seed
 * @property {() => void} shuffle
 * @property {(n: number) => Card[]} draw
 * @property {() => number} remaining
 * @property {() => number} shuffles
 */

export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const SUITS = ['S', 'D', 'C', 'H'];
export const CARD_IMAGE_BASE = 'https://deckofcardsapi.com/static/img';
export const CARD_BACK_IMAGE = `${CARD_IMAGE_BASE}/back.png`;

/**
 * Build a card in the same format the API returns.
 * The API writes ten as '0' in codes, and serves the Ace of Diamonds as aceDiamonds.png.
 * @param {string} rank
 * @param {string} suit
 * @returns {Card}
 */
export function makeCard(rank, suit) {
  const code = (rank === '10' ? '0' : rank) + suit;
  const image = code === 'AD' ? `${CARD_IMAGE_BASE}/aceDiamonds.png` : `${CARD_IMAGE_BASE}/${code}.png`;
  return { code, rank, suit, image };
}

const API_VALUE_TO_RANK = { ACE: 'A', JACK: 'J', QUEEN: 'Q', KING: 'K' };

/**
 * Convert a Deck of Cards API card into our Card shape.
 * @param {{ code: string, value: string, image: string }} apiCard
 * @returns {Card}
 */
export function fromApiCard(apiCard) {
  const rank = API_VALUE_TO_RANK[apiCard.value] ?? apiCard.value;
  if (!RANKS.includes(rank)) throw new Error(`Unknown card value from the API: "${apiCard.value}"`);
  return { code: apiCard.code, rank, suit: apiCard.code.slice(-1), image: apiCard.image };
}

/**
 * An unshuffled shoe: deck by deck, every suit × every rank.
 * @param {number} deckCount
 * @returns {Card[]} deckCount × 52 cards
 */
export function buildShoe(deckCount) {
  const cards = [];
  for (let deck = 0; deck < deckCount; deck += 1) {
    for (const suit of SUITS) {
      for (const rank of RANKS) cards.push(makeCard(rank, suit));
    }
  }
  return cards;
}
