'use strict';
// Bridge tests: node --test (inside cards/)
const test = require('node:test');
const assert = require('node:assert/strict');
const D = require('../common/deck.js');
const B = require('../bridge/logic.js');
const P = D.parse;
const S = ['♣', '♦', '♥', '♠', 'NT'];
const fmt = c => (B.isBid(c) ? B.lvl(c) + S[B.stn(c)] : c);
const bid = s => B.mk(+s[0], 'CDHSN'.indexOf(s[1]));
// A deal with set hands (South, West, North, East) and the computer bidding for everyone.
function auction(hands, dealer = 0) {
  const G = B.newDeal({}, D.rng(1));
  G.hands = hands.map(h => B.sortHand(P(h))); G.dealer = dealer; G.turn = dealer;
  while (G.phase === 'bid') B.bid(G, B.cpuBid(G, G.turn));
  return G;
}
const ct = (level, strain, dbl = 0) => ({ level, strain: 'CDHSN'.indexOf(strain), dbl });

test('scoring', () => {
  assert.equal(B.score(ct(4, 'S'), 10, false), 420);
  assert.equal(B.score(ct(3, 'N'), 9, true), 600);
  assert.equal(B.score(ct(1, 'N'), 8, false), 120);
  assert.equal(B.score(ct(2, 'C'), 8, false), 90);
  assert.equal(B.score(ct(2, 'H', 1), 8, false), 470, 'doubled into game');
  assert.equal(B.score(ct(4, 'H', 1), 11, false), 690, 'a doubled overtrick is 100');
  assert.equal(B.score(ct(1, 'C', 2), 7, false), 230);
  assert.equal(B.score(ct(6, 'S'), 12, true), 1430);
  assert.equal(B.score(ct(7, 'N'), 13, false), 1520);
  assert.equal(B.score(ct(4, 'S'), 9, false), -50);
  assert.equal(B.score(ct(4, 'S'), 8, true), -200);
  assert.equal(B.score(ct(4, 'S', 1), 7, true), -800);
  assert.equal(B.score(ct(4, 'S', 1), 6, false), -800);
  assert.equal(B.score(ct(4, 'S', 2), 9, false), -200);
});

test('which calls are allowed', () => {
  const A = [bid('1H')]; // South (dealer 0) opened 1♥; West to call
  assert.ok(B.legalCall(A, 0, 1, 'X') && !B.legalCall(A, 0, 1, 'XX'));
  assert.ok(!B.legalCall(A, 0, 1, bid('1D')) && B.legalCall(A, 0, 1, bid('1S')) && B.legalCall(A, 0, 1, bid('1N')));
  assert.ok(!B.legalCall([bid('1H'), 'P'], 0, 2, 'X'), 'no doubling your partner');
  assert.ok(B.legalCall([bid('1H'), 'X'], 0, 2, 'XX') && !B.legalCall([bid('1H'), 'X'], 0, 2, 'X'));
});

test('the auction ends after three passes; the first of the side to name the suit declares', () => {
  const G = B.newDeal({}, D.rng(5));
  for (const c of [bid('1D'), 'P', bid('1H'), 'P', bid('2H'), 'P', bid('4H'), 'P', 'P']) assert.equal(B.bid(G, c), 'call');
  assert.equal(B.bid(G, 'P'), 'contract');
  assert.deepEqual(G.contract, { level: 4, strain: 2, decl: 2, dbl: 0 });
  assert.equal(G.turn, 3, 'the player left of the declarer leads');
  const H = B.newDeal({}, D.rng(5));
  for (let i = 0; i < 3; i++) B.bid(H, 'P');
  assert.equal(B.bid(H, 'P'), 'passout');
  B.nextDeal(H);
  assert.equal(H.dealNo, 1, 'a passed-out deal is dealt again');
});

test('Chicago: dealer and vulnerability over four deals', () => {
  const G = B.newDeal({});
  const seen = [];
  for (let i = 0; i < 5; i++) { seen.push([G.dealer, G.vul.join()]); G.result = {}; B.nextDeal(G); }
  assert.deepEqual(seen, [[0, 'false,false'], [1, 'false,true'], [2, 'true,false'], [3, 'true,true'], [0, 'false,false']]);
});

test('opening bids', () => {
  const open = h => fmt(B.cpuBid(Object.assign(B.newDeal({}, D.rng(1)), { hands: [P(h), [], [], []], dealer: 0, turn: 0, auction: [] }), 0));
  assert.equal(open('AS QS 3S KH JH 4H 3H QD 9D KC 8C 5C 2C'), '1NT');
  assert.equal(open('AS KS 9S 7S 3S KH 4H 3H QD 9D 8C 5C 2C'), '1♠');
  assert.equal(open('AS KS 9S 7S KH QH 4H 3H 9D 8D 5C 3C 2C'), '1♣', 'no five-card major: 1♣ with 3-3 minors');
  assert.equal(open('AS KS 9S 7S KH QH 4H 3H 9D 8D 7D 6D 2C'), '1♦');
  assert.equal(open('AS KS QS 7S AH KH 4H AD QD 8D AC 3C 2C'), '2♣');
  assert.equal(open('KS QS TS 9S 7S 3S 4H 3H 9D 8D 7D 3C 2C'), '2♠');
  assert.equal(open('KS 9S 7S 3S QH 4H 3H 9D 8D 7D 6C 3C 2C'), 'P');
});

test('Stayman finds the heart fit', () => {
  const G = auction([
    'AS QS 3S KH JH 4H 3H QD 9D KC 8C 5C 2C',  // South: 15, balanced
    'JS TS 9S 8H 7H 2H AD KD 6D 5D 9C 6C 3C',  // West
    'KS 2S AH QH 6H 5H JD 8D 7D 3D QC 7C 4C',  // North: 12, four hearts
    '8S 7S 6S 5S 4S TH 9H TD 4D 2D AC JC TC',  // East
  ]);
  assert.equal(G.auction.map(fmt).join(' '), '1NT P 2♣ P 2♥ P 4♥ P P P');
  assert.deepEqual(G.contract, { level: 4, strain: 2, decl: 0, dbl: 0 });
});

test('following suit and winning tricks', () => {
  const tr = [{ s: 0, c: P('5H')[0] }, { s: 1, c: P('KH')[0] }, { s: 2, c: P('2S')[0] }, { s: 3, c: P('AH')[0] }];
  assert.equal(B.winnerOf(tr, 3).s, 2, 'a trump wins');
  assert.equal(B.winnerOf(tr, 4).s, 3, 'at no trumps the highest of the suit led');
  assert.deepEqual(B.legalCards(P('2C 3H 9H AS'), tr.slice(0, 1)), P('3H 9H'));
  assert.deepEqual(B.legalCards(P('2C AS'), tr.slice(0, 1)), P('2C AS'));
});

test('whole deals between computer players follow the rules', () => {
  for (const level of ['easy', 'normal']) {
    for (let seed = 1; seed <= (level === 'easy' ? 150 : 15); seed++) {
      const G = B.newDeal({}, D.rng(seed));
      while (G.phase === 'bid') { B.bid(G, B.cpuBid(G, G.turn)); assert.ok(G.auction.length < 60, 'the auction ends'); }
      if (G.result && G.result.passout) continue;
      const rand = D.rng(seed);
      while (G.phase === 'play') B.play(G, B.cpuCard(G, G.turn, level, rand)); // play() throws on a wrong card
      assert.equal(G.won[0] + G.won[1], 13);
      assert.ok(G.hands.every(h => !h.length));
      const r = G.result, sd = B.side(r.contract.decl);
      assert.equal(r.tricks, G.won[sd]);
      assert.equal(r.gain[0] + r.gain[1], Math.abs(r.pts));
    }
  }
});

test('normal card play takes more tricks than easy', () => {
  const tricks = level => {
    let ns = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const G = B.newDeal({}, D.rng(seed));
      while (G.phase === 'bid') B.bid(G, B.cpuBid(G, G.turn));
      if (G.result) continue;
      const rand = D.rng(seed);
      while (G.phase === 'play') B.play(G, B.cpuCard(G, G.turn, B.side(G.turn) ? 'easy' : level, rand));
      ns += G.won[0];
    }
    return ns;
  };
  const easy = tricks('easy'), normal = tricks('normal');
  assert.ok(normal > easy + 8, `normal ${normal}, easy ${easy} tricks over 40 deals`);
});
