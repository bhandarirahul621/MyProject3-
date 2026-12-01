import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLocalCardSource, createLocalShoe } from '../site/js/cards/local-card-source.js';
import { buildShoe, fromApiCard, makeCard } from '../site/js/cards/card-source.js';
import { mulberry32, shuffleInPlace } from '../site/js/cards/rng.js';

const codes = (list) => list.map((x) => x.code).join(',');

test('makeCard uses API codes and image URLs (ten is 0, Ace of Diamonds special)', () => {
  assert.deepEqual(makeCard('10', 'H'), {
    code: '0H', rank: '10', suit: 'H', image: 'https://deckofcardsapi.com/static/img/0H.png',
  });
  assert.equal(makeCard('A', 'D').image, 'https://deckofcardsapi.com/static/img/aceDiamonds.png');
  assert.equal(makeCard('K', 'S').code, 'KS');
});

test('buildShoe: 52 × decks cards, each code exactly `decks` times', () => {
  for (const decks of [1, 6, 8]) {
    const shoe = buildShoe(decks);
    assert.equal(shoe.length, 52 * decks);
    const tally = new Map();
    for (const x of shoe) tally.set(x.code, (tally.get(x.code) || 0) + 1);
    assert.equal(tally.size, 52);
    for (const n of tally.values()) assert.equal(n, decks);
  }
});

test('mulberry32 is reproducible and in [0, 1)', () => {
  const a = mulberry32(5);
  const b = mulberry32(5);
  for (let i = 0; i < 1000; i += 1) {
    const x = a();
    assert.equal(x, b());
    assert.ok(x >= 0 && x < 1);
  }
});

test('shuffleInPlace keeps every card', () => {
  const shuffled = shuffleInPlace(buildShoe(2), mulberry32(3));
  assert.deepEqual(shuffled.map((x) => x.code).sort(), buildShoe(2).map((x) => x.code).sort());
});

test('a new shoe is empty until the first shuffle', () => {
  const shoe = createLocalShoe({ seed: 1 });
  assert.equal(shoe.remaining(), 0);
  assert.equal(shoe.shuffles(), 0);
  shoe.shuffle();
  assert.equal(shoe.remaining(), 312);
  assert.equal(shoe.shuffles(), 1);
});

test('the shuffled shoe still holds 6 of every card', () => {
  const shoe = createLocalShoe({ seed: 9 });
  shoe.shuffle();
  const all = shoe.draw(312);
  const tally = new Map();
  for (const x of all) tally.set(x.code, (tally.get(x.code) || 0) + 1);
  assert.equal(tally.size, 52);
  for (const n of tally.values()) assert.equal(n, 6);
});

test('same seed → same order (also across reshuffles); different seed → different order', () => {
  const a = createLocalShoe({ seed: 42 });
  const b = createLocalShoe({ seed: 42 });
  const d = createLocalShoe({ seed: 43 });
  a.shuffle(); b.shuffle(); d.shuffle();
  const firstA = codes(a.draw(312));
  assert.equal(firstA, codes(b.draw(312)));
  assert.notEqual(firstA, codes(d.draw(312)));
  a.shuffle(); b.shuffle();
  const secondA = codes(a.draw(312));
  assert.equal(secondA, codes(b.draw(312)));
  assert.notEqual(secondA, firstA, 'shoe 2 differs from shoe 1');
});

test('draw counts down; draw(0) is empty; over-draw throws', () => {
  const shoe = createLocalShoe({ deckCount: 1, seed: 2 });
  shoe.shuffle();
  assert.deepEqual(shoe.draw(0), []);
  assert.equal(shoe.draw(50).length, 50);
  assert.equal(shoe.remaining(), 2);
  assert.throws(() => shoe.draw(3), /Shoe has only 2 cards, asked for 3/);
  assert.equal(shoe.remaining(), 2, 'a refused draw takes nothing');
});

test('async local card source mirrors the sync shoe', async () => {
  const source = createLocalCardSource({ seed: 42 });
  const shoe = createLocalShoe({ seed: 42 });
  assert.equal(source.kind, 'local');
  assert.equal(source.seed, 42);
  await source.shuffle();
  shoe.shuffle();
  assert.equal(codes(await source.draw(4)), codes(shoe.draw(4)));
  assert.equal(source.remaining(), 308);
  assert.equal(source.shuffles(), 1);
  await assert.rejects(source.draw(400), /Shoe has only/);
});

test('fromApiCard maps API values to ranks', () => {
  const api = (code, value) => ({ code, value, image: `https://deckofcardsapi.com/static/img/${code}.png` });
  assert.deepEqual(fromApiCard(api('KH', 'KING')), {
    code: 'KH', rank: 'K', suit: 'H', image: 'https://deckofcardsapi.com/static/img/KH.png',
  });
  assert.equal(fromApiCard(api('AS', 'ACE')).rank, 'A');
  assert.equal(fromApiCard(api('JD', 'JACK')).rank, 'J');
  assert.equal(fromApiCard(api('QC', 'QUEEN')).rank, 'Q');
  assert.equal(fromApiCard(api('0D', '10')).rank, '10');
  assert.equal(fromApiCard(api('7C', '7')).rank, '7');
  assert.throws(() => fromApiCard(api('XX', 'JOKER')), /Unknown card value/);
});
