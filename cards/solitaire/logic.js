'use strict';
// Solitaire (Klondike): the rules. No DOM: `Solitaire` in the page, `module.exports` in Node.
//
// Seven columns of 1..7 cards, the top one face up; the rest is the stock. Build columns down in
// alternating colours (only a K, or a run starting with one, goes into an empty column), and the four
// foundations up by suit from A to K. Options: turn 1 or 3 cards from the stock at a time, and how many
// times you may go through the stock (0 = no limit).
//
// S = { opts: {draw, passes}, stock: [c], waste: [c], found: [[c] × 4 (by suit)], cols: [[{c, up}] × 7],
//       pass: 1.., moves, undo: [snapshots] }
(function (root, factory) {
  const m = factory(root.Deck || require('../common/deck.js'));
  if (typeof module === 'object' && module.exports) module.exports = m;
  else root.Solitaire = m;
})(typeof window !== 'undefined' ? window : globalThis, function (D) {
  function newGame(opts, rand = Math.random) {
    const deck = D.shuffle(D.fullDeck(), rand);
    const cols = [];
    for (let i = 0; i < 7; i++) cols.push(deck.splice(0, i + 1).map((c, j) => ({ c, up: j === i })));
    return { opts: { draw: opts.draw === 3 ? 3 : 1, passes: opts.passes | 0 }, stock: deck.reverse(), waste: [],
      found: [[], [], [], []], cols, pass: 1, moves: 0, undo: [] };
  }
  const top = a => a[a.length - 1];
  // Can card c go on the foundation of its suit / on column col?
  const toFound = (S, c) => S.found[D.suit(c)].length === D.rank(c) - 1;
  function toCol(S, c, col) {
    const t = top(S.cols[col]);
    if (!t) return D.rank(c) === 13;
    return t.up && D.rank(t.c) === D.rank(c) + 1 && D.isRed(t.c) !== D.isRed(c);
  }
  // Where things come from: { pile: 'waste' } | { pile: 'found', i } | { pile: 'col', i, at } (at: index of the run's first card).
  function cardsAt(S, from) {
    if (from.pile === 'waste') return S.waste.length ? [top(S.waste)] : [];
    if (from.pile === 'found') return S.found[from.i].length ? [top(S.found[from.i])] : [];
    const col = S.cols[from.i];
    if (from.at < 0 || from.at >= col.length || !col[from.at].up) return [];
    return col.slice(from.at).map(x => x.c);
  }
  // Is moving from → to legal? to: { pile: 'found' } | { pile: 'col', i }
  function canMove(S, from, to) {
    const cs = cardsAt(S, from);
    if (!cs.length) return false;
    if (to.pile === 'found') return cs.length === 1 && from.pile !== 'found' && toFound(S, cs[0]);
    if (from.pile === 'col' && from.i === to.i) return false;
    return toCol(S, cs[0], to.i);
  }
  const snap = S => JSON.stringify({ stock: S.stock, waste: S.waste, found: S.found, cols: S.cols, pass: S.pass, moves: S.moves });
  function remember(S) { S.undo.push(snap(S)); if (S.undo.length > 300) S.undo.shift(); }
  function undo(S) {
    const u = S.undo.pop(); if (!u) return false;
    Object.assign(S, JSON.parse(u));
    return true;
  }
  // Make a move (checked). Turns the card left on top of a column face up. Returns false if not legal.
  function move(S, from, to) {
    if (!canMove(S, from, to)) return false;
    remember(S);
    const cs = cardsAt(S, from);
    if (from.pile === 'waste') S.waste.pop();
    else if (from.pile === 'found') S.found[from.i].pop();
    else { S.cols[from.i].length = from.at; const t = top(S.cols[from.i]); if (t) t.up = true; }
    if (to.pile === 'found') S.found[D.suit(cs[0])].push(cs[0]);
    else S.cols[to.i].push(...cs.map(c => ({ c, up: true })));
    S.moves++;
    return true;
  }
  // Tapping the stock: turn cards over, or put the waste back when the stock is empty (if passes are left).
  const canRecycle = S => !S.stock.length && S.waste.length > 0 && (!S.opts.passes || S.pass < S.opts.passes);
  function stockTap(S) {
    if (S.stock.length) {
      remember(S);
      for (let i = 0; i < S.opts.draw && S.stock.length; i++) S.waste.push(S.stock.pop());
      S.moves++;
      return 'draw';
    }
    if (canRecycle(S)) {
      remember(S);
      S.stock = S.waste.reverse(); S.waste = []; S.pass++; S.moves++;
      return 'recycle';
    }
    return null;
  }
  // The move a tap on a card makes: the foundation if it can, else a column (one that isn't empty,
  // then an empty one; never pointlessly moving a K from one empty spot to another).
  function bestTarget(S, from) {
    const cs = cardsAt(S, from);
    if (!cs.length) return null;
    if (cs.length === 1 && from.pile !== 'found' && toFound(S, cs[0])) return { pile: 'found' };
    const order = [];
    for (let i = 0; i < 7; i++) if (S.cols[i].length) order.push(i);
    for (let i = 0; i < 7; i++) if (!S.cols[i].length) order.push(i);
    for (const i of order) {
      if (!canMove(S, from, { pile: 'col', i })) continue;
      if (!S.cols[i].length && from.pile === 'col' && from.at === 0) continue;
      return { pile: 'col', i };
    }
    return null;
  }
  const won = S => S.found.every(f => f.length === 13);
  // Everything is face up and turned out: the rest can be played for you.
  const canFinish = S => !won(S) && !S.stock.length && !S.waste.length && S.cols.every(col => col.every(x => x.up));
  // One step of finishing: the lowest card that can go up. Returns the move made, or null.
  function finishStep(S) {
    let best = null;
    for (let i = 0; i < 7; i++) {
      const t = top(S.cols[i]);
      if (t && toFound(S, t.c) && (!best || D.rank(t.c) < best.r)) best = { r: D.rank(t.c), from: { pile: 'col', i, at: S.cols[i].length - 1 } };
    }
    if (!best) return null;
    move(S, best.from, { pile: 'found' });
    return best.from;
  }
  // Any move left at all? (Used to tell you when you're stuck.)
  function anyMove(S) {
    if (S.stock.length || canRecycle(S)) return true;
    const froms = [{ pile: 'waste' }];
    for (let i = 0; i < 7; i++) S.cols[i].forEach((x, at) => { if (x.up) froms.push({ pile: 'col', i, at }); });
    return froms.some(f => {
      const t = bestTarget(S, f);
      // A run moving onto a same-rank card elsewhere (that just swaps places) doesn't count as progress.
      return t && !(f.pile === 'col' && t.pile === 'col' && f.at > 0 && S.cols[f.i][f.at - 1].up);
    });
  }

  return { newGame, cardsAt, canMove, move, undo, stockTap, canRecycle, bestTarget, won, canFinish, finishStep, anyMove, toFound };
});
