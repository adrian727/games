'use strict';
// Mahjong solitaire tests: node --test (inside mahjong/)
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../solitaire/logic.js');
const T = require('../common/tiles.js');

test('layouts: even counts, no overlaps, every tile supported', () => {
  for (const name of S.ORDER) {
    const ps = S.places(name);
    assert.equal(ps.length % 2, 0, name);
    assert.ok(ps.length <= 144, name);
    for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
      const a = ps[i], b = ps[j];
      assert.ok(!(a.z === b.z && Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 2), `${name}: overlap`);
    }
    for (const p of ps) if (p.z) assert.ok(ps.some(q => q.z === p.z - 1 && Math.abs(q.x - p.x) < 2 && Math.abs(q.y - p.y) < 2), `${name}: floating tile`);
  }
});

test('free tiles: nothing on top and one side open', () => {
  const B = S.deal('pyramid', false, T.rng(1)), nb = S.neighbours(B.ps);
  const free = S.freeList(nb, B.gone);
  for (const i of free) assert.ok(!B.ps.some((q, j) => j !== i && q.z === B.ps[i].z + 1 && Math.abs(q.x - B.ps[i].x) < 2 && Math.abs(q.y - B.ps[i].y) < 2));
  // A bottom tile in the middle of a full row is not free.
  const mid = B.ps.findIndex(p => p.z === 0 && p.x === 6 && p.y === 0);
  assert.ok(!free.includes(mid));
});

test('flowers match flowers, seasons match seasons', () => {
  assert.ok(S.matches(34, 37) && S.matches(38, 41) && !S.matches(34, 38) && !S.matches(1, 2));
});

// Play a board out at random, as a careless player would: shuffle when stuck, and when the tiles left can't
// be cleared in any order (one still on top of another), undo a few pairs first, as the game suggests.
function clear(B, rand) {
  const nb = S.neighbours(B.ps);
  let back = 2;
  for (let guard = 0; S.left(B) && guard < 5000; guard++) {
    const m = S.moves(B, nb);
    if (m.length) { S.take(B, ...m[Math.floor(rand() * m.length)], nb); continue; }
    if (S.reshuffle(B, rand)) continue;
    for (let i = 0; i < back; i++) S.undo(B);
    back *= 2;
  }
  return S.left(B) === 0;
}
test('boards can be cleared (with reshuffles when a random player gets stuck)', () => {
  const rand = T.rng(5);
  for (const name of S.ORDER) for (const flip of [false, true]) {
    const B = S.deal(name, flip, rand);
    assert.ok(B.kinds.every(k => k != null), name);
    assert.ok(clear(B, rand), `${name} cleared`);
  }
});

test('a shuffle can be undone too', () => {
  const B = S.deal('pyramid', false, T.rng(3)), before = B.kinds.slice();
  S.take(B, ...S.moves(B)[0]);
  assert.ok(S.reshuffle(B, T.rng(4)));
  assert.ok(S.undo(B));
  assert.deepEqual(B.kinds, before);
});

test('undo puts a pair back', () => {
  const B = S.deal('cross', false, T.rng(2)), [a, b] = S.moves(B)[0];
  assert.ok(S.take(B, a, b));
  assert.equal(S.left(B), B.ps.length - 2);
  assert.ok(S.undo(B));
  assert.equal(S.left(B), B.ps.length);
});
