'use strict';
// 十三張 (Hong Kong rules) tests: node --test (inside cards/)
const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../common/deck.js');
const T = require('../thirteen/logic.js');
const P = D.parse;
const cat = s => T.CATS[T.catOf(T.evalRow(P(s)))];
const set = (f, m, b, special) => ({ front: P(f), middle: P(m), back: P(b), ...(special ? { special } : {}) });

test('five-card rows', () => {
  assert.equal(cat('2D 7C 9H JS KD'), 'highCard');
  assert.equal(cat('2D 2C 9H JS KD'), 'pair');
  assert.equal(cat('2D 2C 9H 9S KD'), 'twoPair');
  assert.equal(cat('2D 2C 2H 9S KD'), 'trips');
  assert.equal(cat('AD 2C 3H 4S 5D'), 'straight');
  assert.equal(cat('TD JC QH KS AD'), 'straight');
  assert.equal(cat('JD QC KH AS 2D'), 'highCard', 'no wrapping');
  assert.equal(cat('2H 7H 9H JH KH'), 'flush');
  assert.equal(cat('2D 2C 2H 9S 9D'), 'fullHouse');
  assert.equal(cat('2D 2C 2H 2S 9D'), 'fourKind');
  assert.equal(cat('5S 6S 7S 8S 9S'), 'straightFlush');
});

test('the front is only a high card, a pair or three of a kind', () => {
  assert.equal(cat('QH KH AH'), 'highCard');
  assert.equal(cat('QH QS AH'), 'pair');
  assert.equal(cat('QH QS QD'), 'trips');
});

test('ties: ranks decide, A-2-3-4-5 is the lowest straight, suits never count', () => {
  assert.ok(T.evalRow(P('AD 2C 3H 4S 5D')) < T.evalRow(P('2D 3C 4H 5S 6D')));
  assert.equal(T.evalRow(P('9D 9C KH 4S 2D')), T.evalRow(P('9H 9S KD 4C 2S')));
  assert.ok(T.evalRow(P('9D 9C KH 4S 3D')) > T.evalRow(P('9H 9S KD 4C 2S')));
});

test('fouls: the front must be below the middle, the middle no stronger than the back', () => {
  assert.equal(T.fouled(set('2D 3C 5H', '9D 9C 4H 6S 7D', 'KD KC 8H 8S 2C')), false);
  assert.equal(T.fouled(set('AD AC 5H', '9D 9C 4H 6S 7D', 'KD KC 8H 8S 2C')), true);
  assert.equal(T.fouled(set('2D 3C 5H', 'KD KC 8H 8S 2C', '9D 9C 4H 6S 7D')), true);
});

test('scoring: a unit a row, more for strong rows, fouls lose everything', () => {
  const a = set('QD QC QH', 'TD TC TH 6S 6D', '5S 6S 7S 8S 9S'); // trips front, full house middle, straight flush back
  const b = set('2D 3C 5H', 'KD KC 8H 8S 2C', 'AD AC AH 4S 4D');
  const r = T.settle([a, b]);
  assert.deepEqual(r.vs[0][1].rows, [3, 2, 5]);
  assert.equal(r.pay[0], 10);
  assert.equal(r.pay[1], -10);
  const foul = set('AD AC 5H', '9D 9C 4H 6S 7D', 'KD KC 8H 8S 2C');
  const ok = set('2D 3C 5H', '9H 9S 4C 6C 7H', 'KH KS JH JS 2S');
  assert.deepEqual(T.settle([foul, ok]).vs[0][1].rows, [-1, -1, -1]);
  assert.deepEqual(T.settle([foul, foul]).vs[0][1].rows, [0, 0, 0]);
});

test('special hands', () => {
  assert.equal(T.special(P('AD 2C 3H 4S 5D 6C 7H 8S 9D TC JH QS KD')).type, 'dragon');
  assert.equal(T.special(P('2D 2C 4H 4S 6D 6C 8H 8S TD TC QH QS KD')).type, 'sixPairs');
  assert.equal(T.special(P('2H 5H 9H 3S 7S 9S JS KS 4D 6D 8D TD QD')).type, 'threeFlushes');
  assert.equal(T.special(P('AH 2C 3D 4S 5H 6C 7D 8S 9H TC 8H 9D TS')).type, 'threeStraights');
  assert.equal(T.special(P('2D 2C 4H 4S 6D 6C 8H 8S TD JC QH KS AD')), null);
  const sp = set('2D 3C 5H', '9D 9C 4H 6S 7D', 'KD KC 8H 8S 2C', 'sixPairs');
  const plain = set('2S 3S 5S', '9H 9S 4C 6C 7H', 'KH KS JH JS 2H');
  assert.equal(T.settle([sp, plain]).pay[0], 3);
  const dragon = set('2S 3S 5S', '9H 9S 4C 6C 7H', 'KH KS JH JS 2H', 'dragon');
  assert.equal(T.settle([sp, dragon]).pay[1], 13);
});

test('computer settings are never fouled, and the best beats the greedy one', () => {
  let edge = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const G = T.newDeal({}, D.rng(seed));
    G.sets = G.hands.map((h, s) => T.cpuSet(h, s % 2 ? 'easy' : 'normal'));
    for (const a of G.sets) {
      assert.equal(a.front.length + a.middle.length + a.back.length, 13);
      if (!a.special) assert.equal(T.fouled(a), false);
    }
    const r = T.finish(G);
    assert.equal(r.pay.reduce((x, y) => x + y, 0), 0);
    edge += r.pay[0] + r.pay[2] - r.pay[1] - r.pay[3];
  }
  assert.ok(edge > 0, `normal minus easy: ${edge}`);
});
