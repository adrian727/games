'use strict';
// Rules tests: node --test
const test = require('node:test');
const assert = require('node:assert/strict');
const L = require('../hongkong/logic.js');

// "123m 55p 789s 111z": m characters, p dots, s bamboo, z honours (1-4 East..North, 5 red, 6 green, 7 white).
function T(str) {
  const out = [];
  for (const grp of str.trim().split(/\s+/)) {
    const suit = 'mpsz'.indexOf(grp.at(-1));
    for (const d of grp.slice(0, -1)) out.push(suit * 9 + (+d - 1));
  }
  return out;
}
const ctx = (o = {}) => ({ seatWind: 0, roundWind: 0, selfDraw: false, win: null, ...o });
const keys = sc => sc.items.map(i => i[0]).sort();

// A seeded random source, so failures reproduce.
function rng(seed) { return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296); }

test('a hand that is not a win scores null', () => {
  assert.equal(L.scoreHand({ tiles: T('123m 456m 789m 13p 55s') }, ctx()), null);
});

test('chicken hand, all chows, concealed, no flowers', () => {
  const sc = L.scoreHand({ tiles: T('123m 456m 789p 234s 55s'), flowers: [35] }, ctx({ win: T('5s')[0] }));
  assert.deepEqual(keys(sc), ['allChows', 'concealed']);
  assert.equal(sc.faan, 2);
  const mixed = L.scoreHand({ tiles: T('123m 456m 222p 55s'), melds: [{ type: 'chow', tile: T('7s')[0] }], flowers: [35] }, ctx());
  assert.deepEqual(keys(mixed), ['chicken']);
  assert.equal(mixed.faan, 0);
});

test('flushes, all pungs and honours', () => {
  const half = L.scoreHand({ tiles: T('123m 456m 789m 111z 55m') }, ctx({ selfDraw: true, win: T('5m')[0] }));
  assert.deepEqual(keys(half), ['concealed', 'halfFlush', 'noFlowers', 'seatWind', 'roundWind', 'selfDrawn'].sort());
  assert.equal(half.faan, 3 + 1 + 1 + 1 + 1 + 1);
  const pure = L.scoreHand({ tiles: T('123p 456p 789p 234p 55p') }, ctx({ win: T('2p')[0] }));
  assert.ok(keys(pure).includes('pureFlush'));
  const pungs = L.scoreHand({ tiles: T('222m 55p'), melds: [{ type: 'pung', tile: T('7s')[0] }, { type: 'pung', tile: T('9p')[0] }, { type: 'pung', tile: T('5z')[0] }] }, ctx({ win: T('2m')[0] }));
  assert.deepEqual(keys(pungs), ['allPungs', 'noFlowers', 'red']);
  assert.equal(pungs.faan, 5);
});

test('dragons and winds', () => {
  const big = L.scoreHand({ tiles: T('555z 666z 777z 123m 99m') }, ctx({ selfDraw: true, win: T('9m')[0] }));
  assert.ok(keys(big).includes('greatDragons'));
  assert.ok(!keys(big).includes('red'));
  const small = L.scoreHand({ tiles: T('555z 666z 77z 123m 456m') }, ctx({ win: T('1m')[0] }));
  assert.ok(keys(small).includes('smallDragons'));
  // South seat in the East round: a South pung is the seat wind, an East pung the round wind.
  const winds = L.scoreHand({ tiles: T('111z 222z 123m 456m 99p') }, ctx({ seatWind: 1, win: T('9p')[0] }));
  assert.ok(keys(winds).includes('seatWind') && keys(winds).includes('roundWind'));
  const smallWinds = L.scoreHand({ tiles: T('111z 222z 333z 44z 123m') }, ctx({ win: T('1m')[0] }));
  assert.ok(keys(smallWinds).includes('smallWinds'));
});

test('limit hands score the maximum', () => {
  const orphans = L.scoreHand({ tiles: T('19m 19p 19s 1234567z 1z') }, ctx({ win: T('1z')[0] }));
  assert.equal(orphans.faan, L.MAX_FAAN);
  assert.ok(orphans.limit);
  assert.deepEqual(keys(L.scoreHand({ tiles: T('1112345678999m 5m') }, ctx({ win: T('5m')[0] }))), ['nineGates']);
  assert.ok(L.scoreHand({ tiles: T('111z 222z 333z 444z 55z') }, ctx({ win: T('5z')[0] })).limit);
  // Four concealed pungs needs a self-draw, or the winning discard to finish the pair.
  const fourSelf = L.scoreHand({ tiles: T('222m 444p 666s 888s 99m') }, ctx({ selfDraw: true, win: T('2m')[0] }));
  assert.deepEqual(keys(fourSelf), ['fourConcealed']);
  const fourPair = L.scoreHand({ tiles: T('222m 444p 666s 888s 99m') }, ctx({ win: T('9m')[0] }));
  assert.deepEqual(keys(fourPair), ['fourConcealed']);
  const notFour = L.scoreHand({ tiles: T('222m 444p 666s 888s 99m') }, ctx({ win: T('2m')[0] }));
  assert.ok(!notFour.limit);
  assert.ok(keys(notFour).includes('allPungs'));
});

test('flowers', () => {
  const tiles = T('123m 456m 789p 234s 55s');
  // East seat: flower 1 (plum, 34) and season 1 (spring, 38) are its own.
  const sc = L.scoreHand({ tiles, flowers: [34, 38, 36] }, ctx({ win: T('5s')[0] }));
  assert.deepEqual(sc.items.find(i => i[0] === 'ownFlower'), ['ownFlower', 2]);
  const set = L.scoreHand({ tiles, flowers: [34, 35, 36, 37] }, ctx({ seatWind: 2, win: T('5s')[0] }));
  assert.ok(keys(set).includes('flowerSet') && keys(set).includes('ownFlower'));
});

test('the best reading is chosen', () => {
  // 111222333m can be three pungs or three chows.
  const sc = L.scoreHand({ tiles: T('111m 222m 333m 555z 99m') }, ctx({ selfDraw: true, win: T('9m')[0] }));
  assert.ok(keys(sc).includes('fourConcealed'));
});

test('payouts: half-spicy, self-draw halves', () => {
  assert.equal(L.payment(3, false), 8);
  assert.equal(L.payment(3, true), 4);
  assert.equal(L.payment(7, false), 48);
  assert.equal(L.payment(13, false), 128);
});

test('tiles needed', () => {
  const c = s => L.countsOf(T(s));
  assert.equal(L.needStd(c('123m 456m 789m 123p 55p'), 4), 0);
  assert.equal(L.needStd(c('123m 456m 789m 123p 5p'), 4), 1);
  assert.equal(L.needStd(c('123m 456m 789m 13p 55p'), 4), 1);
  assert.equal(L.needStd(c('19m 19p 19s 1234567z'), 4), 9);
  assert.equal(L.needOrphans(c('19m 19p 19s 1234567z')), 1);
  assert.equal(L.needPung(c('111m 222p 333s 44z 55z'), 4), 1);
  assert.equal(L.needPung(c('111m 222p 333s 44z 5z 9m'), 4), 2);
  assert.equal(L.needStd(c('123m 5p'), 1), 1);
  assert.equal(L.needStd(c('5p'), 1), 4);
});

test('claim options: pung, kong, chow only from the left, win', () => {
  const G = L.newGame({ rounds: 1 }, rng(1));
  L.deal(G, rng(2));
  G.dealer = 0;
  G.hands[1] = T('34m 55m 666p 789s 12z 7z');
  G.discards = 5;
  const o = L.claimOptions(G, 1, 0, T('5m')[0]);
  assert.ok(o.pung && !o.kong);
  assert.deepEqual(o.chows, [T('3m')[0]]);
  assert.deepEqual(L.claimOptions(G, 2, 0, T('2m')[0]).chows, []);
  G.hands[3] = T('34m 55m 666p 789s 12z 7z');
  assert.deepEqual(L.claimOptions(G, 3, 0, T('5m')[0]).chows, [], 'only the next player may chow');
});

test('a win needs 3 faan', () => {
  const G = L.newGame({ rounds: 1 }, rng(3));
  L.deal(G, rng(4));
  Object.assign(G, { dealer: 0, round: 0, discards: 9, claims: 1 });
  G.flowers[1] = [36];
  G.melds[1] = [{ type: 'chow', tile: T('1s')[0] }];
  G.hands[1] = T('123m 456m 789p 5s');
  assert.equal(L.claimOptions(G, 1, 0, T('5s')[0]).win, null, 'chicken hand is not enough');
  G.hands[1] = T('123m 456m 777z 5s');
  G.flowers[1] = [];
  assert.equal(L.claimOptions(G, 1, 0, T('5s')[0]).win, null, 'white dragon + no flowers = 2 faan, not enough');
  G.hands[1] = T('123m 555z 777z 5s');
  assert.equal(L.claimOptions(G, 1, 0, T('5s')[0]).win.faan, 3);
});

// Play whole games with four computer players and check nothing is lost or stuck.
async function playGame(seed, rounds, levels) {
  const rand = rng(seed);
  const G = L.newGame({ rounds, level: 'normal' }, rand);
  const io = L.cpuIO(G, rand, levels);
  const stats = { hands: 0, wins: 0, draws: 0, selfDraws: 0, faan: [], winsBy: [0, 0, 0, 0] };
  io.handOver = () => {
    stats.hands++;
    const r = G.result;
    if (r.draw) stats.draws++;
    else {
      stats.wins++; stats.winsBy[r.winner]++;
      if (r.selfDraw) stats.selfDraws++;
      stats.faan.push(r.score.faan);
      assert.ok(r.score.faan >= L.MIN_FAAN);
    }
    assert.equal(G.scores.reduce((a, b) => a + b, 0), 0, 'payments balance');
  };
  let steps = 0;
  while (G.phase !== 'done') {
    await L.playPhase(G, io);
    if (G.phase !== 'done' && G.phase !== 'deal' && G.hands) {
      let n = G.wall.length;
      for (let s = 0; s < 4; s++) n += G.hands[s].length + G.ponds[s].length + G.flowers[s].length + G.melds[s].reduce((a, m) => a + L.meldTiles(m).length, 0);
      if (!(G.phase === 'end' && G.result && !G.result.draw && !G.result.selfDraw)) assert.equal(n, 144, 'tiles conserved in phase ' + G.phase);
      for (let s = 0; s < 4; s++) {
        const size = G.hands[s].length + 3 * G.melds[s].length;
        const holder = (G.phase === 'act' || (G.phase === 'end' && G.result && G.result.selfDraw)) && s === G.turn;
        if (G.phase !== 'rob' && G.phase !== 'end') assert.equal(size, holder ? 14 : 13, `hand size seat ${s} phase ${G.phase}`);
      }
    }
    assert.ok(++steps < 20000, 'game finishes');
  }
  return stats;
}

test('computer players play whole games', async () => {
  const all = { hands: 0, wins: 0, draws: 0, selfDraws: 0, faan: [] };
  for (let seed = 1; seed <= 6; seed++) {
    const s = await playGame(seed, 1);
    for (const k of ['hands', 'wins', 'draws', 'selfDraws']) all[k] += s[k];
    all.faan.push(...s.faan);
  }
  const avg = all.faan.reduce((a, b) => a + b, 0) / all.faan.length;
  console.log(`hands ${all.hands}, wins ${all.wins}, draws ${all.draws}, self-drawn ${all.selfDraws}, average faan ${avg.toFixed(1)}`);
  assert.ok(all.wins > all.draws, 'most hands have a winner');
});

test('normal players beat easy ones', async () => {
  const won = [0, 0, 0, 0];
  for (let seed = 11; seed <= 16; seed++) {
    const s = await playGame(seed, 1, ['easy', 'normal', 'easy', 'normal']);
    s.winsBy.forEach((n, i) => (won[i] += n));
  }
  console.log('wins by seat (easy, normal, easy, normal):', won.join(' '));
  assert.ok(won[1] + won[3] > won[0] + won[2]);
});
