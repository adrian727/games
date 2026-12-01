'use strict';
// Big Two rules tests: node --test (inside cards/)
const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../common/deck.js');
const B = require('../bigtwo/logic.js');
const P = D.parse;
const play = s => B.classify(P(s));

test('card order: 3 lowest, 2 highest, diamonds lowest within a rank', () => {
  assert.ok(B.power(P('3D')[0]) === 0 && B.power(P('2S')[0]) === 51);
  assert.ok(B.beats(play('3S'), play('3H')) && B.beats(play('2D'), play('AS')) && !B.beats(play('KS'), play('AD')));
});

test('pairs and triples', () => {
  assert.equal(play('5D 5S').type, 'pair');
  assert.equal(play('5D 6S'), null);
  assert.ok(B.beats(play('5C 5S'), play('5D 5H')));
  assert.ok(B.beats(play('6D 6C'), play('5H 5S')));
  assert.equal(play('9D 9C 9S').type, 'triple');
  assert.ok(B.beats(play('TD TC TS'), play('9D 9C 9H')));
});

test('five-card plays rank straight < flush < full house < four of a kind < straight flush', () => {
  const st = play('3D 4C 5H 6S 7D'), fl = play('3H 8H 9H JH KH'), fh = play('4D 4C 4S 9D 9C'), fk = play('6D 6C 6H 6S 3C'), sf = play('3C 4C 5C 6C 7C');
  assert.deepEqual([st, fl, fh, fk, sf].map(p => p.type), ['straight', 'flush', 'fullHouse', 'fourKind', 'straightFlush']);
  for (let i = 1; i < 5; i++) assert.ok(B.beats([st, fl, fh, fk, sf][i], [st, fl, fh, fk, sf][i - 1]));
  assert.ok(!B.beats(st, play('5D')), 'different sizes never beat each other');
});

test('straights: 10-J-Q-K-A < A-2-3-4-5 < 2-3-4-5-6, and no wrapping', () => {
  const tA = play('TD JC QH KS AD'), a5 = play('AD 2C 3H 4S 5D'), s6 = play('2D 3C 4H 5S 6D');
  assert.ok(B.beats(a5, tA) && B.beats(s6, a5));
  assert.equal(play('JD QC KH AS 2D'), null);
  assert.equal(play('KD AC 2H 3S 4D'), null);
  assert.ok(B.beats(play('4D 5C 6H 7S 8S'), play('4S 5S 6H 7D 8H')), 'equal straights: the top card’s suit decides');
});

test('the first play must include the 3 of diamonds; leaders cannot pass', () => {
  const G = B.newDeal({}, D.rng(7));
  const s = G.turn;
  assert.ok(G.hands[s].includes(B.D3));
  const other = G.hands[s].find(c => c !== B.D3);
  assert.equal(B.check(G, s, [other]), 'need3');
  assert.equal(B.check(G, s, [B.D3]), '');
  assert.throws(() => B.apply(G, { type: 'pass' }));
});

test('three passes clear the table and the last player leads', () => {
  const G = B.newDeal({}, D.rng(3));
  const s = G.turn;
  B.apply(G, { type: 'play', cards: [B.D3] });
  for (let i = 0; i < 3; i++) assert.equal(B.apply(G, { type: 'pass' }), i < 2 ? 'pass' : 'clear');
  assert.equal(G.turn, s);
  assert.equal(G.table, null);
});

test('payment: a point a card, double from 10, triple for 13', () => {
  assert.deepEqual([1, 9, 10, 12, 13].map(B.penalty), [1, 9, 20, 24, 39]);
});

test('whole games between computer players follow the rules and balance', () => {
  for (const level of ['normal', 'easy']) {
    for (let seed = 1; seed <= 30; seed++) {
      const rand = D.rng(seed);
      const G = B.newDeal({}, rand);
      let moves = 0;
      while (!G.over) {
        const m = B.cpuMove(G, G.turn, level);
        if (m.type === 'play') assert.equal(B.check(G, G.turn, m.cards), '', `seed ${seed}`);
        B.apply(G, m);
        assert.ok(++moves < 500, 'game ends');
      }
      assert.equal(G.result.pay.reduce((a, b) => a + b, 0), 0);
      assert.equal(G.hands[G.winner].length, 0);
      assert.equal(G.hands.flat().length + 0 <= 39, true);
    }
  }
});

test('the planner wins more than playing the lowest card', () => {
  let wins = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const G = B.newDeal({}, D.rng(seed * 31));
    while (!G.over) B.apply(G, B.cpuMove(G, G.turn, G.turn === 0 ? 'normal' : 'easy'));
    if (G.winner === 0) wins++;
  }
  assert.ok(wins > 70, `normal won ${wins} of 200 against three easy players`);
});
