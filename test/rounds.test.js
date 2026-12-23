'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { games, create, step } = require('../src/rounds.js');

test('replays reproduce the same sequence after other games have run', () => {
  for (const id of Object.keys(games)) {
    const first = create(id, 42);
    create('numbers', 99);
    assert.deepEqual(create(id, 42), first);
  }
  assert.deepEqual(create('aim', 42).targets.slice(0, 3), [
    { x: 54, y: 46 }, { x: 76, y: 63 }, { x: 17, y: 52 },
  ]);
});

test('two players can advance independently on the same board', () => {
  const a = create('aim', 2026);
  const b = create('aim', 2026);
  const next = step(a, 200, 'hit');
  assert.equal(next.hits, 1);
  assert.equal(b.hits, 0);
  assert.deepEqual(next.targets, b.targets);
  assert.equal(a.hits, 0);
});

test('targets stay in bounds and successive positions are separated', () => {
  for (let seed = 0; seed < 1000; seed++) {
    const { targets } = create('aim', seed);
    assert.equal(targets.length, 15);
    targets.forEach(({ x, y }, i) => {
      assert.ok(x >= 2 && x <= 88 && y >= 12 && y <= 88);
      if (i) assert.ok(Math.hypot(x - targets[i-1].x, y - targets[i-1].y) >= 23);
    });
  }
});

test('only the final hit finishes an aim round', () => {
  let round = create('aim', 0);
  for (let i = 1; i <= 15; i++) {
    round = step(round, 200 * i, 'hit');
    assert.equal(round.status, i === 15 ? 'won' : 'playing');
  }
  assert.equal(round.time, 3000);
  assert.equal(step(round, 3001, 'hit'), round);
});

test('each number appears exactly once', () => {
  for (let seed = 0; seed < 1000; seed++) {
    const { cells } = create('numbers', seed);
    assert.deepEqual(cells.slice().sort((a, b) => a - b),
      Array.from({ length: 20 }, (_, i) => i + 1));
  }
});

test('wrong and duplicate numbers do not advance the count', () => {
  let round = create('numbers', 44);
  assert.equal(step(round, 1, 2), round);
  for (let i = 1; i <= 20; i++) {
    round = step(round, i * 300, i);
    assert.equal(step(round, i * 300 + 1, i), round);
  }
  assert.equal(round.time, 6000);
  assert.equal(round.status, 'won');
});

test('reaction time starts at the cue and excludes the waiting period', () => {
  const round = create('reaction', 42);
  assert.equal(round.delay, 3344);
  assert.equal(step(round, round.delay + 235, 'tap').time, 235);
  assert.equal(step(round, round.delay, 'tap').time, 1);
});

test('a false start cannot be turned into a win by tapping again', () => {
  const round = create('reaction', 7);
  const early = step(round, round.delay - 1, 'tap');
  assert.equal(early.status, 'early');
  assert.equal(early.time, null);
  assert.equal(step(early, round.delay + 5, 'tap'), early);
});

test('deadlines apply to both timer ticks and late input', () => {
  for (const [id, { limit }] of Object.entries(games)) {
    const round = create(id, 9);
    assert.equal(step(round, limit - 1).status, 'playing');
    assert.equal(step(round, limit).status, 'timeout');
    assert.equal(step(round, limit + 1, 'tap').status, 'timeout');
  }
});

test('reject invalid game IDs, seeds and times', () => {
  assert.throws(() => create('unknown', 0), RangeError);
  for (const seed of [-1, 1.5, 2**32, NaN]) assert.throws(() => create('aim', seed), RangeError);
  assert.throws(() => step(create('aim', 1), -5), RangeError);
  assert.throws(() => step(create('aim', 1), NaN), RangeError);
});
