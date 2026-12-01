import { test } from 'node:test';
import assert from 'node:assert/strict';
import { API_BASE, createApiCardSource } from '../site/js/cards/api-card-source.js';

/**
 * A fake fetch: `handler(path)` returns { status, body } or throws to simulate a network error.
 * Every requested path is recorded so tests can check exactly what was asked for.
 */
function fakeFetch(handler) {
  const calls = [];
  const fetchFn = async (url) => {
    const path = url.replace(`${API_BASE}/`, '');
    calls.push(path);
    const { status = 200, body } = handler(path, calls.length);
    return { status, json: async () => body };
  };
  return { fetchFn, calls };
}

const apiCard = (code, value) => ({ code, value, suit: 'X', image: `https://img/${code}.png` });

/** A happy fake API with one deck "d1" that deals fixed cards. */
function happyApi(extra = () => null) {
  let remaining = 312;
  return fakeFetch((path, n) => {
    const override = extra(path, n);
    if (override) return override;
    if (path.startsWith('new/shuffle/')) { remaining = 312; return { body: { success: true, deck_id: 'd1', remaining } }; }
    if (path === 'd1/shuffle/') { remaining = 312; return { body: { success: true, deck_id: 'd1', remaining } }; }
    const match = path.match(/^d1\/draw\/\?count=(\d+)$/);
    if (match) {
      const count = Number(match[1]);
      remaining -= count;
      const pool = [apiCard('AS', 'ACE'), apiCard('KH', 'KING'), apiCard('0D', '10'), apiCard('7C', '7')];
      return { body: { success: true, deck_id: 'd1', remaining, cards: pool.slice(0, count) } };
    }
    throw new Error(`unexpected path ${path}`);
  });
}

test('creates a 6-deck shoe, then draws and maps values to ranks', async () => {
  const { fetchFn, calls } = happyApi();
  const source = createApiCardSource({ fetchFn });
  assert.equal(source.kind, 'api');
  await source.shuffle();
  assert.equal(source.remaining(), 312);
  assert.equal(source.shuffles(), 1);
  const drawn = await source.draw(4);
  assert.deepEqual(drawn.map((x) => x.rank), ['A', 'K', '10', '7']);
  assert.deepEqual(drawn.map((x) => x.suit), ['S', 'H', 'D', 'C']);
  assert.equal(drawn[0].image, 'https://img/AS.png');
  assert.equal(source.remaining(), 308);
  assert.deepEqual(calls, ['new/shuffle/?deck_count=6', 'd1/draw/?count=4']);
});

test('a second shuffle reuses the same deck (full reshuffle)', async () => {
  const { fetchFn, calls } = happyApi();
  const source = createApiCardSource({ fetchFn });
  await source.shuffle();
  await source.draw(2);
  await source.shuffle();
  assert.equal(calls[2], 'd1/shuffle/');
  assert.equal(source.remaining(), 312);
  assert.equal(source.shuffles(), 2);
});

test('success:false with HTTP 200 is an error (and is not retried)', async () => {
  const { fetchFn, calls } = fakeFetch(() => ({ status: 200, body: { success: false, error: 'Something broke' } }));
  const source = createApiCardSource({ fetchFn, retryDelayMs: 0 });
  await assert.rejects(source.shuffle(), /Something broke/);
  assert.equal(calls.length, 1);
});

test('404 on draw (expired deck) creates a new deck and retries the draw', async () => {
  let expired = false;
  const { fetchFn, calls } = happyApi((path) => {
    if (path === 'd1/draw/?count=1' && !expired) {
      expired = true;
      return { status: 404, body: { success: false, error: 'Deck ID does not exist.' } };
    }
    return null;
  });
  const source = createApiCardSource({ fetchFn });
  await source.shuffle();
  const drawn = await source.draw(1);
  assert.equal(drawn.length, 1);
  assert.equal(source.shuffles(), 2, 'the new deck counts as a shuffle so the page resets the count');
  assert.deepEqual(calls, ['new/shuffle/?deck_count=6', 'd1/draw/?count=1', 'new/shuffle/?deck_count=6', 'd1/draw/?count=1']);
});

test('over-draw is refused without calling fetch', async () => {
  const { fetchFn, calls } = happyApi();
  const source = createApiCardSource({ fetchFn });
  await source.shuffle();
  await assert.rejects(source.draw(313), /Shoe has only 312 cards, asked for 313/);
  assert.equal(calls.length, 1);
  assert.deepEqual(await source.draw(0), []);
  assert.equal(calls.length, 1, 'draw(0) makes no request');
});

test('one retry after a network error, then success', async () => {
  const { fetchFn, calls } = happyApi((path, n) => {
    if (n === 1) throw new TypeError('Failed to fetch');
    return null;
  });
  const source = createApiCardSource({ fetchFn, retryDelayMs: 1 });
  await source.shuffle();
  assert.equal(calls.length, 2);
  assert.equal(source.remaining(), 312);
});

test('two network errors in a row give up with a clear message', async () => {
  const { fetchFn, calls } = fakeFetch(() => { throw new TypeError('Failed to fetch'); });
  const source = createApiCardSource({ fetchFn, retryDelayMs: 1 });
  await assert.rejects(source.shuffle(), /Card API unreachable/);
  assert.equal(calls.length, 2);
});

test('a timeout aborts the request and is retried once', async () => {
  let calls = 0;
  const fetchFn = (url, { signal }) => new Promise((resolve, reject) => {
    calls += 1;
    signal.addEventListener('abort', () => reject(new Error('aborted')));
  });
  const source = createApiCardSource({ fetchFn, timeoutMs: 20, retryDelayMs: 1 });
  await assert.rejects(source.shuffle(), /did not answer within/);
  assert.equal(calls, 2);
});
