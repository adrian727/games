'use strict';
// 十三張 (Chinese poker), Hong Kong rules: the rules, scoring and the computer players. No DOM:
// `Thirteen` in the page, `module.exports` in Node.
//
// Everyone sets their 13 cards as a front of 3 (頭), a middle of 5 (二道) and a back of 5 (尾). The back
// must be at least as strong as the middle, and the middle stronger than the front, or the hand is
// fouled (倒水) and loses to everyone. Poker ranks with A high (A-2-3-4-5 is the lowest straight); suits
// never count. The front can only be a high card, a pair or three of a kind.
// Each player is compared with each other player, row by row: winning a row takes 1 unit, or more for
// three of a kind in the front (3), a full house in the middle (2), four of a kind (back 4, middle 8)
// and a straight flush (back 5, middle 10).
// Special hands (報到) win without being set: three straights (三順), three flushes (三花) and six pairs
// (六對半) take 3 units from each player, a dragon (一條龍, A to K) 13.
(function (root, factory) {
  const m = factory(root.Deck || require('../common/deck.js'));
  if (typeof module === 'object' && module.exports) module.exports = m;
  else root.Thirteen = m;
})(typeof window !== 'undefined' ? window : globalThis, function (D) {
  const hi = c => (D.rank(c) === 1 ? 14 : D.rank(c)); // A high
  const CATS = ['highCard', 'pair', 'twoPair', 'trips', 'straight', 'flush', 'fullHouse', 'fourKind', 'straightFlush'];
  const B5 = 15 ** 5;
  // A row's strength as one number: category, then the ranks that break ties, in base 15.
  const encode = (cat, ranks) => { let k = cat; for (let i = 0; i < 5; i++) k = k * 15 + (ranks[i] || 0); return k; };
  const catOf = key => Math.floor(key / B5);

  // Ranks grouped by how many of each, biggest groups first: [[rank, count], ...]
  function groups(cards) {
    const cnt = {};
    for (const c of cards) cnt[hi(c)] = (cnt[hi(c)] || 0) + 1;
    return Object.entries(cnt).map(([r, n]) => [+r, n]).sort((a, b) => b[1] - a[1] || b[0] - a[0]);
  }
  function eval3(cards) {
    const g = groups(cards);
    if (g[0][1] === 3) return encode(3, [g[0][0]]);
    if (g[0][1] === 2) return encode(1, [g[0][0], g[1][0]]);
    return encode(0, g.map(x => x[0]));
  }
  function eval5(cards) {
    const g = groups(cards), rs = g.map(x => x[0]);
    const flush = cards.every(c => D.suit(c) === D.suit(cards[0]));
    let top = 0;
    if (g.length === 5) {
      if (rs[0] - rs[4] === 4) top = rs[0];
      else if (rs.join() === '14,5,4,3,2') top = 5;
    }
    if (top && flush) return encode(8, [top]);
    if (g[0][1] === 4) return encode(7, rs);
    if (g[0][1] === 3 && g[1][1] === 2) return encode(6, rs);
    if (flush) return encode(5, rs);
    if (top) return encode(4, [top]);
    if (g[0][1] === 3) return encode(3, rs);
    if (g[0][1] === 2 && g[1][1] === 2) return encode(2, rs);
    if (g[0][1] === 2) return encode(1, rs);
    return encode(0, rs);
  }
  const evalRow = cards => (cards.length === 3 ? eval3(cards) : eval5(cards));
  const fouled = a => !(evalRow(a.front) < evalRow(a.middle) && evalRow(a.middle) <= evalRow(a.back));
  // Units for winning row r (0 front, 1 middle, 2 back) with this key.
  function royalty(r, key) {
    const c = catOf(key);
    if (r === 0) return c === 3 ? 3 : 1;
    if (r === 1) return c === 8 ? 10 : c === 7 ? 8 : c === 6 ? 2 : 1;
    return c === 8 ? 5 : c === 7 ? 4 : 1;
  }

  // ---------- special hands (報到) ----------
  const SPECIAL = { dragon: 13, threeStraights: 3, threeFlushes: 3, sixPairs: 3 };
  // The special hand these 13 cards make, and a way to set them that shows it: { type, arr } or null.
  function special(hand) {
    const ranks = new Set(hand.map(D.rank));
    if (ranks.size === 13) return { type: 'dragon', arr: bestArrangement(hand) };
    const pairs = groups(hand).reduce((a, [, n]) => a + Math.floor(n / 2), 0);
    if (pairs >= 6) return { type: 'sixPairs', arr: bestArrangement(hand) };
    const flushes = findSplit(hand, cs => cs.every(c => D.suit(c) === D.suit(cs[0])));
    if (flushes) return { type: 'threeFlushes', arr: flushes };
    const straights = findSplit(hand, isRun);
    if (straights) return { type: 'threeStraights', arr: straights };
    return null;
  }
  // Consecutive ranks, A high or low, no wrapping (Q-K-A and A-2-3 count; K-A-2 doesn't).
  function isRun(cs) {
    const rs = cs.map(hi).sort((a, b) => a - b);
    if (new Set(rs).size !== rs.length) return false;
    if (rs.at(-1) - rs[0] === rs.length - 1) return true;
    const low = rs.map(r => (r === 14 ? 1 : r)).sort((a, b) => a - b);
    return low.at(-1) - low[0] === low.length - 1;
  }
  function findSplit(hand, ok) {
    for (const bm of D.combos(13, 5)) {
      const back = D.pick(hand, bm); if (!ok(back)) continue;
      const left = hand.filter((_, i) => !(bm & (1 << i)));
      for (const mm of D.combos(8, 5)) {
        const middle = D.pick(left, mm); if (!ok(middle)) continue;
        const front = left.filter((_, i) => !(mm & (1 << i)));
        if (ok(front)) return order({ front, middle, back });
      }
    }
    return null;
  }
  // Put the stronger of middle and back at the back (a special hand still shows sensibly).
  function order(a) {
    if (eval5(a.middle) > eval5(a.back)) [a.middle, a.back] = [a.back, a.middle];
    return a;
  }

  // ---------- setting a hand ----------
  // How likely a row is to win against a typical row in the same place, roughly: a range per category,
  // placed by the row's tie-break ranks. Tuned by hand from experience of the game, not measured exactly.
  const ODDS = [
    { 0: [0.02, 0.45], 1: [0.45, 0.93], 3: [0.97, 1] },
    { 0: [0, 0.1], 1: [0.1, 0.45], 2: [0.45, 0.68], 3: [0.68, 0.78], 4: [0.78, 0.86], 5: [0.86, 0.93], 6: [0.93, 0.98], 7: [0.98, 0.995], 8: [0.995, 1] },
    { 0: [0, 0.03], 1: [0.03, 0.2], 2: [0.2, 0.45], 3: [0.45, 0.58], 4: [0.58, 0.7], 5: [0.7, 0.82], 6: [0.82, 0.95], 7: [0.95, 0.99], 8: [0.99, 1] },
  ];
  function rowValue(r, key) {
    const [lo, hiV] = ODDS[r][catOf(key)];
    const f = Math.min(1, Math.max(0, ((key % B5) / B5 - 2 / 15) / (13 / 15)));
    const p = lo + (hiV - lo) * f, roy = royalty(r, key);
    return p * roy - (1 - p); // expected units against one player
  }
  // Every legal way to set the hand, scored; calls fn(front, middle, back masks, keys) for each.
  function eachArrangement(hand, fn) {
    const k5 = new Float64Array(8192), k3 = new Float64Array(8192);
    for (const m of D.combos(13, 5)) k5[m] = eval5(D.pick(hand, m));
    for (const m of D.combos(13, 3)) k3[m] = eval3(D.pick(hand, m));
    const ALL = 8191;
    for (const bm of D.combos(13, 5)) {
      const kb = k5[bm], left = [];
      for (let i = 0; i < 13; i++) if (!(bm & (1 << i))) left.push(i);
      for (const sub of D.combos(8, 5)) {
        let mm = 0;
        for (let j = 0; j < 8; j++) if (sub & (1 << j)) mm |= 1 << left[j];
        const km = k5[mm];
        if (km > kb) continue;
        const fm = ALL & ~bm & ~mm, kf = k3[fm];
        if (kf >= km) continue;
        fn(fm, mm, bm, kf, km, kb);
      }
    }
  }
  const toArr = (hand, fm, mm, bm) => ({ front: D.pick(hand, fm), middle: D.pick(hand, mm), back: D.pick(hand, bm) });
  // The setting with the best expected result (also the hint and "Auto arrange" for you).
  function bestArrangement(hand) {
    let best = -Infinity, arr = null;
    eachArrangement(hand, (fm, mm, bm, kf, km, kb) => {
      const v = rowValue(0, kf) + rowValue(1, km) + rowValue(2, kb);
      if (v > best) { best = v; arr = [fm, mm, bm]; }
    });
    return toArr(hand, ...arr);
  }
  // Easy players take the strongest back, then the strongest middle from what's left.
  function greedyArrangement(hand) {
    let best = null;
    eachArrangement(hand, (fm, mm, bm, kf, km, kb) => {
      if (!best || kb > best[3] || (kb === best[3] && km > best[4])) best = [fm, mm, bm, kb, km];
    });
    return toArr(hand, best[0], best[1], best[2]);
  }
  // A computer player's setting: { front, middle, back } or { special, ...rows shown }.
  function cpuSet(hand, level = 'normal') {
    const sp = special(hand);
    if (sp) return { ...sp.arr, special: sp.type };
    return level === 'easy' ? greedyArrangement(hand) : bestArrangement(hand);
  }

  // ---------- scoring ----------
  // sets[4]: each { front, middle, back, special? }. Returns { pay[4], vs[i][j]: { rows: [u,u,u] | null, special, total } }
  // (from i's side), foul[4], keys[4][3].
  function settle(sets) {
    const n = sets.length;
    const keys = sets.map(a => [evalRow(a.front), evalRow(a.middle), evalRow(a.back)]);
    const foul = sets.map(a => !a.special && fouled(a));
    const vs = Array.from({ length: n }, () => Array(n).fill(null));
    const pay = Array(n).fill(0);
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      let rows = null, sp = null, total = 0;
      const si = sets[i].special ? SPECIAL[sets[i].special] : 0, sj = sets[j].special ? SPECIAL[sets[j].special] : 0;
      if (si || sj) {
        // The bigger special hand wins its units; two equal ones cancel.
        total = si > sj ? si : sj > si ? -sj : 0;
        sp = si >= sj ? sets[i].special : sets[j].special;
      } else if (foul[i] && foul[j]) {
        rows = [0, 0, 0];
      } else {
        rows = [0, 1, 2].map(r => {
          if (foul[i]) return -royalty(r, keys[j][r]);
          if (foul[j]) return royalty(r, keys[i][r]);
          const a = keys[i][r], b = keys[j][r];
          return a > b ? royalty(r, a) : b > a ? -royalty(r, b) : 0;
        });
        total = rows[0] + rows[1] + rows[2];
      }
      vs[i][j] = { rows, special: sp, total };
      vs[j][i] = { rows: rows && rows.map(x => -x), special: sp, total: -total };
      pay[i] += total; pay[j] -= total;
    }
    return { pay, vs, foul, keys };
  }

  // ---------- the game ----------
  // G = { hands[4], sets[4] (null until set), scores[4], dealNo, result }
  function newDeal(G = {}, rand = Math.random) {
    return Object.assign(G, {
      hands: D.deal(4, 13, rand).map(h => h.sort((a, b) => hi(a) - hi(b) || D.suit(a) - D.suit(b))),
      sets: [null, null, null, null], scores: G.scores || [0, 0, 0, 0], dealNo: (G.dealNo || 0) + 1, result: null,
    });
  }
  function finish(G) {
    const r = settle(G.sets);
    for (let s = 0; s < 4; s++) G.scores[s] += r.pay[s];
    G.result = r;
    return r;
  }

  return { hi, CATS, catOf, eval3, eval5, evalRow, fouled, royalty, SPECIAL, special, isRun, rowValue, eachArrangement,
    bestArrangement, greedyArrangement, cpuSet, settle, newDeal, finish };
});
