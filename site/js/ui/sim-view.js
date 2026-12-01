/**
 * sim-view.js: the Simulator section's form, progress bar and results table.
 *
 * Like table-view.js it holds no logic: it reads the form, shows progress and prints the numbers
 * the simulator worker sends back.
 */

const $ = (selector) => document.querySelector(selector);

const MIN_HANDS = 10_000;
const MAX_HANDS = 10_000_000;

const whole = (n) => Math.round(n).toLocaleString('en-US');
const minus = (text) => text.replace(/^-/, '−'); // a real minus sign reads better than a hyphen

/** A fraction as a percentage: −0.0043 → '−0.43%'. */
function percent(fraction, digits = 2) {
  return minus(`${(fraction * 100).toFixed(digits)}%`);
}

function units(n, digits = 2) {
  return minus(n.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits }));
}

function fillSelect(select, options, chosen) {
  select.replaceChildren(...Object.entries(options).map(([value, label]) => {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = label;
    option.selected = value === chosen;
    return option;
  }));
}

/**
 * Fill the four pickers from the strategy and betting registries.
 * A defaults to Basic + Flat, B to Basic + Hi-Lo ramp (the "does counting work?" question).
 * @param {Record<string,string>} plays   name → label
 * @param {Record<string,string>} bettings name → label
 */
export function fillSimOptions(plays, bettings) {
  fillSelect($('#sim-a-play'), plays, 'basic');
  fillSelect($('#sim-a-betting'), bettings, 'flat');
  fillSelect($('#sim-b-play'), plays, 'basic');
  fillSelect($('#sim-b-betting'), bettings, 'hilo-ramp');
}

/**
 * Read the form and check it.
 * @returns {{ hands: number, seed: number, a: { play: string, betting: string },
 *             b: { play: string, betting: string }, error: string }}
 */
export function readSimForm() {
  const hands = Number($('#sim-hands').value);
  const seed = Number($('#sim-seed').value);
  let error = '';
  if (!Number.isInteger(hands) || hands < MIN_HANDS || hands > MAX_HANDS) {
    error = `Hands must be a whole number from ${whole(MIN_HANDS)} to ${whole(MAX_HANDS)}.`;
  } else if ($('#sim-seed').value.trim() === '' || !Number.isInteger(seed) || seed < 0 || seed > 4294967295) {
    error = 'Seed must be a whole number from 0 to 4,294,967,295.';
  }
  return {
    hands,
    seed,
    a: { play: $('#sim-a-play').value, betting: $('#sim-a-betting').value },
    b: { play: $('#sim-b-play').value, betting: $('#sim-b-betting').value },
    error,
  };
}

/**
 * Show whether a run is going: Run is disabled while running, Cancel only shows then.
 * Run is also disabled when the form has an error.
 * @param {boolean} running
 */
export function renderSimState(running) {
  const { error } = readSimForm();
  $('#sim-run').disabled = running || error !== '';
  $('#sim-cancel').hidden = !running;
  $('#sim-help').textContent = error;
}

/**
 * Connect the form. `onRun` receives the checked settings; `onCancel` stops a run.
 * @param {{ onRun: (cfg: object) => void, onCancel: () => void, onChange: () => void }} handlers
 */
export function bindSimControls({ onRun, onCancel, onChange }) {
  $('#sim-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const cfg = readSimForm();
    if (cfg.error === '' && !$('#sim-run').disabled) {
      const { error, ...settings } = cfg;
      onRun(settings);
    }
  });
  $('#sim-form').addEventListener('input', () => onChange());
  $('#sim-cancel').addEventListener('click', () => onCancel());
}

/**
 * Update the progress bar and its "312,000 / 1,000,000" label.
 * @param {{ done: number, total: number }} progress
 */
export function renderSimProgress({ done, total }) {
  const bar = $('#sim-progress');
  bar.max = total;
  bar.value = done;
  $('#sim-progress-label').textContent = total > 0 ? `${whole(done)} / ${whole(total)} hands` : '';
}

/** Show a short status line (e.g. "Cancelled." or an error) under the progress bar. */
export function renderSimMessage(text) {
  $('#sim-progress-label').textContent = text;
}

// ---- Results table ------------------------------------------------------------------------

function row(label, a, b) {
  const tr = document.createElement('tr');
  for (const [i, text] of [label, a, b].entries()) {
    const cell = document.createElement(i === 0 ? 'th' : 'td');
    if (i === 0) cell.scope = 'row';
    cell.textContent = text;
    tr.append(cell);
  }
  return tr;
}

const METRICS = [
  ['Hands played', (r) => whole(r.hands)],
  ['Seed', (r) => String(r.seed)],
  ['EV per unit bet (house edge)', (r) => `${percent(r.evPerInitialBet)} ± ${percent(r.margin95PerInitialBet)}`],
  ['EV per hand (units)', (r) => `${percent(r.evPerHand)} ± ${percent(r.margin95PerHand)}`],
  ['SD per hand (units)', (r) => r.sdPerHand.toFixed(3)],
  ['Net result (units)', (r) => units(r.net)],
  ['Total of initial bets (units)', (r) => whole(r.totalInitialBet)],
  ['Total wagered incl. doubles and splits', (r) => whole(r.totalWagered)],
  ['Average initial bet (units)', (r) => r.avgInitialBet.toFixed(2)],
  ['Rounds won / pushed / lost', (r) => [r.wins, r.pushes, r.losses].map((x) => percent(x / r.hands, 1)).join(' / ')],
  ['Player blackjacks', (r) => percent(r.blackjacks / r.hands)],
  ['Largest drawdown (units)', (r) => units(r.maxDrawdown, 1)],
  ['Sessions ruined (1,000-unit bankroll)', (r) => `${whole(r.ruinedSessions)} of ${whole(r.sessions)} (${percent(r.ruinedSessions / r.sessions, 1)})`],
  ['Martingale table-max hits', (r) => whole(r.tableMaxHits)],
];

function resultsTable(result, labels) {
  const table = document.createElement('table');
  const caption = document.createElement('caption');
  caption.textContent = 'Results (95% margins after ±)';
  const head = document.createElement('thead');
  head.append(row('', `A: ${labels.a}`, `B: ${labels.b}`));
  const body = document.createElement('tbody');
  for (const [label, show] of METRICS) body.append(row(label, show(result.a), show(result.b)));
  table.append(caption, head, body);
  return table;
}

function verdictBox(diff) {
  const box = document.createElement('div');
  box.className = `verdict${diff.significantPerInitialBet ? ' real' : ''}`;
  const headline = document.createElement('strong');
  headline.textContent = diff.verdict;
  const perHand = document.createElement('p');
  perHand.textContent = `B − A per hand: ${units(diff.evPerHand * 100)} units per 100 hands `
    + `(± ${units(diff.margin95 * 100)}), measured on the same cards round by round.`;
  box.append(headline, perHand);
  return box;
}

function helpText() {
  const p = document.createElement('p');
  p.className = 'help';
  p.textContent = 'How to read this: "EV per unit bet" is the average result for every unit you put out '
    + 'at the start of a round (−0.42% means you lose 42 cents per $100 bet on average). The "±" is the '
    + '95% margin: the true value is very likely inside that range. A difference only counts as real '
    + 'when its whole range is on one side of zero.';
  return p;
}

/**
 * Print a finished comparison: one table for both techniques, then B − A and the verdict.
 * @param {{ a: object, b: object, diff: object }} result compareStrategies() output
 * @param {{ a: string, b: string }} labels human names of the two techniques
 */
export function renderSimResult(result, labels = {
  a: `${result.a.play} + ${result.a.betting}`, b: `${result.b.play} + ${result.b.betting}`,
}) {
  $('#sim-results').replaceChildren(resultsTable(result, labels), verdictBox(result.diff), helpText());
}
