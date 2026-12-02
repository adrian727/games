'use strict';
// Mahjong solitaire (麻將對對碰), with no DOM: the layouts, which tiles are free, dealing a board that can
// always be cleared, reshuffling, and finding pairs. `Solitaire` in the page; module.exports in Node.
//
// A tile sits at (x, y, z): x and y in half-tile steps (a tile covers x..x+2, y..y+2), z its level. It is
// free when nothing lies on it and its left or right side is open. Two free tiles of the same kind make a
// pair; any two flowers make a pair, and so do any two seasons.
(function (root, T) {

// Layouts: levels drawn as rows of '#' (one tile each), shifted by dx, dy half steps. All original.
const LAYOUTS = {
  cross: [
    { rows: ['...####...', '...####...', '##########', '##########', '...####...', '...####...'] },
    { rows: ['....##....', '....##....', '.########.', '.########.', '....##....', '....##....'] },
    { rows: ['...####...', '...####...'], dy: 4 },
    { rows: ['....##....'], dy: 5 },
  ],
  pyramid: [
    { rows: ['########', '########', '########', '########', '########', '########'] },
    { rows: ['######', '######', '######', '######'], dx: 2, dy: 2 },
    { rows: ['####', '####'], dx: 4, dy: 4 },
    { rows: ['##'], dx: 6, dy: 5 },
  ],
  towers: [
    { rows: ['##########', '##########', '##########', '##########'] },
    { rows: ['###....###', '##########', '##########', '###....###'] },
    { rows: ['##.....##', '##.....##', '##.....##'], dx: 1, dy: 1 },
    { rows: ['#......#', '#......#'], dx: 2, dy: 2 },
  ],
  butterfly: [
    { rows: ['###.....###', '####.#.####', '###########', '####.#.####', '###.....###'] },
    { rows: ['##.......##', '###..#..###', '###..#..###', '###..#..###', '##.......##'] },
    { rows: ['.#...#...#.', '.#...#...#.', '.#...#...#.'], dy: 2 },
    { rows: ['#'], dx: 10, dy: 4 },
  ],
  mountain: [
    { rows: ['############', '############', '############', '############', '############', '############', '############', '############'] },
    { rows: ['########', '########', '########', '########'], dx: 4, dy: 4 },
    { rows: ['######', '######'], dx: 6, dy: 6 },
    { rows: ['##', '##'], dx: 10, dy: 6 },
  ],
};
const ORDER = ['cross', 'pyramid', 'towers', 'butterfly', 'mountain'];

// The places of a layout: [{ x, y, z }], turned a quarter (x and y swapped) when flip is set, for tall screens.
function places(name, flip = false) {
  const out = [];
  LAYOUTS[name].forEach((lv, z) => lv.rows.forEach((row, r) => [...row].forEach((ch, col) => {
    if (ch !== '#') return;
    const x = col * 2 + (lv.dx || 0), y = r * 2 + (lv.dy || 0);
    out.push(flip ? { x: y, y: x, z } : { x, y, z });
  })));
  return out;
}
// For each place, the places on top of it and the ones touching its left and right sides.
function neighbours(ps) {
  return ps.map(p => {
    const above = [], left = [], right = [];
    ps.forEach((q, j) => {
      const ox = Math.abs(q.x - p.x) < 2, oy = Math.abs(q.y - p.y) < 2;
      if (q.z === p.z + 1 && ox && oy) above.push(j);
      if (q.z === p.z && oy && q.x === p.x - 2) left.push(j);
      if (q.z === p.z && oy && q.x === p.x + 2) right.push(j);
    });
    return { above, left, right };
  });
}
const group = k => (k >= 38 ? 38 : k >= 34 ? 34 : k); // flowers match flowers, seasons match seasons
const matches = (a, b) => group(a) === group(b);
function isFree(nb, gone, i) {
  const n = nb[i], g = j => gone[j];
  return !gone[i] && n.above.every(g) && (n.left.every(g) || n.right.every(g));
}
const freeList = (nb, gone) => gone.map((_, i) => i).filter(i => isFree(nb, gone, i));

// Pairs of tiles: 144 tiles make 72 pairs (each kind two pairs, flowers two, seasons two). A board of n
// tiles uses n / 2 of them at random.
function tilePairs(n, rand) {
  const pairs = [];
  for (let k = 0; k < 34; k++) pairs.push([k, k], [k, k]);
  pairs.push([34, 35], [36, 37], [38, 39], [40, 41]);
  return T.shuffle(pairs, rand).slice(0, n / 2);
}
// Give the places in `open` (indices; the rest are gone) the tile pairs so the board can be cleared: take
// away random free pairs until none are left, then put the tiles back in that order.
function fill(nb, open, pairs, rand) {
  for (let tries = 0; tries < 500; tries++) {
    const gone = nb.map((_, i) => !open.includes(i)), order = [];
    for (;;) {
      const free = freeList(nb, gone);
      if (free.length < 2) break;
      T.shuffle(free, rand);
      const a = free[0], b = free[1];
      gone[a] = gone[b] = true; order.push([a, b]);
    }
    if (order.length * 2 !== open.length) continue;
    const kinds = new Array(nb.length).fill(null), ps = T.shuffle(pairs.slice(), rand);
    order.forEach(([a, b], i) => { kinds[a] = ps[i][0]; kinds[b] = ps[i][1]; });
    return kinds;
  }
  return null;
}
// A new board: { layout, flip, ps (places), kinds, gone, history }.
function deal(layout, flip, rand = Math.random) {
  const ps = places(layout, flip), nb = neighbours(ps);
  const kinds = fill(nb, ps.map((_, i) => i), tilePairs(ps.length, rand), rand);
  return { layout, flip, ps, kinds, gone: ps.map(() => false), history: [], shuffles: 0 };
}
// Shuffle the tiles left so the board can still be cleared.
function reshuffle(S, rand = Math.random) {
  const nb = neighbours(S.ps), open = S.gone.map((g, i) => (g ? -1 : i)).filter(i => i >= 0);
  const byGroup = {};
  for (const i of open) (byGroup[group(S.kinds[i])] ||= []).push(S.kinds[i]);
  const pairs = [];
  for (const g in byGroup) { const ks = byGroup[g]; for (let i = 0; i < ks.length; i += 2) pairs.push([ks[i], ks[i + 1]]); }
  const kinds = fill(nb, open, pairs, rand);
  if (!kinds) return false; // the places left can't be cleared in any order (a tile still on top of another): undo first
  S.history.push({ kinds: S.kinds.slice() });
  for (const i of open) S.kinds[i] = kinds[i];
  S.shuffles++;
  return true;
}
// Every pair you could take now.
function moves(S, nb = neighbours(S.ps)) {
  const free = freeList(nb, S.gone), out = [];
  for (let a = 0; a < free.length; a++) for (let b = a + 1; b < free.length; b++) if (matches(S.kinds[free[a]], S.kinds[free[b]])) out.push([free[a], free[b]]);
  return out;
}
function take(S, a, b, nb = neighbours(S.ps)) {
  if (a === b || !isFree(nb, S.gone, a) || !isFree(nb, S.gone, b) || !matches(S.kinds[a], S.kinds[b])) return false;
  S.gone[a] = S.gone[b] = true;
  S.history.push([a, b]);
  return true;
}
// Undo the last pair taken, or the last shuffle. history: [a, b] pairs and { kinds } before each shuffle.
function undo(S) {
  const last = S.history.pop();
  if (!last) return false;
  if (last.kinds) S.kinds = last.kinds;
  else S.gone[last[0]] = S.gone[last[1]] = false;
  return true;
}
const left = S => S.gone.filter(g => !g).length;

const api = { LAYOUTS, ORDER, places, neighbours, matches, isFree, freeList, tilePairs, fill, deal, reshuffle, moves, take, undo, left };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else root.Solitaire = api;
})(typeof window !== 'undefined' ? window : globalThis,
  typeof MahjongTiles !== 'undefined' ? MahjongTiles : require('../common/tiles.js'));
