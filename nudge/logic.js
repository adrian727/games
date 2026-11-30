// Nudge's rules, with no DOM: used by the page (game.js) and by the tests (node --test).
//
// The board is 16 cells, index r * 4 + c (r = 0 is the top row). A cell holds a tile {id, v} or null.
// Two modes share everything except how a line moves and where new tiles come from:
//   step  - every tile moves one cell; 1 + 2 make 3, then equal tiles of 3 or more merge (3+3=6, 6+6=12...).
//           The new tile enters at the back edge of a line that moved, and is known in advance (`next`).
//   glide - tiles slide as far as they can; equal tiles merge once per move (2+2=4...).
//           The new tile (2, or 4 one time in ten) appears in a random empty cell.
(function (root) {
  'use strict';
  const N = 4;
  const DIRS = ['up', 'right', 'down', 'left'];

  // The four lines a move works on, each listed from the front (the edge tiles move towards) to the back.
  function lines(dir) {
    const out = [];
    for (let L = 0; L < N; L++) {
      const cells = [];
      for (let i = 0; i < N; i++) {
        let r, c;
        if (dir === 'left') { r = L; c = i; }
        else if (dir === 'right') { r = L; c = N - 1 - i; }
        else if (dir === 'up') { r = i; c = L; }
        else { r = N - 1 - i; c = L; }
        cells.push(r * N + c);
      }
      out.push(cells);
    }
    return out;
  }

  // Step mode: can tile b move into the cell holding a?
  function stepMerge(a, b) {
    return (a.v < 3 && b.v < 3 && a.v + b.v === 3) || (a.v >= 3 && a.v === b.v);
  }

  // Each line function takes the line's tiles (front first) and returns
  // {out, dest: Map(id -> position), merges: [{pos, ids, tile}], gained, moved}.

  // Step: the frontmost tile that can move one cell does, and every tile behind it follows by one cell.
  function stepLine(t, mk) {
    const out = t.slice(), dest = new Map(), merges = [];
    for (let i = 1; i < N; i++) {
      const a = out[i - 1], b = out[i];
      if (!b || (a && !stepMerge(a, b))) continue;
      let gained = 0;
      if (a) {
        const m = mk(a.v + b.v);
        merges.push({ pos: i - 1, ids: [a.id, b.id], tile: m });
        dest.set(a.id, i - 1);
        out[i - 1] = m; gained = m.v;
      } else out[i - 1] = b;
      dest.set(b.id, i - 1);
      for (let j = i + 1; j < N; j++) { out[j - 1] = out[j]; if (out[j]) dest.set(out[j].id, j - 1); }
      out[N - 1] = null;
      return { out, dest, merges, gained, moved: true };
    }
    return { out, dest, merges, gained: 0, moved: false };
  }

  // Glide: compact towards the front; a pair of equal neighbours merges once.
  function glideLine(t, mk) {
    const tiles = [];
    t.forEach((x, i) => { if (x) tiles.push({ x, i }); });
    const out = new Array(N).fill(null), dest = new Map(), merges = [];
    let pos = 0, gained = 0, moved = false;
    for (let k = 0; k < tiles.length; k++, pos++) {
      const cur = tiles[k], nxt = tiles[k + 1];
      if (nxt && nxt.x.v === cur.x.v) {
        const m = mk(cur.x.v * 2);
        merges.push({ pos, ids: [cur.x.id, nxt.x.id], tile: m });
        dest.set(cur.x.id, pos); dest.set(nxt.x.id, pos);
        out[pos] = m; gained += m.v; moved = true; k++;
      } else {
        out[pos] = cur.x; dest.set(cur.x.id, pos);
        if (cur.i !== pos) moved = true;
      }
    }
    return { out, dest, merges, gained, moved };
  }

  // Apply a move. mk(v) makes a new tile (the merged results). Returns the new board plus what the page
  // needs to animate it: anims [{id, to}], merges [{cell, ids, tile}], and which lines moved.
  function move(board, dir, mode, mk) {
    const fn = mode === 'step' ? stepLine : glideLine;
    const nb = board.slice(), anims = [], merges = [], movedLines = [];
    let gained = 0;
    lines(dir).forEach((cells, L) => {
      const r = fn(cells.map(k => board[k]), mk);
      if (!r.moved) return;
      movedLines.push(L);
      r.out.forEach((x, i) => { nb[cells[i]] = x; });
      for (const [id, p] of r.dest) anims.push({ id, to: cells[p] });
      for (const m of r.merges) merges.push({ cell: cells[m.pos], ids: m.ids, tile: m.tile });
      gained += r.gained;
    });
    return { board: nb, moved: movedLines.length > 0, anims, merges, movedLines, gained };
  }

  const probe = v => ({ id: -1, v });
  const canMove = (board, mode) => DIRS.some(d => move(board, d, mode, probe).moved);
  // Step mode: where the new tile enters after a move that moved line L (that line's back cell, now empty).
  const backCell = (dir, L) => lines(dir)[L][N - 1];
  const emptyCells = board => board.map((x, k) => (x ? -1 : k)).filter(k => k >= 0);
  const maxTile = board => board.reduce((m, x) => (x && x.v > m ? x.v : m), 0);

  function shuffle(a, rng) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  // Step mode deals its 1s, 2s and 3s from a shuffled deck of twelve, so they stay balanced.
  const newDeck = rng => shuffle([1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3], rng);
  // The next Step tile. Once a 48 exists, one draw in 21 is a bonus tile: 6 up to an eighth of the largest.
  function drawNext(state, rng) {
    const max = maxTile(state.board);
    if (max >= 48 && rng() < 1 / 21) {
      const opts = [];
      for (let v = 6; v <= max / 8; v *= 2) opts.push(v);
      return { v: opts[Math.floor(rng() * opts.length)], bonus: true };
    }
    if (!state.deck.length) state.deck = newDeck(rng);
    return { v: state.deck.pop(), bonus: false };
  }
  // Step mode's score: each tile of 3 or more is worth 3^(doublings from 3, plus one): 3 -> 3, 6 -> 9, 12 -> 27...
  const tileScore = v => (v >= 3 ? Math.pow(3, Math.log2(v / 3) + 1) : 0);
  const stepScore = board => board.reduce((s, x) => s + (x ? tileScore(x.v) : 0), 0);

  const api = { N, DIRS, lines, stepMerge, stepLine, glideLine, move, canMove, backCell, emptyCells, maxTile,
    shuffle, newDeck, drawNext, tileScore, stepScore };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.NudgeLogic = api;
})(this);
