'use strict';
// Taiwanese mahjong rules tests: node --test (inside mahjong/)
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../taiwan/logic.js');
const T = L.parse;
const ctx = (o = {}) => ({ seatWind: 0, roundWind: 0, selfDraw: false, win: null, ...o });
const keys = sc => sc.items.map(i => i[0]).sort();

test('a win is five sets and a pair (17 tiles)', () => {
  assert.equal(L.scoreHand({ tiles: T('123m 456m 789m 123p 456p 5s') }, ctx()), null);
  const sc = L.scoreHand({ tiles: T('123m 456m 789m 123p 456p 55s'), flowers: [35] }, ctx({ win: T('5s')[0] }));
  assert.ok(sc);
  assert.deepEqual(keys(sc), ['closed']);
});

test('concealed self-draw is 3 tai; all chows needs a two-sided wait', () => {
  const self = L.scoreHand({ tiles: T('123m 456m 789m 123p 456p 55s'), flowers: [35] }, ctx({ selfDraw: true, win: T('5s')[0] }));
  assert.deepEqual(keys(self), ['closedSelf']);
  assert.equal(self.tai, 3);
  const flat = L.scoreHand({ tiles: T('123m 456m 789m 123p 456p 55s') }, ctx({ win: T('4p')[0] }));
  assert.deepEqual(keys(flat), ['allChows', 'closed']);
  const edge = L.scoreHand({ tiles: T('123m 456m 789m 123p 456p 55s') }, ctx({ win: T('3p')[0] }));
  assert.ok(!keys(edge).includes('allChows'), '1-2 waiting on 3 is one-sided');
});

test('flushes, pungs, dragons, winds and concealed pungs', () => {
  const pure = L.scoreHand({ tiles: T('123m 456m 789m 234m 567m 99m') }, ctx({ win: T('9m')[0] }));
  assert.ok(keys(pure).includes('pureFlush'));
  const pungs = L.scoreHand({ tiles: T('111m 222p 333s 555z 777z 99m') }, ctx({ selfDraw: true, win: T('9m')[0] }));
  assert.ok(['allPungs', 'fiveConcealed', 'red', 'white', 'closedSelf'].every(k => keys(pungs).includes(k)));
  const dragons = L.scoreHand({ tiles: T('555z 666z 77z 123m 456m'), melds: [{ type: 'pung', tile: T('1z')[0] }] }, ctx({ win: T('1m')[0] }));
  assert.ok(keys(dragons).includes('smallDragons') && keys(dragons).includes('seatWind') && keys(dragons).includes('roundWind'));
});

test('everything claimed, won on the pair', () => {
  const m = s => ({ type: 'chow', tile: T(s)[0] });
  const sc = L.scoreHand({ tiles: T('55s'), melds: [m('1m'), m('4m'), m('7p'), m('1s'), m('2p')] }, ctx({ win: T('5s')[0] }));
  assert.ok(keys(sc).includes('allClaimed'));
});

test('payouts: base 300 plus 100 a tai; the dealer adds 1 and 2 per repeat', () => {
  assert.equal(L.pay(0), 300);
  assert.equal(L.pay(5), 800);
  assert.equal(L.dealerTai(0), 1);
  assert.equal(L.dealerTai(2), 5);
});

test('the last 16 tiles are kept back', () => {
  const G = L.newGame({ rounds: 1 }, L.rng(1));
  L.deal(G, L.rng(2));
  assert.equal(G.hands.reduce((a, h) => a + h.length, 0), 64);
  assert.equal(L.tilesLeft(G), G.wall.length - 16);
});

async function playGame(seed) {
  const rand = L.rng(seed);
  const G = L.newGame({ rounds: 1, level: 'normal' }, rand);
  const io = L.cpuIO(G, rand);
  const st = { hands: 0, wins: 0 };
  io.handOver = () => {
    st.hands++;
    if (!G.result.draw) st.wins++;
    assert.equal(G.scores.reduce((a, b) => a + b, 0), 0, 'payments balance');
  };
  let steps = 0;
  while (G.phase !== 'done') {
    await L.playPhase(G, io);
    if (G.hands && G.phase !== 'deal' && G.phase !== 'done') {
      let n = G.wall.length;
      for (let s = 0; s < 4; s++) n += G.hands[s].length + G.ponds[s].length + G.flowers[s].length + G.melds[s].reduce((a, m) => a + L.meldTiles(m).length, 0);
      if (!(G.phase === 'end' && G.result && !G.result.draw && !G.result.selfDraw)) assert.equal(n, 144, 'tiles conserved');
      for (let s = 0; s < 4; s++) {
        const size = G.hands[s].length + 3 * G.melds[s].length;
        const holder = (G.phase === 'act' || (G.phase === 'end' && G.result && G.result.selfDraw)) && s === G.turn;
        if (G.phase !== 'rob' && G.phase !== 'end') assert.equal(size, holder ? 17 : 16, `hand size seat ${s}`);
      }
    }
    assert.ok(++steps < 20000, 'game finishes');
  }
  return st;
}

test('computer players play whole games', async () => {
  let hands = 0, wins = 0;
  for (const seed of [1, 2]) { const s = await playGame(seed); hands += s.hands; wins += s.wins; }
  console.log(`hands ${hands}, wins ${wins}`);
  assert.ok(wins > hands / 2);
});
