/**
 * sim-worker.js: runs the simulator off the page's main thread, so the page stays clickable.
 *
 * Protocol (plain objects only, Docs/architecture.md §6.2):
 *   page → worker  { type: 'run', runId, rules, hands, seed, a: { play, betting }, b: { play, betting } }
 *   worker → page  { type: 'progress', runId, done, total }
 *                  { type: 'result', runId, result }
 *                  { type: 'error', runId, message }
 * To cancel, the page terminates this worker and starts a new one.
 */

import { compareStrategies } from './simulator.js';

self.onmessage = (event) => {
  const message = event.data || {};
  const { runId } = message;
  if (message.type !== 'run') {
    self.postMessage({ type: 'error', runId, message: `Unknown message type "${message.type}"` });
    return;
  }
  // Catch everything: a worker that dies silently would leave the page waiting forever.
  try {
    const result = compareStrategies({
      rules: message.rules,
      hands: message.hands,
      seed: message.seed,
      a: message.a,
      b: message.b,
      onProgress: ({ done, total }) => self.postMessage({ type: 'progress', runId, done, total }),
    });
    self.postMessage({ type: 'result', runId, result });
  } catch (error) {
    self.postMessage({ type: 'error', runId, message: error.message || String(error) });
  }
};
