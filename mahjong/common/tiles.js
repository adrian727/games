'use strict';
// The tiles every mahjong game here uses, with no DOM: kinds, walls, sets, and how far a hand is from
// winning. `MahjongTiles` in the page, `module.exports` in Node (tests).
//
// Tiles are numbers ("kinds"): 0-8 characters 1-9, 9-17 dots 1-9, 18-26 bamboo 1-9, 27-30 East South
// West North, 31 red, 32 green, 33 white dragon; 34-37 flowers (plum, orchid, chrysanthemum, bamboo,
// numbered 1-4) and 38-41 seasons (spring, summer, autumn, winter, 1-4). Four of each of 0-33 and one of
// each flower and season: 144 tiles, or 136 without the flowers.
// Seats 0-3 play in that order (0 is the person; 1 sits on their right). Winds: 0 East .. 3 North.
(function (root) {

const isSuit = k => k < 27;
const suitOf = k => (k < 27 ? Math.floor(k / 9) : 3);
const numOf = k => (k % 9) + 1;
const isHonor = k => k >= 27 && k < 34;
const isWind = k => k >= 27 && k <= 30;
const isDragon = k => k >= 31 && k <= 33;
const isFlower = k => k >= 34;
const isTerminal = k => k < 27 && (k % 9 === 0 || k % 9 === 8);
const isOrphan = k => isTerminal(k) || isHonor(k);
const isSimple = k => k < 27 && !isTerminal(k);
const ORPHANS = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];
const flowerNum = f => ((f - 34) % 4) + 1;

function shuffle(a, rand = Math.random) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
// A seeded random source (tests and debug deals), so a game can be played again.
function rng(seed) { return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296); }
// A shuffled wall: 144 tiles, or 136 with flowers: false.
function newWall(rand, flowers = true) {
  const w = [];
  for (let k = 0; k < 34; k++) w.push(k, k, k, k);
  if (flowers) for (let f = 34; f < 42; f++) w.push(f);
  return shuffle(w, rand);
}
// Tiles in a short notation, for tests: "123m 55p 789s 111z" (m characters, p dots, s bamboo, z honours:
// 1-4 East..North, 5 red, 6 green, 7 white; f flowers 1-8: plum..bamboo, spring..winter).
function parse(str) {
  const out = [];
  for (const grp of str.trim().split(/\s+/)) {
    if (!grp) continue;
    const suit = 'mpszf'.indexOf(grp.at(-1));
    for (const d of grp.slice(0, -1)) out.push(suit === 4 ? 33 + +d : suit * 9 + (+d - 1));
  }
  return out;
}
function countsOf(tiles) {
  const c = new Array(34).fill(0);
  for (const k of tiles) if (k < 34) c[k]++;
  return c;
}
// A meld: { type: 'chow'|'pung'|'kong', tile (the lowest), concealed? (a concealed kong), from? (who discarded it) }.
function meldTiles(m) {
  if (m.type === 'chow') return [m.tile, m.tile + 1, m.tile + 2];
  return new Array(m.type === 'kong' ? 4 : 3).fill(m.tile);
}
const isExposed = m => !(m.type === 'kong' && m.concealed);
function removeN(hand, k, n) {
  for (let i = 0; i < n; i++) { const j = hand.indexOf(k); if (j < 0) throw new Error('tile not in hand: ' + k); hand.splice(j, 1); }
}
// The chows a hand could make with tile: the lowest tile of each.
function chowStarts(hand, tile) {
  const out = [];
  if (!isSuit(tile)) return out;
  for (let st = tile - 2; st <= tile; st++) {
    if (st < 0 || suitOf(st) !== suitOf(tile) || st % 9 > 6) continue;
    if ([st, st + 1, st + 2].every(k => k === tile || hand.includes(k))) out.push(st);
  }
  return out;
}

// ---------- winning hands ----------
// Every way to split counts c into a pair plus exactly n sets: [{ pair, sets: [{ type: 'pung'|'chow', tile }] }].
function decompose(c, n) {
  const out = [], sets = [];
  function rec(i) {
    while (i < 34 && !c[i]) i++;
    if (i === 34) { if (sets.length === n) out.push(sets.slice()); return; }
    if (sets.length >= n) return;
    if (c[i] >= 3) { c[i] -= 3; sets.push({ type: 'pung', tile: i }); rec(i); sets.pop(); c[i] += 3; }
    if (isSuit(i) && i % 9 <= 6 && c[i + 1] && c[i + 2]) {
      c[i]--; c[i + 1]--; c[i + 2]--; sets.push({ type: 'chow', tile: i });
      rec(i);
      sets.pop(); c[i]++; c[i + 1]++; c[i + 2]++;
    }
  }
  const res = [];
  for (let p = 0; p < 34; p++) {
    if (c[p] < 2) continue;
    c[p] -= 2; out.length = 0; rec(0); c[p] += 2;
    for (const s of out) res.push({ pair: p, sets: s });
  }
  return res;
}
function isThirteenOrphans(c) {
  let sum = 0;
  for (let k = 0; k < 34; k++) sum += c[k];
  return sum === 14 && ORPHANS.every(k => c[k] >= 1) && ORPHANS.reduce((a, k) => a + c[k], 0) === 14;
}
// Seven different pairs (fourteen tiles, nothing claimed).
function isSevenPairs(c) {
  let pairs = 0, sum = 0;
  for (let k = 0; k < 34; k++) { sum += c[k]; if (c[k] === 2) pairs++; }
  return sum === 14 && pairs === 7;
}
function isNineGates(c) {
  for (let s = 0; s < 3; s++) {
    const b = s * 9;
    let n = 0;
    for (let i = 0; i < 9; i++) n += c[b + i];
    if (n !== 14) continue;
    if (c[b] >= 3 && c[b + 8] >= 3 && [1, 2, 3, 4, 5, 6, 7].every(i => c[b + i] >= 1)) return true;
  }
  return false;
}
// The kinds that would complete a hand of n sets and a pair from counts c (one tile short of it).
// sevenPairs / orphans: also count those special hands (only with nothing claimed).
function waitsOf(c, n, special = {}) {
  const out = [];
  for (let w = 0; w < 34; w++) {
    if (c[w] >= 4) continue;
    c[w]++;
    if (decompose(c, n).length || (special.sevenPairs && n === 4 && isSevenPairs(c)) || (special.orphans && n === 4 && isThirteenOrphans(c))) out.push(w);
    c[w]--;
  }
  return out;
}

// ---------- how far a hand is from winning (for the computer players) ----------
// Tiles still needed to make n sets and a pair from counts c (0 = complete; 1 = ready).
function needStd(c, n) {
  let total = 0;
  for (let k = 0; k < 34; k++) total += c[k];
  let best = 99, sets = 0, parts = 0, pair = 0;
  function score() {
    let singles = total - 3 * sets - 2 * parts - 2 * pair, need = parts;
    for (let i = sets + parts; i < n; i++) { if (singles > 0) { singles--; need += 2; } else need += 3; }
    if (!pair) need += singles > 0 ? 1 : 2;
    if (need < best) best = need;
  }
  function rec(i) {
    while (i < 34 && !c[i]) i++;
    if (i >= 34) { score(); return; }
    const room = sets + parts < n, suit = isSuit(i), r = i % 9;
    if (room && c[i] >= 3) { c[i] -= 3; sets++; rec(i); sets--; c[i] += 3; }
    if (room && suit && r <= 6 && c[i + 1] && c[i + 2]) {
      c[i]--; c[i + 1]--; c[i + 2]--; sets++; rec(i); sets--; c[i]++; c[i + 1]++; c[i + 2]++;
    }
    if (c[i] >= 2) {
      if (!pair) { c[i] -= 2; pair = 1; rec(i); pair = 0; c[i] += 2; }
      if (room) { c[i] -= 2; parts++; rec(i); parts--; c[i] += 2; }
    }
    if (room && suit && r <= 7 && c[i + 1]) { c[i]--; c[i + 1]--; parts++; rec(i); parts--; c[i]++; c[i + 1]++; }
    if (room && suit && r <= 6 && c[i + 2]) { c[i]--; c[i + 2]--; parts++; rec(i); parts--; c[i]++; c[i + 2]++; }
    const keep = c[i]; c[i] = 0; rec(i + 1); c[i] = keep;
  }
  rec(0);
  return best;
}
// The same, using pungs only.
function needPung(c, n) {
  let total = 0, trips = 0, pairs = 0;
  for (let k = 0; k < 34; k++) { total += c[k]; if (c[k] >= 3) trips++; else if (c[k] === 2) pairs++; }
  const sets = Math.min(trips, n);
  const head = pairs > 0 ? 1 : 0;
  const parts = Math.min(pairs - head, n - sets);
  let singles = total - 3 * sets - 2 * parts - 2 * head, need = parts;
  for (let i = sets + parts; i < n; i++) { if (singles > 0) { singles--; need += 2; } else need += 3; }
  if (!head) need += singles > 0 ? 1 : 2;
  return need;
}
function needOrphans(c) {
  let kinds = 0, pair = 0;
  for (const k of ORPHANS) { if (c[k]) kinds++; if (c[k] >= 2) pair = 1; }
  return 14 - kinds - pair;
}
// Seven different pairs.
function needPairs(c) {
  let pairs = 0, kinds = 0;
  for (let k = 0; k < 34; k++) { if (c[k]) kinds++; if (c[k] >= 2) pairs++; }
  return 7 - pairs + Math.max(0, 7 - kinds);
}

const api = { ORPHANS, isSuit, suitOf, numOf, isHonor, isWind, isDragon, isFlower, isTerminal, isOrphan, isSimple, flowerNum,
  shuffle, rng, newWall, parse, countsOf, meldTiles, isExposed, removeN, chowStarts, decompose, isThirteenOrphans, isSevenPairs,
  isNineGates, waitsOf, needStd, needPung, needOrphans, needPairs };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else root.MahjongTiles = api;
})(typeof window !== 'undefined' ? window : globalThis);
