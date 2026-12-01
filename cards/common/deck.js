'use strict';
// Playing cards shared by every card game here: card numbers, shuffling, a seeded random source and
// card notation. No DOM: `Deck` in the page, `module.exports` in Node (the tests).
//
// A card is a number 0..51: suit * 13 + (rank - 1).
//   rank 1..13: 1 = A, 2..10, 11 = J, 12 = Q, 13 = K
//   suit 0..3:  0 ♦ diamonds, 1 ♣ clubs, 2 ♥ hearts, 3 ♠ spades (Big Two's order, lowest first)
(function (root, factory) {
  const m = factory();
  if (typeof module === 'object' && module.exports) module.exports = m;
  else root.Deck = m;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  const rank = c => (c % 13) + 1;
  const suit = c => Math.floor(c / 13);
  const card = (r, s) => s * 13 + r - 1;
  const isRed = c => suit(c) === 0 || suit(c) === 2;
  const RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const SUITS = ['♦', '♣', '♥', '♠'];
  const label = c => RANKS[rank(c)] + SUITS[suit(c)];

  const fullDeck = () => Array.from({ length: 52 }, (_, i) => i);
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
  // Deal a shuffled deck into `players` hands of `each` cards.
  function deal(players, each, rand = Math.random) {
    const d = shuffle(fullDeck(), rand);
    return Array.from({ length: players }, (_, p) => d.slice(p * each, p * each + each));
  }
  // "3D TS AH 2C": rank (A 2-9 T J Q K, or 10) then suit (D C H S). For tests.
  function parse(str) {
    return str.trim().split(/\s+/).filter(Boolean).map(tok => {
      const s = 'DCHS'.indexOf(tok.at(-1).toUpperCase());
      const rs = tok.slice(0, -1).toUpperCase();
      const r = rs === 'T' || rs === '10' ? 10 : 'A23456789TJQK'.indexOf(rs) + 1;
      if (s < 0 || r < 1) throw new Error('bad card ' + tok);
      return card(r, s);
    });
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
  const pick = (cards, mask) => cards.filter((_, i) => mask & (1 << i));

  return { rank, suit, card, isRed, RANKS, SUITS, label, fullDeck, rng, shuffle, deal, parse, combos, pick };
});
