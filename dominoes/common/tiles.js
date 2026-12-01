'use strict';
// Chinese dominoes, shared by every domino game here: the 32 tiles, shuffling, a seeded random source and
// subsets. No DOM: `Tiles` in the page, `module.exports` in Node (the tests).
//
// A tile is a number 0..31. Tiles 0..21 are the civil (文) tiles, two of each of 11 kinds; 22..31 the
// military (武) tiles, one of each of 10 kinds. A tile's kind is 0..20 (KINDS): [top pips, bottom pips,
// civil?, rank]. Civil ranks run 0 天 (high) to 10 伶冧六; military tiles rank by group: 0 九, 1 八, 2 七,
// 3 六 (二四), 4 五, 5 三 (丁三). The smaller number is on top, as on real tiles.
(function (root, factory) {
  const m = factory();
  if (typeof module === 'object' && module.exports) module.exports = m;
  else root.Tiles = m;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  const KINDS = [
    [6, 6, 1, 0], [1, 1, 1, 1], [4, 4, 1, 2], [1, 3, 1, 3], [5, 5, 1, 4], [3, 3, 1, 5],
    [2, 2, 1, 6], [5, 6, 1, 7], [4, 6, 1, 8], [1, 6, 1, 9], [1, 5, 1, 10],
    [3, 6, 0, 0], [4, 5, 0, 0], [3, 5, 0, 1], [2, 6, 0, 1], [3, 4, 0, 2], [2, 5, 0, 2],
    [2, 4, 0, 3], [2, 3, 0, 4], [1, 4, 0, 4], [1, 2, 0, 5],
  ];
  const kind = t => (t < 22 ? t >> 1 : t - 11);
  const civ = t => t < 22;
  const rank = t => KINDS[kind(t)][3];
  const pips = t => KINDS[kind(t)][0] + KINDS[kind(t)][1];
  const ZUN3 = 31, ZUN6 = 28;               // 丁三 (1-2) and 二四 (2-4)
  // Strongest first: civil by rank, then military.
  const order = t => (civ(t) ? rank(t) : 11 + rank(t));
  const sortHand = h => h.sort((a, b) => order(a) - order(b) || a - b);
  const all = () => Array.from({ length: 32 }, (_, i) => i);

  // A seeded random source (mulberry32), so tests and saved deals reproduce.
  function rng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(a, rand = Math.random) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  // All k-element subsets of the indices 0..n-1, as bitmasks.
  function combos(n, k) {
    const out = [];
    const rec = (start, left, mask) => {
      if (!left) { out.push(mask); return; }
      for (let i = start; i <= n - left; i++) rec(i + 1, left - 1, mask | (1 << i));
    };
    rec(0, k, 0);
    return out;
  }
  const pick = (items, mask) => items.filter((_, i) => mask & (1 << i));

  return { KINDS, kind, civ, rank, pips, ZUN3, ZUN6, order, sortHand, all, rng, shuffle, combos, pick };
});
