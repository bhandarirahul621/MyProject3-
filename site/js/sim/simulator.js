/**
 * simulator.js: plays many rounds quickly on a seeded local shoe and measures the results.
 *
 * It reuses the engine's pure transitions, so the simulator plays exactly the same rules as
 * the page. Strategies and betting systems are chosen by NAME (see PLAY_STRATEGIES and
 * BETTING_SYSTEMS) because only plain data can be posted to a Web Worker.
 * Sessions, ruin and Martingale follow Docs/blackjack/counting-and-betting.md §7;
 * the statistics follow Docs/blackjack/expected-results.md §1.
 */

import { LAB_RULES, needsReshuffle } from '../engine/rules.js';
import { flooredTrueCount, trueCount } from '../engine/count.js';
import { PLAY_STRATEGIES } from '../engine/strategy.js';
import { isBlackjack } from '../engine/hand.js';
import { BETTING_SYSTEMS } from '../engine/betting.js';
import {
  CARDS_NEEDED, applyAction, applyDealerCard, applyPlayerCard, createGame, dealerNeedsCard,
  legalActions, playerNeedsCard, resetCount, settleRound, startRound,
} from '../engine/round.js';
import { createLocalShoe } from '../cards/local-card-source.js';

const Z95 = 1.96; // 95% of a normal distribution lies within ±1.96 standard deviations

/**
 * Play one full round on a synchronous shoe.
 * @param {object} state GameState in 'BETTING' or 'ROUND_OVER'
 * @param {import('../cards/card-source.js').SyncShoe} shoe
 * @param {Function} decide a play strategy (playerCards, dealerUpRank, rules, legal, ctx) → action
 * @param {number} bet initial bet in units
 * @returns {object} the GameState in 'ROUND_OVER'
 */
export function playRound(state, shoe, decide, bet) {
  let current = startRound(state, bet, shoe.draw(4));
  while (current.phase === 'PLAYER_TURN') {
    if (playerNeedsCard(current)) {
      current = applyPlayerCard(current, shoe.draw(1)[0]);
      continue;
    }
    const hand = current.hands[current.activeHand];
    const legal = legalActions(current);
    const ctx = { trueCount: trueCount(current.runningCount, shoe.remaining()) };
    const action = decide(hand.cards, current.dealer.cards[0].rank, current.rules, legal, ctx);
    current = applyAction(current, action, shoe.draw(CARDS_NEEDED[action]));
  }
  while (dealerNeedsCard(current)) current = applyDealerCard(current, shoe.draw(1)[0]);
  if (current.phase === 'DEALER_TURN') current = settleRound(current);
  return current;
}

function lookUp(registry, name, kind) {
  const entry = registry[name];
  if (!entry) throw new Error(`Unknown ${kind} "${name}" (choose from: ${Object.keys(registry).join(', ')})`);
  return entry;
}

/** Running totals for one technique. Kept as plain sums so a million rounds cost no memory. */
function createAccumulator() {
  return {
    hands: 0, net: 0, netSq: 0, totalInitialBet: 0, betSq: 0, netTimesBet: 0, totalWagered: 0,
    wins: 0, losses: 0, pushes: 0, blackjacks: 0, bothBlackjacks: 0, tableMaxHits: 0, roundsAtTcFloor2Plus: 0,
    cumulative: 0, peak: 0, maxDrawdown: 0,
  };
}

function recordRound(acc, state, bet, tcFloor) {
  const net = state.roundNet;
  acc.hands += 1;
  acc.net += net;
  acc.netSq += net * net;
  acc.totalInitialBet += bet;
  acc.betSq += bet * bet;
  acc.netTimesBet += net * bet;
  for (const hand of state.hands) acc.totalWagered += hand.bet;
  if (net > 0) acc.wins += 1;
  else if (net < 0) acc.losses += 1;
  else acc.pushes += 1;
  // Vic counts every round where the PLAYER was dealt a natural, including natural-vs-natural
  // pushes (expected-results.md #13, reference 4.75%). A split hand can never be a natural.
  const first = state.hands[0];
  if (isBlackjack(first.cards, first.fromSplit)) {
    acc.blackjacks += 1;
    if (isBlackjack(state.dealer.cards)) acc.bothBlackjacks += 1; // reference #14: 0.22%
  }
  if (tcFloor >= 2) acc.roundsAtTcFloor2Plus += 1;
  // Drawdown: how far cumulative net has fallen below its best point so far.
  acc.cumulative += net;
  if (acc.cumulative > acc.peak) acc.peak = acc.cumulative;
  if (acc.peak - acc.cumulative > acc.maxDrawdown) acc.maxDrawdown = acc.peak - acc.cumulative;
}

/** Sample variance from sums: (Σx² − n·mean²) / (n − 1). Never below 0 (float rounding). */
function sampleVariance(sum, sumSq, n) {
  if (n < 2) return 0;
  const mean = sum / n;
  return Math.max(0, (sumSq - n * mean * mean) / (n - 1));
}

/**
 * Margin for EV per initial unit with variable bets: Vic's ratio estimator
 * (expected-results.md §1): 1.96 × sqrt(Σ(net − R·bet)² / (n−1)) / (mean bet × √n).
 * Σ(net − R·bet)² is expanded into sums we already keep.
 */
function ratioMargin(acc, ratio) {
  const n = acc.hands;
  if (n < 2) return 0;
  const sumSq = acc.netSq - 2 * ratio * acc.netTimesBet + ratio * ratio * acc.betSq;
  const sd = Math.sqrt(Math.max(0, sumSq) / (n - 1));
  return (Z95 * sd) / ((acc.totalInitialBet / n) * Math.sqrt(n));
}

/**
 * Create one technique's simulation. Call step() once per round; summary() at any time.
 * @param {{ rules?: object, play?: string, betting?: string, seed?: number,
 *           startingBankroll?: number, sessionRounds?: number }} [options]
 *   startingBankroll: Infinity is test mode (no ruin, doubles and splits always affordable).
 * @returns {{ step: () => number, summary: () => object, lastRound: () => object, sums: () => object }}
 */
export function createSimulation({
  rules = LAB_RULES, play = 'basic', betting = 'flat', seed = 42,
  startingBankroll = 1000, sessionRounds = 1000,
} = {}) {
  const { decide } = lookUp(PLAY_STRATEGIES, play, 'play strategy');
  const system = lookUp(BETTING_SYSTEMS, betting, 'betting system');
  const shoe = createLocalShoe({ deckCount: rules.decks, seed });
  shoe.shuffle();

  let state = createGame(rules, startingBankroll);
  let bState = system.initialState;
  const acc = createAccumulator();
  const sessions = { count: 0, ruined: 0, netSum: 0, worst: Infinity, rounds: 0, net: 0 };
  let last = { bet: 0, net: 0, tcFloor: 0 };

  /** Record the session that just ended and start a fresh one. The shoe and count carry on. */
  function endSession(ruined) {
    sessions.count += 1;
    if (ruined) sessions.ruined += 1;
    sessions.netSum += sessions.net;
    if (sessions.net < sessions.worst) sessions.worst = sessions.net;
    sessions.rounds = 0;
    sessions.net = 0;
    state = { ...state, bankroll: startingBankroll };
    bState = system.initialState;
  }

  function step() {
    if (needsReshuffle(shoe.remaining(), rules)) {
      shoe.shuffle();
      state = resetCount(state);
    }
    if (sessions.rounds >= sessionRounds) endSession(false);

    const tcFloor = flooredTrueCount(state.runningCount, shoe.remaining());
    let bet = system.nextBet(bState, { tcFloor });
    if (state.bankroll < bet) {
      endSession(true);
      bet = system.nextBet(bState, { tcFloor });
    }

    state = playRound(state, shoe, decide, bet);
    const net = state.roundNet;
    recordRound(acc, state, bet, tcFloor);
    sessions.rounds += 1;
    sessions.net += net;
    bState = system.afterRound(bState, net, bet);
    if (bState.hitTableMax) acc.tableMaxHits += 1;
    last = { bet, net, tcFloor };
    return net;
  }

  function summary() {
    const n = acc.hands;
    // The last, possibly partial, session counts too (without changing the live state).
    const partial = sessions.rounds > 0;
    const sessionCount = sessions.count + (partial ? 1 : 0);
    const sessionNetSum = sessions.netSum + (partial ? sessions.net : 0);
    const worst = partial ? Math.min(sessions.worst, sessions.net) : sessions.worst;

    const evPerHand = n ? acc.net / n : 0;
    const sdPerHand = Math.sqrt(sampleVariance(acc.net, acc.netSq, n));
    const evPerInitialBet = acc.totalInitialBet ? acc.net / acc.totalInitialBet : 0;
    return {
      play, betting, seed, hands: n,
      totalInitialBet: acc.totalInitialBet,
      totalWagered: acc.totalWagered,
      net: acc.net,
      avgInitialBet: n ? acc.totalInitialBet / n : 0,
      evPerHand,
      sdPerHand,
      margin95PerHand: n ? (Z95 * sdPerHand) / Math.sqrt(n) : 0,
      evPerInitialBet,
      margin95PerInitialBet: ratioMargin(acc, evPerInitialBet),
      evPerWagered: acc.totalWagered ? acc.net / acc.totalWagered : 0,
      wins: acc.wins, losses: acc.losses, pushes: acc.pushes,
      blackjacks: acc.blackjacks,
      bothBlackjacks: acc.bothBlackjacks,
      maxDrawdown: acc.maxDrawdown,
      tableMaxHits: acc.tableMaxHits,
      roundsAtTcFloor2Plus: acc.roundsAtTcFloor2Plus,
      sessions: sessionCount,
      ruinedSessions: sessions.ruined,
      avgSessionNet: sessionCount ? sessionNetSum / sessionCount : 0,
      worstSessionNet: sessionCount ? worst : 0,
    };
  }

  /** The bet, net and betting true count of the last round (used by the paired comparison). */
  const lastRound = () => last;

  /** The raw sums behind the per-unit margin (used by the paired comparison). */
  const sums = () => ({ netSq: acc.netSq, netTimesBet: acc.netTimesBet, betSq: acc.betSq });

  return { step, summary, lastRound, sums };
}

/** Sums of products between A's and B's rounds, for the paired per-unit comparison. */
function createPairAccumulator() {
  return { d: 0, dSq: 0, netANetB: 0, netABetB: 0, betANetB: 0, betABetB: 0 };
}

function recordPair(pair, a, b) {
  const d = b.net - a.net;
  pair.d += d;
  pair.dSq += d * d;
  pair.netANetB += a.net * b.net;
  pair.netABetB += a.net * b.bet;
  pair.betANetB += a.bet * b.net;
  pair.betABetB += a.bet * b.bet;
}

/**
 * Paired margin for (EV per initial unit of B) − (EV per initial unit of A), by the delta method:
 * each round contributes u_i = (netB − R_B·betB)/meanBetB − (netA − R_A·betA)/meanBetA,
 * and the margin is 1.96 × sqrt(Σu² / (n−1)) / √n. Σu² is expanded into running sums.
 */
function pairedRatioMargin(pair, a, b, sumsA, sumsB) {
  const n = a.hands;
  if (n < 2) return 0;
  const ra = a.evPerInitialBet;
  const rb = b.evPerInitialBet;
  const ma = a.avgInitialBet;
  const mb = b.avgInitialBet;
  const sumSqA = sumsA.netSq - 2 * ra * sumsA.netTimesBet + ra * ra * sumsA.betSq;
  const sumSqB = sumsB.netSq - 2 * rb * sumsB.netTimesBet + rb * rb * sumsB.betSq;
  const cross = pair.netANetB - rb * pair.netABetB - ra * pair.betANetB + ra * rb * pair.betABetB;
  const sumU2 = sumSqB / (mb * mb) + sumSqA / (ma * ma) - (2 * cross) / (ma * mb);
  return (Z95 * Math.sqrt(Math.max(0, sumU2) / (n - 1))) / Math.sqrt(n);
}

/**
 * Plain-language verdict on EV per initial unit (Priya's US-11 wording).
 * @returns {string}
 */
function verdictText(diffPerUnit, margin) {
  const pct = (x) => `${(x * 100).toFixed(2)}%`.replace(/^-/, '−'); // a real minus sign
  if (diffPerUnit - margin > 0) {
    return `B is better: it earned ${pct(diffPerUnit)} more per unit bet than A (± ${pct(margin)}). `
      + 'This difference is real (95% confidence).';
  }
  if (diffPerUnit + margin < 0) {
    return `A is better: it earned ${pct(-diffPerUnit)} more per unit bet than B (± ${pct(margin)}). `
      + 'This difference is real (95% confidence).';
  }
  return `No proven difference: B − A is ${pct(diffPerUnit)} per unit bet (± ${pct(margin)}), `
    + 'which could be luck at this sample size.';
}

/**
 * Run techniques A and B on the SAME seed (identical shoe order), round by round in lockstep.
 * Pairing the rounds cancels most of the luck, so differences are measured far more precisely.
 * @param {object} [options] see Docs/architecture.md §6.1
 * @returns {{ a: object, b: object, diff: object }}
 *   diff.evPerHand / sdPerHand / margin95 / significant: the per-round difference in units (B − A).
 *   diff.evPerInitialBet / margin95PerInitialBet / significantPerInitialBet / verdict: per initial unit.
 */
export function compareStrategies({
  rules = LAB_RULES, hands = 1_000_000, seed = 42, startingBankroll = 1000, sessionRounds = 1000,
  a = { play: 'basic', betting: 'flat' }, b = { play: 'basic', betting: 'hilo-ramp' },
  onProgress = () => {}, progressEvery = 50_000,
} = {}) {
  const common = { rules, seed, startingBankroll, sessionRounds };
  const simA = createSimulation({ ...common, ...a });
  const simB = createSimulation({ ...common, ...b });
  const pair = createPairAccumulator();

  for (let done = 1; done <= hands; done += 1) {
    simA.step();
    simB.step();
    const lastA = simA.lastRound();
    const lastB = simB.lastRound();
    recordPair(pair, lastA, lastB);
    if (done % progressEvery === 0 && done !== hands) onProgress({ done, total: hands });
  }
  onProgress({ done: hands, total: hands });

  const resultA = simA.summary();
  const resultB = simB.summary();
  const n = hands;
  const evPerHand = n ? pair.d / n : 0;
  const sdPerHand = Math.sqrt(sampleVariance(pair.d, pair.dSq, n));
  const margin95 = n ? (Z95 * sdPerHand) / Math.sqrt(n) : 0;
  const evPerInitialBet = resultB.evPerInitialBet - resultA.evPerInitialBet;
  const margin95PerInitialBet = pairedRatioMargin(pair, resultA, resultB, simA.sums(), simB.sums());

  return {
    a: resultA,
    b: resultB,
    diff: {
      evPerHand,
      sdPerHand,
      margin95,
      significant: Math.abs(evPerHand) > margin95,
      evPerInitialBet,
      margin95PerInitialBet,
      significantPerInitialBet: Math.abs(evPerInitialBet) > margin95PerInitialBet,
      verdict: verdictText(evPerInitialBet, margin95PerInitialBet),
    },
  };
}
