'use strict';
// Riichi mahjong rules tests: node --test (inside mahjong/)
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../riichi/logic.js');
const T = L.parse;
const k = s => T(s)[0];
const ctx = (o = {}) => ({ seatWind: 1, roundWind: 0, selfDraw: false, win: null, ...o });
const keys = sc => sc.items.map(i => i[0]).sort();

test('no yaku, no win', () => {
  // An open hand with nothing but chows and a terminal.
  const sc = L.scoreHand({ tiles: T('123m 456p 99s 789s'), melds: [{ type: 'chow', tile: k('1p') }] }, ctx({ win: k('9s') }));
  assert.equal(sc, null);
});

test('riichi, pinfu, tanyao and ron fu', () => {
  const sc = L.scoreHand({ tiles: T('234m 567m 345p 678s 55p') }, ctx({ win: k('2m'), riichi: true }));
  assert.deepEqual(keys(sc), ['pinfu', 'riichi', 'tanyao']);
  assert.equal(sc.han, 3);
  assert.equal(sc.fu, 30);
  assert.equal(L.winPoints(sc.basic, false).ron, 3900);
  // A middle wait (kanchan) can't be pinfu: 40 fu.
  const mid = L.scoreHand({ tiles: T('234m 567m 345p 678s 55p') }, ctx({ win: k('3m'), riichi: true }));
  assert.ok(!keys(mid).includes('pinfu'));
  assert.equal(mid.fu, 40);
});

test('self-drawn pinfu is 20 fu; seven pairs 25', () => {
  const sc = L.scoreHand({ tiles: T('234m 567m 345p 678s 55p') }, ctx({ win: k('2m'), selfDraw: true }));
  assert.deepEqual(keys(sc), ['pinfu', 'tanyao', 'tsumo']);
  assert.equal(sc.fu, 20);
  assert.deepEqual(L.winPoints(sc.basic, false).tsumo, [1300, 700]); // 3 han 20 fu: the dealer pays 1,300, the others 700
  const pairs = L.scoreHand({ tiles: T('11m 33m 55p 77p 22s 44s 66z') }, ctx({ win: k('6z') }));
  assert.ok(keys(pairs).includes('chiitoitsu'));
  assert.equal(pairs.fu, 25);
});

test('value honours, flushes and limits', () => {
  const sc = L.scoreHand({ tiles: T('111z 222z 123m 456m 99m') }, ctx({ win: k('9m') }));
  assert.ok(['seatWind', 'roundWind', 'honitsu'].every(x => keys(sc).includes(x)));
  // 7-8 waiting on 6 or 9 is two-sided: pinfu, so 6 + 1 + 1 = 8 han.
  const pure = L.scoreHand({ tiles: T('123p 345p 567p 789p 99p') }, ctx({ win: k('9p'), selfDraw: true }));
  assert.deepEqual(keys(pure), ['chinitsu', 'pinfu', 'tsumo']);
  assert.equal(pure.limit, 'baiman');
  const hane = L.scoreHand({ tiles: T('111p 345p 567p 789p 99p') }, ctx({ win: k('3p'), selfDraw: true }));
  assert.equal(hane.limit, 'haneman');
  const ym = L.scoreHand({ tiles: T('555z 666z 777z 123m 99p') }, ctx({ win: k('9p') }));
  assert.deepEqual(keys(ym), ['daisangen']);
  assert.equal(ym.basic, 8000);
  assert.equal(L.scoreHand({ tiles: T('19m 19p 19s 1234567z 1z') }, ctx({ win: k('1z') })).limit, 'yakuman');
});

test('dora and ura dora', () => {
  assert.equal(L.doraOf(k('9m')), k('1m'));
  assert.equal(L.doraOf(k('4z')), k('1z'));
  assert.equal(L.doraOf(k('7z')), k('5z'));
  const sc = L.scoreHand({ tiles: T('234m 567m 345p 678s 55p') }, ctx({ win: k('2m'), riichi: true, dora: [k('5p')], ura: [k('2m')] }));
  assert.deepEqual(sc.items.filter(i => i[0] === 'dora' || i[0] === 'ura'), [['dora', 3], ['ura', 1]]);
});

test('furiten: a wait in your own discards stops ron', () => {
  const G = L.newGame({ rounds: 1 }, L.rng(1));
  L.deal(G, L.rng(2));
  G.hands[1] = T('234m 567m 345p 678s 5p');
  G.gone[1] = [];
  assert.ok(L.claimOptions(G, 1, 0, k('5p')).win);
  G.gone[1] = [k('5p')];
  assert.equal(L.claimOptions(G, 1, 0, k('5p')).win, null);
});

test('after a chow you may not swap back', () => {
  assert.deepEqual(L.swapBan(k('3m'), k('3m')).sort(), [k('3m'), k('6m')].sort());
  assert.deepEqual(L.swapBan(k('4m'), k('3m')), [k('4m')]);
});

async function playGame(seed, rounds) {
  const rand = L.rng(seed);
  const G = L.newGame({ rounds, level: 'normal' }, rand);
  const io = L.cpuIO(G, rand);
  const st = { hands: 0, wins: 0 };
  io.handOver = () => {
    st.hands++;
    if (!G.result.draw) { st.wins++; assert.ok(G.result.score.han >= 1); }
    assert.equal(G.scores.reduce((a, b) => a + b, 0) + 1000 * G.sticks, 100000, 'points balance');
  };
  let steps = 0;
  while (G.phase !== 'done') {
    await L.playPhase(G, io);
    if (G.hands && G.phase !== 'deal' && G.phase !== 'done') {
      for (let s = 0; s < 4; s++) {
        const size = G.hands[s].length + 3 * G.melds[s].length;
        const holder = (G.phase === 'act' || (G.phase === 'end' && G.result && G.result.selfDraw)) && s === G.turn;
        if (G.phase !== 'rob' && G.phase !== 'end') assert.equal(size, holder ? 14 : 13, `hand size seat ${s}`);
      }
      assert.equal(G.dead.length - G.kans, 14, 'dead wall stays at 14');
    }
    assert.ok(++steps < 20000, 'game finishes');
  }
  assert.equal(G.scores.reduce((a, b) => a + b, 0), 100000);
  return st;
}

test('computer players play whole games', async () => {
  let hands = 0, wins = 0;
  for (const seed of [1, 2, 3]) { const s = await playGame(seed, 2); hands += s.hands; wins += s.wins; }
  console.log(`hands ${hands}, wins ${wins}`);
  assert.ok(wins > hands / 2);
});
