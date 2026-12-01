/**
 * table-view.js: draws the Play section from a view model and reports clicks.
 *
 * No game logic lives here: renderTable(view) rebuilds what is on screen from the data it is
 * given, and the handlers passed to bindTableControls decide what a click means.
 */

import { describeTotal, chartRank } from '../engine/hand.js';
import { CARD_BACK_IMAGE } from '../cards/card-source.js';

const $ = (selector) => document.querySelector(selector);

const RANK_NAMES = { A: 'Ace', J: 'Jack', Q: 'Queen', K: 'King' };
const SUIT_NAMES = { S: 'Spades', D: 'Diamonds', C: 'Clubs', H: 'Hearts' };
const SUIT_SYMBOLS = { S: '♠', D: '♦', C: '♣', H: '♥' };
const RESULT_LABELS = { win: 'Win', lose: 'Lose', push: 'Push', blackjack: 'Blackjack', surrender: 'Surrender' };
const IN_ROUND = ['PLAYER_TURN', 'DEALER_TURN'];
const MAX_BET = 500;

// Card images come from deckofcardsapi.com. If they can't load (offline, or the test container),
// every card is drawn as text instead. 'unknown' until a probe image loads or fails.
let imageStatus = 'unknown';

/**
 * Load one card image to find out whether card pictures are reachable.
 * @param {() => void} onDone called once the answer is known, so the caller can re-render
 */
export function probeCardImages(onDone) {
  const probe = new Image();
  probe.addEventListener('load', () => { imageStatus = 'ok'; onDone(); });
  probe.addEventListener('error', () => { imageStatus = 'broken'; onDone(); });
  probe.src = CARD_BACK_IMAGE;
}

/**
 * Money with two decimals, because a 3:2 payout on an odd bet is fractional (5 → 7.50).
 * @param {number} amount
 * @returns {string} e.g. '1,007.50'
 */
export function formatChips(amount) {
  return amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function signed(amount) {
  if (amount > 0) return `+${formatChips(amount)}`;
  if (amount < 0) return `−${formatChips(-amount)}`;
  return formatChips(0);
}

/**
 * Read and check the bet box.
 * @param {number} bankroll chips available
 * @returns {{ bet: number|null, error: string }}
 */
export function readBet(bankroll) {
  const text = $('#bet-input').value.trim();
  const bet = Number(text);
  if (text === '' || !Number.isInteger(bet) || bet < 1 || bet > MAX_BET) {
    return { bet: null, error: `Bets are whole numbers from 1 to ${MAX_BET} chips.` };
  }
  if (bet > bankroll) {
    return { bet: null, error: `Your bet (${bet}) is more than your bankroll (${formatChips(bankroll)}).` };
  }
  return { bet, error: '' };
}

// ---- Cards -------------------------------------------------------------------------------

function cardName(card) {
  return `${RANK_NAMES[card.rank] || card.rank} of ${SUIT_NAMES[card.suit] || card.suit}`;
}

function textCard(card) {
  const el = document.createElement('span');
  el.className = 'text-card';
  if (!card) {
    el.classList.add('back');
    el.textContent = '?';
    el.setAttribute('role', 'img');
    el.setAttribute('aria-label', 'Face-down card');
    return el;
  }
  if (card.suit === 'H' || card.suit === 'D') el.classList.add('red');
  el.textContent = `${card.rank}${SUIT_SYMBOLS[card.suit] || ''}`;
  el.setAttribute('role', 'img');
  el.setAttribute('aria-label', cardName(card));
  return el;
}

/** One card: an image when pictures load, otherwise a text card like "K♥". `card` null = face down. */
function cardElement(card) {
  if (imageStatus !== 'ok') return textCard(card);
  const img = document.createElement('img');
  img.width = 80;
  img.src = card ? card.image : CARD_BACK_IMAGE;
  img.alt = card ? cardName(card) : 'Face-down card';
  // If this one image fails anyway, swap it for text so the card is still readable.
  img.addEventListener('error', () => img.replaceWith(textCard(card)));
  return img;
}

function capitalise(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// ---- Render ------------------------------------------------------------------------------

function renderDealer(state) {
  const { cards, holeRevealed } = state.dealer;
  const box = $('#dealer-cards');
  box.replaceChildren(...cards.map((card, i) => cardElement(i === 1 && !holeRevealed ? null : card)));
  let total = '';
  if (cards.length > 0) {
    total = holeRevealed ? capitalise(describeTotal(cards)) : `showing ${chartRank(cards[0].rank)}`;
  }
  $('#dealer-total').textContent = total;
}

function resultText(hand) {
  const busted = describeTotal(hand.cards, hand.fromSplit).startsWith('bust');
  const label = hand.result === 'lose' && busted ? 'Bust' : RESULT_LABELS[hand.result];
  return `${label} ${signed(hand.net)}`;
}

function handElement(hand, index, state) {
  const el = document.createElement('div');
  el.className = 'hand';
  const isActive = state.phase === 'PLAYER_TURN' && index === state.activeHand;
  if (isActive) el.classList.add('active');
  if (hand.result) el.dataset.result = hand.result;
  el.setAttribute('aria-label', `Hand ${index + 1}${isActive ? ' (playing now)' : ''}`);

  const cards = document.createElement('div');
  cards.className = 'cards';
  cards.replaceChildren(...hand.cards.map(cardElement));

  const info = document.createElement('p');
  info.className = 'hand-info';
  // A fresh split hand waits for its second card until play reaches it (casino order).
  const total = hand.cards.length === 1 ? 'Waiting for a card' : capitalise(describeTotal(hand.cards, hand.fromSplit));
  const parts = [total, `bet ${formatChips(hand.bet)}`];
  if (hand.doubled) parts.push('doubled');
  info.textContent = parts.join(' · ');
  if (hand.result) {
    const badge = document.createElement('span');
    badge.className = 'hand-result';
    badge.textContent = resultText(hand);
    info.append(' ', badge);
  }
  el.append(cards, info);
  return el;
}

function renderStatus(view) {
  const { state } = view;
  const onTable = IN_ROUND.includes(state.phase) ? state.hands.reduce((sum, h) => sum + h.bet, 0) : 0;
  // While a round is on, the stakes have left your pile: show what is still in front of you.
  $('#bankroll').textContent = formatChips(state.bankroll - onTable);
  $('#on-table').textContent = onTable > 0 ? `(${formatChips(onTable)} on the table)` : '';
  $('#shoe-status').textContent = `${view.shoe.remaining} cards left · reshuffle below ${view.shoe.cutCard}`;
  $('#source-status').textContent = view.shoe.sourceLabel;
}

function renderControls(view) {
  const { state, legal, busy } = view;
  for (const button of document.querySelectorAll('[data-action]')) {
    const action = button.dataset.action;
    button.disabled = busy || !legal.includes(action);
    if (action === 'surrender') button.hidden = !state.rules.surrender;
  }
  const canBet = (state.phase === 'BETTING' || state.phase === 'ROUND_OVER') && !busy;
  const { bet, error } = readBet(state.bankroll);
  $('#deal-btn').disabled = !canBet || bet === null;
  $('#bet-input').disabled = !canBet;
  $('#bet-help').textContent = canBet ? error : '';
  $('#reset-btn').hidden = !(canBet && state.bankroll < 1);
  $('#hint-btn').disabled = busy || legal.length === 0;
  $('#hint-text').textContent = view.hint || '';
}

function signedNumber(value, digits) {
  const text = Math.abs(value).toFixed(digits);
  if (Number(text) === 0) return (0).toFixed(digits);
  return value > 0 ? `+${text}` : `−${text}`;
}

function renderCount(view) {
  const { count } = view;
  $('#count-panel').hidden = !view.countVisible;
  const toggle = $('#count-toggle');
  toggle.textContent = view.countVisible ? 'Hide count' : 'Show count';
  toggle.setAttribute('aria-expanded', String(view.countVisible));
  $('#running-count').textContent = signedNumber(count.running, 0);
  $('#true-count').textContent = signedNumber(count.trueCount, 1);
  $('#decks-left').textContent = count.decksLeft.toFixed(1);
  $('#ramp-bet').textContent = count.rampBet === null ? '–' : `${count.rampBet} chips (TC ${signedNumber(count.tcFloor, 0)})`;
}

/**
 * Rebuild the Play section from the view model. Safe to call as often as you like.
 * @param {{
 *   state: object, legal: string[], busy: boolean, hint: string|null, message: string,
 *   sourceNotice?: string, messageTone?: ''|'win'|'lose', countVisible: boolean,
 *   count: { running: number, trueCount: number, tcFloor: number, decksLeft: number, rampBet: number|null },
 *   shoe: { remaining: number, cutCard: number, sourceLabel: string }
 * }} view
 */
export function renderTable(view) {
  const { state } = view;
  $('#table').dataset.phase = state.phase;
  renderStatus(view);
  renderDealer(state);
  $('#player-hands').replaceChildren(...state.hands.map((hand, i) => handElement(hand, i, state)));
  // The source notice is never cleared by a deal; it is hidden only when there is nothing to say.
  const notice = $('#source-notice');
  notice.textContent = view.sourceNotice || '';
  notice.hidden = !view.sourceNotice;
  const message = $('#message');
  message.textContent = view.message || '';
  message.className = `message ${view.messageTone || ''}`.trim();
  renderControls(view);
  renderCount(view);
}

/**
 * Connect the Play controls to handlers. The handlers decide what happens; this only listens.
 * @param {{ onDeal: (bet: number) => void, onAction: (action: string) => void, onHint: () => void,
 *           onToggleCount: () => void, onBetChange: () => void, onReset: () => void }} handlers
 * @param {() => number} getBankroll current bankroll, to validate the bet box
 */
export function bindTableControls(handlers, getBankroll) {
  const deal = () => {
    const { bet } = readBet(getBankroll());
    if (bet !== null && !$('#deal-btn').disabled) handlers.onDeal(bet);
  };
  $('#deal-btn').addEventListener('click', deal);
  $('#bet-input').addEventListener('keydown', (event) => {
    if (event.key === 'Enter') deal();
  });
  $('#bet-input').addEventListener('input', () => handlers.onBetChange());
  for (const button of document.querySelectorAll('[data-action]')) {
    button.addEventListener('click', () => handlers.onAction(button.dataset.action));
  }
  $('#hint-btn').addEventListener('click', () => handlers.onHint());
  $('#count-toggle').addEventListener('click', () => handlers.onToggleCount());
  $('#reset-btn').addEventListener('click', () => handlers.onReset());
}
