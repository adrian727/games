'use strict';
// Tien Gow tests: node --test (inside cards/)
const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../common/tiles.js');
const T = require('../tiengow/logic.js');
// Tiles by name: 天 地 人 和 梅 長 板 斧 紅 腳 冧 (civil; a second copy with a trailing ') and 九a 九b 八a 八b 七a 七b 六 五a 五b 三.
const CIV = '天地人和梅長板斧紅腳冧', MIL = ['九a', '九b', '八a', '八b', '七a', '七b', '六', '五a', '五b', '三'];
const tile = s => (MIL.includes(s) ? 22 + MIL.indexOf(s) : CIV.indexOf(s[0]) * 2 + (s.endsWith("'") ? 1 : 0));
const tiles = s => s.trim().split(/\s+/).map(tile);
const cl = s => T.classify(tiles(s));

test('32 tiles: 22 civil in 11 kinds, 10 military; pips and ranks', () => {
  assert.equal(Array.from({ length: 32 }, (_, i) => i).filter(T.civ).length, 22);
  assert.deepEqual(T.KINDS[T.kind(tile('天'))].slice(0, 2), [6, 6]);
  assert.deepEqual(T.KINDS[T.kind(tile('三'))].slice(0, 2), [1, 2]);
  assert.deepEqual(T.KINDS[T.kind(tile('六'))].slice(0, 2), [2, 4]);
  const pips = Array.from({ length: 32 }, (_, i) => T.KINDS[T.kind(i)][0] + T.KINDS[T.kind(i)][1]);
  assert.equal(pips.reduce((a, x) => a + x), 2 * (12 + 2 + 8 + 4 + 10 + 6 + 4 + 11 + 10 + 7 + 6) + 9 + 9 + 8 + 8 + 7 + 7 + 6 + 5 + 5 + 3);
});

test('singles: civil and military never beat each other; equal military tiles tie', () => {
  assert.ok(T.beats(cl('天'), cl('地')) && !T.beats(cl('地'), cl('天')));
  assert.ok(!T.beats(cl('九a'), cl('冧')) && !T.beats(cl('天'), cl('三')));
  assert.ok(!T.beats(cl('九a'), cl('九b')), 'two nines tie: the first stays best');
  assert.ok(T.beats(cl('七a'), cl('六')) && T.beats(cl('六'), cl('五a')) && T.beats(cl('五b'), cl('三')));
});

test('pairs, the Supreme pair, triples and fours', () => {
  assert.equal(cl("天 天'").type, 'c2');
  assert.equal(cl('九a 九b').type, 'm2');
  assert.equal(cl('天 九b').type, 'x2');
  assert.equal(cl('人 七a').type, 'x2');
  assert.equal(cl('和 五b').type, 'x2');
  assert.equal(cl('梅 五a'), null);
  assert.equal(cl('天 八a'), null);
  assert.equal(cl('三 六').type, 'zun');
  assert.equal(cl('六 六'), null, 'only one 二四');
  assert.equal(cl('天 地'), null);
  assert.ok(T.beats(cl('天 九a'), cl('地 八b')) && T.beats(cl('人 七a'), cl('和 五a')));
  assert.ok(!T.beats(cl("天 天'"), cl('九a 九b')) && !T.beats(cl('天 九a'), cl("冧 冧'")), 'different kinds of pair');
  assert.ok(!T.beats(cl("天 天'"), cl('三 六')), 'nothing beats 至尊');
  assert.equal(cl("天 天' 九a").type, 'c3');
  assert.equal(cl('天 九a 九b').type, 'm3');
  assert.equal(cl("地 地' 八a 八b").type, 'q4');
  assert.equal(cl("天 天' 八a"), null);
  assert.ok(T.beats(cl("天 天' 九a"), cl("地 地' 八b")) && !T.beats(cl("天 天' 九a"), cl('地 八a 八b')));
});

test('settling: the worked example, 七支 and 八支, the banker, 包尊結', () => {
  // Banker 0 won 1 tile, 1 won 4, 2 won 0, 3 won 3 and the last trick.
  assert.deepEqual(T.settle([1, 4, 0, 3], 3, 0, false), [-6, 0, -5, 11]);
  assert.deepEqual(T.settle([2, 5, 0, 1], 0, 3, false), [10, 1, -5, -6], 'one who won 5 gets 1 back; the banker pays double');
  assert.deepEqual(T.settle([7, 1, 0, 0], 0, 2, false), [40, -10, -20, -10]);
  assert.deepEqual(T.settle([8, 0, 0, 0], 0, 0, false), [120, -40, -40, -40]);
  assert.deepEqual(T.settle([2, 2, 2, 2], 1, 3, true), [-4, 16, -4, -8]);
});

test('playing a trick: same number of tiles, beat or discard, the winner leads', () => {
  const G = T.newDeal({ banker: 0 }, D.rng(1));
  G.hands = [tiles("天 地 人 和 梅 長 板 斧"), tiles("天' 地' 人' 和' 梅' 長' 板' 斧'"), tiles("紅 腳 冧 紅' 腳' 冧' 九a 九b"), tiles('八a 八b 七a 七b 六 五a 五b 三')];
  G.turn = 0;
  assert.equal(T.check(G, 0, { tiles: tiles('天 地'), up: true }), 'notCombo');
  T.play(G, { tiles: tiles('地'), up: true });
  assert.equal(T.check(G, 1, { tiles: tiles("天' 地'"), up: false }), 'count');
  assert.equal(T.check(G, 1, { tiles: tiles("人'"), up: true }), 'tooLow');
  T.play(G, { tiles: tiles("天'"), up: true });
  assert.equal(T.check(G, 2, { tiles: tiles('九a'), up: true }), 'tooLow', 'a military tile can’t beat a civil one');
  T.play(G, { tiles: tiles('九a'), up: false });
  assert.equal(T.play(G, { tiles: tiles('三'), up: false }), 'trick');
  assert.equal(G.lastTrick.win, 1);
  assert.deepEqual(G.won, [0, 1, 0, 0]);
  assert.equal(G.turn, 1);
  assert.equal(G.gone[tile('三')], 3);
});

test('至尊: only when led; the others pay at once', () => {
  const G = T.newDeal({ banker: 1 }, D.rng(2));
  G.hands = [tiles('三 六 天 地 人 和 梅 長'), tiles("天' 地' 人' 和' 梅' 長' 板' 斧'"), tiles("紅 腳 冧 紅' 腳' 冧' 九a 九b"), tiles('八a 八b 七a 七b 五a 五b 板 斧')];
  G.turn = 0;
  T.play(G, { tiles: tiles('三 六'), up: true });
  assert.deepEqual(G.pay, [8, -4, -2, -2]);
  assert.equal(T.check(G, 1, { tiles: tiles("天' 地'"), up: true }), 'notCombo');
  assert.equal(T.check(G, 2, { tiles: tiles('九a 九b'), up: true }), 'zunFollow');
});

test('a player who has won nothing can’t win a one-tile last trick', () => {
  const G = T.newDeal({ banker: 0 }, D.rng(3));
  G.hands = [tiles('地'), tiles('天'), tiles('人'), tiles('和')];
  G.won = [7, 0, 1, 0]; G.turn = 0;
  T.play(G, { tiles: tiles('地'), up: true });
  assert.equal(T.check(G, 1, { tiles: tiles('天'), up: true }), 'blocked');
  T.play(G, { tiles: tiles('天'), up: false });
  T.play(G, { tiles: tiles('人'), up: false });
  assert.equal(T.play(G, { tiles: tiles('和'), up: false }), 'done');
  assert.equal(G.result.winner, 0);
  assert.equal(G.result.special, 'eight');
  assert.equal(G.banker, 0);
  T.newDeal(G, D.rng(4));
  assert.equal(G.banker, 0, 'the winner is the next banker');
});

test('whole deals between computer players: payments add up to zero, every tile played once', () => {
  for (const level of ['easy', 'normal']) {
    for (let seed = 1; seed <= (level === 'easy' ? 200 : 15); seed++) {
      const G = T.newDeal({}, D.rng(seed)), rand = D.rng(seed * 5);
      let moves = 0;
      while (G.phase === 'play') { T.play(G, T.cpuMove(G, G.turn, level, rand)); moves++; }
      assert.equal(moves % 4, 0);
      assert.equal(G.won.reduce((a, x) => a + x), 8);
      assert.equal(G.result.pay.reduce((a, x) => a + x), 0);
      assert.ok(G.won[G.result.winner] >= 2 || G.lastTrick.n >= 2, 'a winner has won something before');
      assert.equal(G.up.filter(Boolean).length + G.gone.filter(x => x >= 0).length, 32);
    }
  }
});

test('normal players beat easy ones', () => {
  let normal = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const G = T.newDeal({}, D.rng(1000 + seed)), rand = D.rng(seed);
    while (G.phase === 'play') T.play(G, T.cpuMove(G, G.turn, G.turn % 2 ? 'easy' : 'normal', rand, 16));
    normal += G.result.pay[0] + G.result.pay[2];
  }
  assert.ok(normal > 40, 'normal team won ' + normal);
});
