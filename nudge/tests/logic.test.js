'use strict';
// Rules tests: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../logic.js');

let id = 0;
const mk = v => ({ id: ++id, v });
const line = vals => vals.map(v => (v ? mk(v) : null));
const vals = arr => arr.map(x => (x ? x.v : 0));
const board = rows => rows.flat().map(v => (v ? mk(v) : null));
const grid = b => [0, 1, 2, 3].map(r => vals(b.slice(r * 4, r * 4 + 4)));

test('lines run from the front edge to the back', () => {
  assert.deepEqual(L.lines('left')[1], [4, 5, 6, 7]);
  assert.deepEqual(L.lines('right')[1], [7, 6, 5, 4]);
  assert.deepEqual(L.lines('up')[2], [2, 6, 10, 14]);
  assert.deepEqual(L.lines('down')[2], [14, 10, 6, 2]);
});

test('step: 1 + 2 make 3, equal tiles of 3+ merge, 1+1 and 2+2 do not', () => {
  assert.deepEqual(vals(L.stepLine(line([1, 2, 0, 0]), mk).out), [3, 0, 0, 0]);
  assert.deepEqual(vals(L.stepLine(line([2, 1, 0, 0]), mk).out), [3, 0, 0, 0]);
  assert.equal(L.stepLine(line([1, 1, 1, 1]), mk).moved, false);
  assert.equal(L.stepLine(line([2, 2, 2, 2]), mk).moved, false);
  assert.deepEqual(vals(L.stepLine(line([1, 1, 2, 2]), mk).out), [1, 3, 2, 0]);
  assert.deepEqual(vals(L.stepLine(line([6, 6, 0, 0]), mk).out), [12, 0, 0, 0]);
  assert.equal(L.stepLine(line([3, 6, 12, 24]), mk).moved, false);
});

test('step: tiles move one cell, and only from the first point that can move', () => {
  assert.deepEqual(vals(L.stepLine(line([0, 0, 0, 3]), mk).out), [0, 0, 3, 0]);
  assert.deepEqual(vals(L.stepLine(line([0, 1, 2, 3]), mk).out), [1, 2, 3, 0]);
  assert.deepEqual(vals(L.stepLine(line([3, 3, 3, 3]), mk).out), [6, 3, 3, 0]);
  assert.deepEqual(vals(L.stepLine(line([2, 0, 1, 0]), mk).out), [2, 1, 0, 0]);
  assert.deepEqual(vals(L.stepLine(line([3, 1, 2, 6]), mk).out), [3, 3, 6, 0]);
});

test('glide: slide all the way, each tile merges at most once', () => {
  assert.deepEqual(vals(L.glideLine(line([2, 2, 2, 2]), mk).out), [4, 4, 0, 0]);
  assert.deepEqual(vals(L.glideLine(line([2, 2, 4, 0]), mk).out), [4, 4, 0, 0]);
  assert.deepEqual(vals(L.glideLine(line([4, 0, 4, 8]), mk).out), [8, 8, 0, 0]);
  assert.deepEqual(vals(L.glideLine(line([0, 0, 0, 2]), mk).out), [2, 0, 0, 0]);
  assert.equal(L.glideLine(line([2, 4, 8, 16]), mk).moved, false);
  assert.equal(L.glideLine(line([2, 2, 0, 0]), mk).gained, 4);
});

test('move reports animations, merges and moved lines', () => {
  const b = board([[0, 0, 0, 0], [2, 2, 0, 0], [0, 0, 0, 4], [0, 0, 0, 0]]);
  const r = L.move(b, 'left', 'glide', mk);
  assert.deepEqual(grid(r.board), [[0, 0, 0, 0], [4, 0, 0, 0], [4, 0, 0, 0], [0, 0, 0, 0]]);
  assert.deepEqual(r.movedLines, [1, 2]);
  assert.equal(r.merges.length, 1);
  assert.equal(r.merges[0].cell, 4);
  assert.equal(r.anims.length, 3);
  assert.equal(r.gained, 4);
});

test('step: the back cell of every moved line is empty for the new tile', () => {
  const b = board([[1, 2, 3, 3], [0, 3, 0, 0], [6, 12, 24, 48], [0, 0, 0, 1]]);
  for (const dir of L.DIRS) {
    const r = L.move(b, dir, 'step', mk);
    for (const ln of r.movedLines) assert.equal(r.board[L.backCell(dir, ln)], null, `${dir} line ${ln}`);
  }
});

test('canMove is false only for a stuck board', () => {
  const stuck = board([[2, 4, 2, 4], [4, 2, 4, 2], [2, 4, 2, 4], [4, 2, 4, 2]]);
  assert.equal(L.canMove(stuck, 'glide'), false);
  assert.equal(L.canMove(stuck, 'step'), false); // 2s next to 4s, no 1s: nothing merges
  const ones = board([[1, 2, 1, 2], [2, 1, 2, 1], [1, 2, 1, 2], [2, 1, 2, 1]]);
  assert.equal(L.canMove(ones, 'glide'), false);
  assert.equal(L.canMove(ones, 'step'), true);
});

test('step score: 3^(doublings + 1) per tile of 3 or more', () => {
  assert.equal(L.tileScore(1), 0);
  assert.equal(L.tileScore(3), 3);
  assert.equal(L.tileScore(6), 9);
  assert.equal(L.tileScore(12), 27);
  assert.equal(L.tileScore(768), 19683); // 3 doubled 8 times -> 3^9
  assert.equal(L.stepScore(board([[3, 6, 1, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]])), 12);
});

test('the deck deals four each of 1, 2 and 3; bonus tiles only after 48', () => {
  const st = { deck: [], board: board([[3, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]) };
  const seen = { 1: 0, 2: 0, 3: 0 };
  for (let i = 0; i < 12; i++) seen[L.drawNext(st, Math.random).v]++;
  assert.deepEqual(seen, { 1: 4, 2: 4, 3: 4 });
  st.board = board([[96, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]);
  const bonus = L.drawNext(st, () => 0); // rng 0 always rolls the bonus
  assert.equal(bonus.bonus, true);
  assert.ok([6, 12].includes(bonus.v));
});
