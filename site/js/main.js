/**
 * main.js: wires the page together (Docs/architecture.md §8).
 *
 * This is the only file that knows the UI, the engine and the card sources at the same time.
 * Pattern for every click: draw cards (async) → pass them to a pure engine transition → render.
 */

import { LAB_RULES, cutCardRemaining, needsReshuffle } from './engine/rules.js';
import { flooredTrueCount, trueCount } from './engine/count.js';
import { hiLoBet, BETTING_SYSTEMS } from './engine/betting.js';
import { PLAY_STRATEGIES, strategyHint } from './engine/strategy.js';
import {
  CARDS_NEEDED, applyAction, applyDealerCard, applyPlayerCard, createGame, dealerNeedsCard,
  legalActions, playerNeedsCard, resetCount, settleRound, startRound,
} from './engine/round.js';
import { pickCardSource } from './cards/select-card-source.js';
import { bindTableControls, formatChips, probeCardImages, readBet, renderTable } from './ui/table-view.js';
import {
  bindSimControls, fillSimOptions, renderSimMessage, renderSimProgress, renderSimResult,
  renderSimState,
} from './ui/sim-view.js';

const STARTING_BANKROLL = 1000;
const rules = LAB_RULES;
const forcedLocal = new URLSearchParams(location.search).get('source') === 'local';

let state = createGame(rules, STARTING_BANKROLL);
let busy = false;
let hint = null;
// The card-source notice stays on screen for the whole session (US-9), so the player always knows
// they are on local cards. It lives apart from `message`, which is cleared at every deal.
let sourceNotice = forcedLocal ? 'Using local cards (?source=local).' : '';
let message = '';
let messageTone = '';
let countVisible = true;
let seenShuffles = 0;

const source = pickCardSource({
  search: location.search,
  deckCount: rules.decks,
  onSwitch: (reason) => {
    sourceNotice = 'Card API unavailable: using local cards.';
    // The details only matter once, so they go in the per-round message.
    message = `Reason: ${reason}. The count was reset to 0.`;
    messageTone = '';
  },
});

// ---- Play: helpers ------------------------------------------------------------------------

function sourceLabel() {
  if (source.kind === 'api') return 'Cards: Deck of Cards API';
  return source.seed === undefined ? 'Cards: local shoe' : `Cards: local shoe (seed ${source.seed})`;
}

/** The numbers for the count panel. The face-down hole card is never in state.runningCount. */
function countView() {
  const remaining = source.remaining();
  const running = state.runningCount;
  const tcFloor = flooredTrueCount(running, remaining);
  const { bet } = readBet(Infinity); // the ramp multiplies whatever is typed in the bet box
  return {
    running,
    trueCount: trueCount(running, remaining),
    tcFloor,
    decksLeft: remaining / 52,
    rampBet: bet === null ? null : hiLoBet(tcFloor) * bet,
  };
}

function render() {
  renderTable({
    state,
    legal: busy ? [] : legalActions(state),
    busy,
    hint,
    sourceNotice,
    message,
    messageTone,
    countVisible,
    count: countView(),
    shoe: { remaining: source.remaining(), cutCard: cutCardRemaining(rules), sourceLabel: sourceLabel() },
  });
}

/** If the card source started a new shoe (cut card, expired deck, fallback), reset the count. */
function syncShuffles() {
  if (source.shuffles() !== seenShuffles) {
    state = resetCount(state);
    seenShuffles = source.shuffles();
  }
}

async function drawCards(n) {
  const cards = await source.draw(n);
  syncShuffles(); // before the new cards are applied, so a fresh shoe's count starts at 0
  return cards;
}

/** Deal split-hand cards, then let the dealer draw, then settle. Renders as the dealer draws. */
async function continueRound() {
  while (playerNeedsCard(state)) state = applyPlayerCard(state, (await drawCards(1))[0]);
  while (dealerNeedsCard(state)) {
    state = applyDealerCard(state, (await drawCards(1))[0]);
    render();
  }
  if (state.phase === 'DEALER_TURN') state = settleRound(state);
}

function roundSummary() {
  const net = state.roundNet;
  messageTone = net > 0 ? 'win' : net < 0 ? 'lose' : '';
  const outcome = net > 0 ? `You won ${formatChips(net)} chips.`
    : net < 0 ? `You lost ${formatChips(-net)} chips.` : 'Push: your stake comes back.';
  const out = state.bankroll < 1 ? ' Out of chips. Press "Reset bankroll" to start again.' : '';
  return `${outcome}${out}`;
}

/** Run an async step with the buttons locked; any error becomes a friendly message. */
async function guarded(work) {
  busy = true;
  render();
  try {
    await work();
  } catch (error) {
    message = `Something went wrong: ${error.message}. If the table looks stuck, reload the page.`;
    messageTone = 'lose';
  } finally {
    busy = false;
    render();
  }
}

// ---- Play: handlers -----------------------------------------------------------------------

function onDeal(bet) {
  return guarded(async () => {
    hint = null;
    message = '';
    messageTone = '';
    if (needsReshuffle(source.remaining(), rules)) {
      await source.shuffle();
      syncShuffles();
      message = 'Cut card reached: shoe reshuffled, count reset to 0.';
    }
    state = startRound(state, bet, await drawCards(4));
    await continueRound();
    if (state.phase === 'ROUND_OVER') message = `${message ? `${message} ` : ''}${roundSummary()}`;
  });
}

function onAction(action) {
  return guarded(async () => {
    state = applyAction(state, action, await drawCards(CARDS_NEEDED[action]));
    hint = null;
    await continueRound();
    if (state.phase === 'ROUND_OVER') message = roundSummary();
  });
}

function onHint() {
  const legal = legalActions(state);
  if (legal.length === 0) return;
  const hand = state.hands[state.activeHand];
  hint = strategyHint(hand.cards, state.dealer.cards[0].rank, rules, legal).text;
  render();
}

function onToggleCount() {
  countVisible = !countVisible;
  render();
}

function onReset() {
  state = { ...state, bankroll: STARTING_BANKROLL };
  message = 'Bankroll reset to 1,000 chips.';
  messageTone = '';
  render();
}

// ---- Tabs ---------------------------------------------------------------------------------

function showTab(name) {
  for (const tab of ['play', 'sim']) {
    const selected = tab === name;
    document.getElementById(`tab-${tab}`).setAttribute('aria-selected', String(selected));
    document.getElementById(tab).hidden = !selected;
  }
}

// ---- Simulator ----------------------------------------------------------------------------

let worker = null;
let lastRunId = 0;
let running = false;
let runLabels = { a: '', b: '' };

const labelOf = (cfg) => `${PLAY_STRATEGIES[cfg.play].label} + ${BETTING_SYSTEMS[cfg.betting].label}`;

function onWorkerMessage(event) {
  const data = event.data;
  if (data.runId !== lastRunId) return; // a message from an older, replaced run
  if (data.type === 'progress') {
    renderSimProgress(data);
  } else if (data.type === 'result') {
    running = false;
    renderSimResult(data.result, runLabels);
    renderSimState(running);
  } else if (data.type === 'error') {
    running = false;
    renderSimMessage(`The simulation stopped: ${data.message}`);
    renderSimState(running);
  }
}

function startWorker() {
  worker = new Worker(new URL('./sim/sim-worker.js', import.meta.url), { type: 'module' });
  worker.addEventListener('message', onWorkerMessage);
  worker.addEventListener('error', (event) => {
    running = false;
    renderSimMessage(`The simulator could not start: ${event.message || 'unknown error'}`);
    renderSimState(running);
  });
}

function onRun(cfg) {
  if (!worker) startWorker();
  lastRunId += 1;
  running = true;
  runLabels = { a: labelOf(cfg.a), b: labelOf(cfg.b) };
  renderSimProgress({ done: 0, total: cfg.hands });
  renderSimState(running);
  worker.postMessage({ type: 'run', runId: lastRunId, rules: { ...rules }, ...cfg });
}

/** Stop a run: the only way to stop a busy worker is to end it and start a new one later. */
function onCancel() {
  if (!running) return;
  worker.terminate();
  worker = null;
  lastRunId += 1;
  running = false;
  renderSimProgress({ done: 0, total: 0 });
  renderSimMessage('Cancelled.');
  renderSimState(running);
}

// ---- Start-up -----------------------------------------------------------------------------

function nameToLabel(registry) {
  return Object.fromEntries(Object.entries(registry).map(([name, entry]) => [name, entry.label]));
}

async function start() {
  document.getElementById('tab-play').addEventListener('click', () => showTab('play'));
  document.getElementById('tab-sim').addEventListener('click', () => showTab('sim'));
  bindTableControls(
    { onDeal, onAction, onHint, onToggleCount, onBetChange: render, onReset },
    () => state.bankroll,
  );
  fillSimOptions(nameToLabel(PLAY_STRATEGIES), nameToLabel(BETTING_SYSTEMS));
  bindSimControls({ onRun, onCancel, onChange: () => renderSimState(running) });
  renderSimState(running);
  probeCardImages(render);

  await guarded(async () => {
    await source.shuffle();
    syncShuffles();
  });
}

start();
