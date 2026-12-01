'use strict';
// Solitaire (Klondike) rules tests: node --test (inside cards/)
const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../common/deck.js');
const K = require('../solitaire/logic.js');
const P = s => D.parse(s)[0];

test('the deal: 28 cards in seven columns, top cards up, 24 in the stock', () => {
  const S = K.newGame({ draw: 1 }, D.rng(1));
  assert.deepEqual(S.cols.map(c => c.length), [1, 2, 3, 4, 5, 6, 7]);
  assert.ok(S.cols.every(c => c.at(-1).up && c.slice(0, -1).every(x => !x.up)));
  assert.equal(S.stock.length, 24);
});

test('building: down in alternating colours, kings into empty columns, foundations up by suit', () => {
  const S = K.newGame({ draw: 1 }, D.rng(1));
  S.cols = [[{ c: P('8S'), up: true }], [{ c: P('7H'), up: true }], [{ c: P('7C'), up: true }], [], [], [], [{ c: P('KD'), up: true }]];
  assert.ok(K.canMove(S, { pile: 'col', i: 1, at: 0 }, { pile: 'col', i: 0 }));
  assert.ok(!K.canMove(S, { pile: 'col', i: 2, at: 0 }, { pile: 'col', i: 0 }));
  assert.ok(!K.canMove(S, { pile: 'col', i: 1, at: 0 }, { pile: 'col', i: 3 }));
  assert.ok(K.canMove(S, { pile: 'col', i: 6, at: 0 }, { pile: 'col', i: 3 }));
  S.waste = [P('AH')];
  assert.deepEqual(K.bestTarget(S, { pile: 'waste' }), { pile: 'found' });
  K.move(S, { pile: 'waste' }, { pile: 'found' });
  assert.ok(K.toFound(S, P('2H')) && !K.toFound(S, P('2D')));
});

test('moving a run turns the card beneath it face up, and undo puts it all back', () => {
  const S = K.newGame({ draw: 1 }, D.rng(1));
  S.cols[0] = [{ c: P('3D'), up: false }, { c: P('8D'), up: true }, { c: P('7C'), up: true }];
  S.cols[1] = [{ c: P('9S'), up: true }];
  const before = JSON.stringify(S.cols);
  assert.ok(K.move(S, { pile: 'col', i: 0, at: 1 }, { pile: 'col', i: 1 }));
  assert.equal(S.cols[1].length, 3);
  assert.ok(S.cols[0][0].up);
  assert.ok(K.undo(S));
  assert.equal(JSON.stringify(S.cols), before);
});

test('draw three and a limit on passes through the stock', () => {
  const S = K.newGame({ draw: 3, passes: 2 }, D.rng(2));
  for (let i = 0; i < 8; i++) assert.equal(K.stockTap(S), 'draw');
  assert.equal(S.waste.length, 24);
  assert.equal(K.stockTap(S), 'recycle');
  for (let i = 0; i < 8; i++) K.stockTap(S);
  assert.equal(K.stockTap(S), null, 'no third pass');
  const U = K.newGame({ draw: 1, passes: 0 }, D.rng(2));
  for (let n = 0; n < 5; n++) { for (let i = 0; i < 24; i++) K.stockTap(U); assert.equal(K.stockTap(U), 'recycle'); }
});

test('playing by always tapping: cards are never lost, and some deals come out', () => {
  let wins = 0;
  for (let seed = 1; seed <= 100; seed++) {
    const S = K.newGame({ draw: 1, passes: 0 }, D.rng(seed));
    let idle = 0;
    for (let step = 0; step < 3000 && !K.won(S) && idle < 60; step++) {
      if (K.canFinish(S)) { K.finishStep(S); continue; }
      let moved = false;
      for (let i = 0; i < 7 && !moved; i++) {
        const col = S.cols[i], at = col.findIndex(x => x.up);
        if (at < 0) continue;
        for (const a of [col.length - 1, at]) {
          const t = K.bestTarget(S, { pile: 'col', i, at: a });
          // Only moves that help: to a foundation, or a whole run uncovering a card.
          if (t && (t.pile === 'found' || (a === at && at > 0))) { K.move(S, { pile: 'col', i, at: a }, t); moved = true; break; }
        }
      }
      if (!moved) { const t = K.bestTarget(S, { pile: 'waste' }); if (t) { K.move(S, { pile: 'waste' }, t); moved = true; } }
      if (moved) idle = 0; else { K.stockTap(S); idle++; }
      const n = S.stock.length + S.waste.length + S.found.flat().length + S.cols.flat().length;
      assert.equal(n, 52);
    }
    if (K.won(S)) wins++;
  }
  assert.ok(wins > 3, `${wins} of 100 won`);
});
