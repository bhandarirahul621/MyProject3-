import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickCardSource, withFallback } from '../site/js/cards/select-card-source.js';
import { createLocalCardSource } from '../site/js/cards/local-card-source.js';

/** A primary source that fails on the chosen method. */
function failingSource(failOn) {
  let shuffles = 0;
  return {
    kind: 'api',
    deckCount: 6,
    async shuffle() {
      if (failOn === 'shuffle') throw new Error('API down');
      shuffles += 1;
    },
    async draw() {
      throw new Error('draw failed');
    },
    remaining: () => 312,
    shuffles: () => shuffles,
  };
}

test('?source=local gives the local shoe and never calls fetch', async () => {
  const fetchFn = () => { throw new Error('should not be called'); };
  const source = pickCardSource({ search: '?source=local&seed=42', fetchFn });
  assert.equal(source.kind, 'local');
  await source.shuffle();
  assert.equal(source.remaining(), 312);
});

test('?seed=7 is reproducible across page loads', async () => {
  const one = pickCardSource({ search: '?source=local&seed=7' });
  const two = pickCardSource({ search: '?source=local&seed=7' });
  await one.shuffle();
  await two.shuffle();
  const a = (await one.draw(10)).map((x) => x.code).join();
  const b = (await two.draw(10)).map((x) => x.code).join();
  assert.equal(a, b);
});

test('without the flag, the API is the primary source', () => {
  const source = pickCardSource({ search: '', fetchFn: async () => ({}) });
  assert.equal(source.kind, 'api');
});

test('a failing shuffle switches to the fallback for good and calls onSwitch', async () => {
  const reasons = [];
  const fallback = createLocalCardSource({ seed: 1 });
  const source = withFallback(failingSource('shuffle'), fallback, { onSwitch: (r) => reasons.push(r) });
  assert.equal(source.kind, 'api');
  await source.shuffle();
  assert.equal(source.kind, 'local');
  assert.deepEqual(reasons, ['API down']);
  assert.equal(source.remaining(), 312);
  assert.equal(source.shuffles(), 1, 'the switch shows up as a shuffle');
});

test('a failing draw completes on a freshly shuffled fallback', async () => {
  const reasons = [];
  const source = withFallback(failingSource('draw'), createLocalCardSource({ seed: 1 }), {
    onSwitch: (r) => reasons.push(r),
  });
  await source.shuffle();
  assert.equal(source.shuffles(), 1);
  const drawn = await source.draw(4);
  assert.equal(drawn.length, 4);
  assert.equal(source.kind, 'local');
  assert.equal(source.remaining(), 308);
  assert.equal(source.shuffles(), 2, 'shuffles increased, so the page resets the count');
  assert.deepEqual(reasons, ['draw failed']);
});

test('end to end: an unreachable API falls back to the local shoe', async () => {
  const fetchFn = async () => { throw new TypeError('Failed to fetch'); };
  let switched = '';
  const source = pickCardSource({ search: '?seed=5', fetchFn, onSwitch: (r) => { switched = r; } });
  // The real API source retries once after 500 ms; that's fine for one test.
  await source.shuffle();
  assert.equal(source.kind, 'local');
  assert.match(switched, /unreachable/);
});
