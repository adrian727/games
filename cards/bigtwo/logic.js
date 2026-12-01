'use strict';
// Big Two (鋤大D), Hong Kong style: the rules and the computer players. No DOM: `BigTwo` in the page,
// `module.exports` in Node. The whole game is one plain-JSON object (see newDeal).
//
// Order: 3 < 4 < ... < K < A < 2, and within a rank ♦ < ♣ < ♥ < ♠. So ♦3 is the lowest card, ♠2 the highest.
// Plays: a single, a pair, three of a kind, or five cards: straight < flush < full house < four of a kind
// (plus any card) < straight flush. Straights run 3-4-5-6-7 up to 10-J-Q-K-A, then A-2-3-4-5, then
// 2-3-4-5-6 (the highest); J-Q-K-A-2 and other wraps don't count.
(function (root, factory) {
  const m = factory(root.Deck || require('../common/deck.js'));
  if (typeof module === 'object' && module.exports) module.exports = m;
  else root.BigTwo = m;
})(typeof window !== 'undefined' ? window : globalThis, function (D) {
  const val = c => (D.rank(c) + 10) % 13;        // 3 → 0 ... K → 10, A → 11, 2 → 12
  const power = c => val(c) * 4 + D.suit(c);      // ♦3 → 0 ... ♠2 → 51
  const byPower = (a, b) => power(a) - power(b);
  const D3 = D.card(3, 0);

  const FIVE = ['', 'straight', 'flush', 'fullHouse', 'fourKind', 'straightFlush'];
  // What a set of cards is as a play, or null. { n, type, key }: a play beats another with the same n
  // and a bigger key.
  function classify(cards) {
    const n = cards.length, cs = cards.slice().sort(byPower), vs = cs.map(val);
    const top = power(cs[n - 1]);
    if (n === 1) return { n, type: 'single', key: top };
    if (n === 2) return vs[0] === vs[1] ? { n, type: 'pair', key: top } : null;
    if (n === 3) return vs[0] === vs[2] ? { n, type: 'triple', key: vs[0] } : null;
    if (n !== 5) return null;
    const flush = cs.every(c => D.suit(c) === D.suit(cs[0]));
    const sr = straightRank(cs);
    let kind = 0, sub = 0;
    const counts = {};
    for (const v of vs) counts[v] = (counts[v] || 0) + 1;
    const groups = Object.entries(counts).map(([v, k]) => [+v, k]).sort((a, b) => b[1] - a[1] || b[0] - a[0]);
    if (sr >= 0 && flush) { kind = 5; sub = sr * 64 + top; }
    else if (groups[0][1] === 4) { kind = 4; sub = groups[0][0]; }
    else if (groups[0][1] === 3 && groups[1][1] === 2) { kind = 3; sub = groups[0][0]; }
    else if (flush) { kind = 2; sub = vs.slice().reverse().reduce((a, v) => a * 13 + v, 0) * 4 + D.suit(cs[0]); }
    else if (sr >= 0) { kind = 1; sub = sr * 64 + top; }
    else return null;
    return { n, type: FIVE[kind], key: kind * 1e8 + sub };
  }
  // 0 for 3-4-5-6-7 ... 7 for 10-J-Q-K-A, 8 for A-2-3-4-5, 9 for 2-3-4-5-6; -1 if not a straight.
  function straightRank(cards) {
    const rs = cards.map(D.rank).sort((a, b) => a - b);
    if (new Set(rs).size !== 5) return -1;
    if (rs.join() === '1,10,11,12,13') return 7;
    if (rs[4] - rs[0] !== 4) return -1;
    const s = rs[0];
    return s >= 3 ? s - 3 : s + 7;
  }
  const beats = (p, q) => !q || (p.n === q.n && p.key > q.key);

  // ---------- the game ----------
  // G = { hands[4], turn, table: {seat, cards, play} | null, passes, passed[4], first, over, winner, scores[4], dealNo }
  function newDeal(G = {}, rand = Math.random) {
    const hands = D.deal(4, 13, rand).map(h => h.sort(byPower));
    const turn = hands.findIndex(h => h.includes(D3));
    return Object.assign(G, {
      hands, turn, table: null, passes: 0, passed: [false, false, false, false], first: true, over: false, winner: -1,
      lastPlay: null, scores: G.scores || [0, 0, 0, 0], dealNo: (G.dealNo || 0) + 1, result: null,
    });
  }
  // Why a play isn't allowed now ('need3', 'notCombo', 'tooLow', 'wrongCount', 'notYours'), or '' if it is.
  function check(G, seat, cards) {
    if (!cards.length) return 'none';
    if (!cards.every(c => G.hands[seat].includes(c))) return 'notYours';
    const p = classify(cards);
    if (!p) return 'notCombo';
    if (G.first && !cards.includes(D3)) return 'need3';
    if (G.table && p.n !== G.table.play.n) return 'wrongCount';
    if (G.table && !beats(p, G.table.play)) return 'tooLow';
    return '';
  }
  // Apply a move: {type:'play', cards} or {type:'pass'}. Returns what happened: 'play', 'pass', 'clear' (everyone else
  // passed: the table's owner leads), or 'win'.
  function apply(G, move) {
    const s = G.turn;
    if (move.type === 'pass') {
      if (!G.table) throw new Error('the leader cannot pass');
      G.passes++; G.passed[s] = true;
      if (G.passes >= 3) {
        G.turn = G.table.seat; G.table = null; G.passes = 0; G.passed = [false, false, false, false];
        return 'clear';
      }
      G.turn = (s + 1) % 4;
      return 'pass';
    }
    const why = check(G, s, move.cards);
    if (why) throw new Error('bad play: ' + why);
    G.hands[s] = G.hands[s].filter(c => !move.cards.includes(c));
    G.table = { seat: s, cards: move.cards.slice().sort(byPower), play: classify(move.cards) };
    G.passes = 0; G.passed = [false, false, false, false]; G.first = false;
    if (!G.hands[s].length) { finish(G, s); return 'win'; }
    G.turn = (s + 1) % 4;
    return 'play';
  }
  // Hong Kong payment: each loser pays one point a card left, double with 10 or more left, triple with all 13.
  const penalty = n => (n >= 13 ? 3 * n : n >= 10 ? 2 * n : n);
  function finish(G, w) {
    const pay = [0, 0, 0, 0];
    for (let s = 0; s < 4; s++) if (s !== w) { pay[s] = -penalty(G.hands[s].length); pay[w] -= pay[s]; }
    for (let s = 0; s < 4; s++) G.scores[s] += pay[s];
    G.over = true; G.winner = w; G.result = { winner: w, pay, left: G.hands.map(h => h.slice()) };
  }

  // ---------- finding plays ----------
  // Every play in a hand, grouped by size (1, 2, 3, 5).
  function allPlays(hand) {
    const h = hand.slice().sort(byPower), out = { 1: [], 2: [], 3: [], 5: [] };
    for (const c of h) out[1].push([c]);
    const byVal = {};
    for (const c of h) (byVal[val(c)] = byVal[val(c)] || []).push(c);
    for (const cs of Object.values(byVal)) {
      for (const m of D.combos(cs.length, 2)) out[2].push(D.pick(cs, m));
      for (const m of D.combos(cs.length, 3)) out[3].push(D.pick(cs, m));
    }
    if (h.length >= 5) for (const m of D.combos(h.length, 5)) { const cs = D.pick(h, m); if (classify(cs)) out[5].push(cs); }
    for (const k of [1, 2, 3, 5]) out[k].sort((a, b) => classify(a).key - classify(b).key);
    return out;
  }
  // Split a hand into plays, trying to need as few turns as possible: the five-card plays (up to two),
  // then triples, pairs and singles from what's left. Returns { groups: [cards...], cost }.
  function plan(hand) {
    const rest = cards => {
      const byVal = {};
      for (const c of cards) (byVal[val(c)] = byVal[val(c)] || []).push(c);
      const g = [];
      for (const cs of Object.values(byVal)) {
        cs.sort(byPower);
        if (cs.length === 4) g.push(cs.slice(0, 2), cs.slice(2));
        else g.push(cs);
      }
      return g;
    };
    // Lower is better: a turn per play, and a low single costs extra (hard to get rid of).
    const cost = groups => groups.reduce((a, g) => a + 1 + (g.length === 1 && val(g[0]) < 8 ? 0.3 : 0), 0);
    let best = { groups: rest(hand), cost: 0 };
    best.cost = cost(best.groups);
    const fives = hand.length >= 5 ? allPlays(hand)[5] : [];
    for (const f of fives) {
      const left = hand.filter(c => !f.includes(c));
      const options = [[f]];
      if (left.length >= 5) for (const f2 of fives) if (f2.every(c => left.includes(c)) && classify(f2).key < classify(f).key) options.push([f, f2]);
      for (const fs of options) {
        const used = fs.flat(), groups = fs.concat(rest(hand.filter(c => !used.includes(c))));
        const cs = cost(groups) - 0.1 * fs.length;
        if (cs < best.cost) best = { groups, cost: cs };
      }
    }
    return best;
  }
  const same = (a, b) => a.length === b.length && a.every(c => b.includes(c));
  const isHigh = cards => cards.some(c => val(c) >= 11); // has an A or a 2

  // A computer player's move. level 'easy' plays the lowest thing that works, without planning.
  function cpuMove(G, seat, level = 'normal') {
    const hand = G.hands[seat];
    const minOpp = Math.min(...[1, 2, 3].map(d => G.hands[(seat + d) % 4].length));
    const nextLeft = G.hands[(seat + 1) % 4].length;
    const all = allPlays(hand);
    const legal = cards => !check(G, seat, cards);
    if (level === 'easy') {
      const opts = (G.table ? all[G.table.play.n] : [...all[5], ...all[2], ...all[1]]).filter(legal);
      if (!opts.length) return { type: 'pass' };
      if (G.table && Math.random() < 0.25 && G.table.seat !== seat) return { type: 'pass' };
      return { type: 'play', cards: opts[0] };
    }
    const p = plan(hand);
    if (!G.table) {
      // Leading: get rid of the plan's lowest play, biggest first (fives, then triples, pairs, singles);
      // keep the top play for last unless it's the only one.
      let groups = p.groups.filter(legal);
      if (G.first) groups = groups.filter(g => g.includes(D3));
      if (!groups.length) return { type: 'play', cards: G.first ? [D3] : [hand[0]] };
      groups.sort((a, b) => b.length - a.length || classify(a).key - classify(b).key);
      // The next player has one card left: don't lead a low single.
      if (nextLeft === 1) {
        const multi = groups.filter(g => g.length > 1);
        if (multi.length) return { type: 'play', cards: multi[0] };
        return { type: 'play', cards: [hand[hand.length - 1]] };
      }
      // With two plays left, lead the one nobody may beat first, so you lead again.
      if (p.groups.length === 2) {
        const hi = groups.find(g => isHigh(g) && g.length === Math.max(...groups.map(x => x.length)));
        if (hi) return { type: 'play', cards: hi };
      }
      return { type: 'play', cards: groups[0] };
    }
    const n = G.table.play.n;
    const opts = (all[n] || []).filter(legal);
    if (!opts.length) return { type: 'pass' };
    const urgent = minOpp <= 3 || (n === 1 && nextLeft === 1);
    // Blocking: the next player is down to one card and this is a single: play your highest.
    if (n === 1 && nextLeft === 1) return { type: 'play', cards: opts[opts.length - 1] };
    // Plays that are already in the plan cost nothing; others break it up.
    for (const o of opts) {
      const inPlan = p.groups.some(g => same(g, o));
      const after = plan(hand.filter(c => !o.includes(c)));
      const harm = after.cost + 1 - p.cost; // how much worse off the rest of the hand is
      if (o.length === hand.length) return { type: 'play', cards: o };
      if (!inPlan && harm > 0.6 && !urgent) continue;
      // Hold back aces and twos early, unless an opponent is close to going out.
      if (isHigh(o) && !urgent && hand.length > 8 && n < 5 && Math.random() < 0.6) continue;
      return { type: 'play', cards: o };
    }
    return urgent ? { type: 'play', cards: opts[0] } : { type: 'pass' };
  }

  return { val, power, byPower, D3, classify, straightRank, beats, newDeal, check, apply, penalty, allPlays, plan, cpuMove };
});
