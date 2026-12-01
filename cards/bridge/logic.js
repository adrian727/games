'use strict';
// Contract bridge (橋牌): the rules, Chicago scoring, and the computer players' bidding and card play.
// No DOM: `Bridge` in the page, `module.exports` in Node. The whole game is one plain-JSON object
// (see newDeal).
//
// Seats go clockwise: 0 South (you), 1 West, 2 North (your partner), 3 East. Seats 0 and 2 are side 0
// ("we"), 1 and 3 side 1 ("they"). Suits here are in bridge order, lowest first: 0 ♣, 1 ♦, 2 ♥, 3 ♠;
// strain 4 is no trumps. (Deck numbers suits ♦ ♣ ♥ ♠; bsuit converts.)
// A call is a bid, a number 0..34 ((level - 1) * 5 + strain), or 'P' (pass), 'X' (double), 'XX'.
(function (root, factory) {
  const m = factory(root.Deck || require('../common/deck.js'));
  if (typeof module === 'object' && module.exports) module.exports = m;
  else root.Bridge = m;
})(typeof window !== 'undefined' ? window : globalThis, function (D) {
  const SW = [1, 0, 2, 3];                         // deck suit <-> bridge suit (swaps ♦ and ♣)
  const SU = [], RV = [], CARD = [[], [], [], []];  // card -> bridge suit, rank 2..14 (A = 14); and back
  for (let c = 0; c < 52; c++) {
    SU[c] = SW[D.suit(c)]; RV[c] = D.rank(c) === 1 ? 14 : D.rank(c);
    CARD[SU[c]][RV[c]] = c;
  }
  const bsuit = c => SU[c], rv = c => RV[c];
  const DISPLAY = [3, 2, 0, 1];                    // ♠ ♥ ♣ ♦, so the colours alternate
  const sortHand = h => h.slice().sort((a, b) => DISPLAY.indexOf(SU[a]) - DISPLAY.indexOf(SU[b]) || RV[b] - RV[a]);
  const side = s => s % 2, partner = s => (s + 2) % 4;
  const lvl = b => Math.floor(b / 5) + 1, stn = b => b % 5, mk = (l, s) => (l - 1) * 5 + s;
  const isBid = c => typeof c === 'number';
  const gameLevel = s => (s === 4 ? 3 : s >= 2 ? 4 : 5);

  // ---------- hands ----------
  // hcp: A 4, K 3, Q 2, J 1. pts adds a point for each card past four in a suit. sp[s]: points with s as
  // trumps (shortness counts: void 3, singleton 2, doubleton 1; 2 / 1 / 0 with only three trumps).
  // stop[s]: the suit is held (A, Kx, Qxx, Jxxx).
  function feat(hand) {
    const L = [0, 0, 0, 0], top = [0, 0, 0, 0];
    let hcp = 0;
    for (const c of hand) { L[SU[c]]++; if (RV[c] > 10) { hcp += RV[c] - 10; top[SU[c]] = Math.max(top[SU[c]], RV[c]); } }
    const so = L.slice().sort((a, b) => a - b);
    const bal = so[0] >= 2 && so[1] >= 3 && so[3] <= 5;
    const pts = hcp + L.reduce((a, n) => a + Math.max(0, n - 4), 0);
    const sp = L.map((n, s) => {
      if (n < 3) return pts;
      const tbl = n >= 4 ? [3, 2, 1] : [2, 1, 0];
      return Math.max(pts, hcp + L.reduce((a, m, t) => a + (t === s || m > 2 ? 0 : tbl[m]), 0));
    });
    const stop = L.map((n, s) => top[s] === 14 || (top[s] >= 13 && n >= 2) || (top[s] >= 12 && n >= 3) || (top[s] >= 11 && n >= 4));
    return { hcp, L, bal, pts, sp, stop };
  }
  const longest = H => { let b = 3; for (const s of [2, 1, 0]) if (H.L[s] > H.L[b]) b = s; return b; };

  // ---------- the auction ----------
  function auctionState(auction, dealer) {
    let last = null, dbl = 0;
    auction.forEach((c, i) => {
      if (isBid(c)) { last = { c, s: (dealer + i) % 4, i }; dbl = 0; }
      else if (c === 'X') dbl = 1; else if (c === 'XX') dbl = 2;
    });
    return { last, dbl };
  }
  function legalCall(auction, dealer, seat, c) {
    const { last, dbl } = auctionState(auction, dealer);
    if (c === 'P') return true;
    if (c === 'X') return !!last && dbl === 0 && side(last.s) !== side(seat);
    if (c === 'XX') return !!last && dbl === 1 && side(last.s) === side(seat);
    return isBid(c) && c >= 0 && c <= 34 && (!last || c > last.c);
  }

  // What every call tells the others: for each seat, a range of points (lo..hi), the least it holds in
  // each suit, whether it's balanced; and a tag for each call ('stayman', 'takeout', 'final', ...).
  // The computer players read the human's calls the same way.
  function infos(auction, dealer) {
    const info = [0, 1, 2, 3].map(() => ({ lo: 0, hi: 40, len: [0, 0, 0, 0], bal: false }));
    const tags = [];
    for (let i = 0; i < auction.length; i++) {
      const s = (dealer + i) % 4;
      const m = meaning(ctxOf(auction.slice(0, i), dealer, s, info, tags), auction[i]);
      tags.push(m.tag || '');
      const I = info[s];
      if (m.lo != null) I.lo = Math.max(I.lo, m.lo);
      if (m.hi != null) I.hi = Math.min(I.hi, m.hi);
      if (I.hi < I.lo) I.hi = I.lo;
      if (m.len) for (const k in m.len) I.len[k] = Math.max(I.len[k], m.len[k]);
      if (m.bal) { I.bal = true; for (let k = 0; k < 4; k++) I.len[k] = Math.max(I.len[k], 2); }
    }
    return { info, tags };
  }
  function ctxOf(auction, dealer, seat, info, tags) {
    const calls = auction.map((c, i) => ({ c, s: (dealer + i) % 4, i }));
    const opening = calls.find(k => isBid(k.c)) || null;
    const { last, dbl } = auctionState(auction, dealer);
    const after = s => calls.filter(k => k.s === s && (!opening || k.i > opening.i));
    const theirs = new Set(calls.filter(k => isBid(k.c) && side(k.s) !== side(seat) && stn(k.c) < 4 &&
      !['strong', 'stayman', 'relay'].includes(tags[k.i])).map(k => stn(k.c)));
    const contested = calls.some(k => isBid(k.c) && side(k.s) !== side(seat));
    return { calls, opening, last, dbl, after, theirs, contested, me: seat, pa: partner(seat), p: info[partner(seat)], tags,
      legal: c => legalCall(auction, dealer, seat, c), cheapest: t => { for (let l = 1; l <= 7; l++) if (!last || mk(l, t) > last.c) return l; return 8; } };
  }
  // A candidate call: { bid, lo, hi (on H[on], default pts, or H.sp[sp]), len: {suit: least}, bal, x: extra test, tag }.
  const okFor = (H, k) => {
    const v = k.sp != null ? H.sp[k.sp] : H[k.on || 'pts'];
    if (k.lo != null && v < k.lo) return false;
    if (k.hi != null && v > k.hi) return false;
    if (k.len) for (const s in k.len) if (H.L[s] < k.len[s]) return false;
    if (k.bal && !H.bal) return false;
    return !k.x || k.x(H);
  };
  function union(ks) {
    const m = { lo: Math.min(...ks.map(k => k.lo ?? 0)), hi: Math.max(...ks.map(k => k.hi ?? 40)), tag: ks[0].tag, bal: ks.every(k => k.bal) };
    const len = {};
    for (let s = 0; s < 4; s++) { const v = Math.min(...ks.map(k => (k.len && k.len[s]) || 0)); if (v) len[s] = v; }
    m.len = len;
    return m;
  }
  function meaning(x, call) {
    const cands = situation(x);
    if (cands) {
      const ms = cands.filter(k => k.bid === call && x.legal(k.bid));
      if (ms.length) return union(ms);
      if (!isBid(call)) return call === 'X' ? { tag: 'pen' } : {};
    }
    if (call === 'X') return { tag: 'pen' };
    return isBid(call) ? placeMeaning(x, call) : {};
  }

  // The bidding system: a simple Standard American. Explicit rules for the opening, the response,
  // the opener's rebid, overcalls and the overcaller's partner; after that, place: guess the
  // partnership's points and best fit from what partner has shown and bid the contract (or invite).
  function situation(x) {
    const op = x.opening;
    if (!op) return opening();
    const lastOf = s => { for (let i = x.calls.length - 1; i >= 0; i--) if (x.calls[i].s === s) return x.calls[i]; return null; };
    const pl = lastOf(x.pa), rho = x.calls[x.calls.length - 1];
    // Partner signed off, or doubled for penalties, and nobody has bid since: pass.
    if (pl && rho && rho.c === 'P' && rho.i === pl.i + 1 && (x.tags[pl.i] === 'final' || (pl.c === 'X' && x.tags[pl.i] === 'pen'))) return [{ bid: 'P' }];
    // Partner asked about majors (Stayman) after our 1NT.
    if (pl && x.tags[pl.i] === 'stayman' && rho.c === 'P' && rho.i === pl.i + 1)
      return [{ bid: mk(2, 2), len: { 2: 4 } }, { bid: mk(2, 3), len: { 3: 4 } }, { bid: mk(2, 1) }];
    const mine = x.after(x.me);
    if (side(op.s) === side(x.me)) {
      if (op.s === x.pa && !mine.length) return responses(x, op.c);
      if (op.s === x.me && !mine.length) {
        const r = x.after(x.pa)[0];
        if (!r) return null;
        if (op.c === mk(2, 0) && x.tags[r.i] === 'relay' && rho.c === 'P') return strongRebid();
        if (lvl(op.c) === 1 && stn(op.c) < 4) return rebid(x, stn(op.c), r);
      }
      return null;
    }
    const acts = x.calls.filter(k => k.i > op.i && side(k.s) === side(x.me) && k.c !== 'P');
    if (!acts.length) return overcall(x);
    if (acts.length === 1 && acts[0].s === x.pa && !mine.some(k => k.i > acts[0].i)) return advance(x, acts[0], rho);
    return null;
  }

  function opening() {
    const c = [
      { bid: mk(2, 0), on: 'hcp', lo: 22, tag: 'strong' },
      { bid: mk(2, 4), on: 'hcp', lo: 20, hi: 21, bal: true },
      { bid: mk(1, 4), on: 'hcp', lo: 15, hi: 17, bal: true },
      { bid: mk(1, 3), lo: 12, hi: 21, len: { 3: 5 }, x: H => H.L[3] >= H.L[2] },
      { bid: mk(1, 2), lo: 12, hi: 21, len: { 2: 5 } },
      { bid: mk(1, 1), lo: 12, hi: 21, len: { 1: 3 }, x: H => H.L[1] > H.L[0] || (H.L[1] === H.L[0] && H.L[1] >= 4) },
      { bid: mk(1, 0), lo: 12, hi: 21, len: { 0: 3 } },
    ];
    for (const s of [3, 2, 1]) c.push({ bid: mk(2, s), on: 'hcp', lo: 5, hi: 10, len: { [s]: 6 }, x: H => H.L[s] === 6 && longest(H) === s });
    for (const s of [3, 2, 1, 0]) c.push({ bid: mk(3, s), on: 'hcp', lo: 5, hi: 10, len: { [s]: 7 }, x: H => longest(H) === s });
    c.push({ bid: 'P', hi: 11 });
    return c;
  }

  function responses(x, ob) {
    const ol = lvl(ob), S = stn(ob);
    if (ol === 1 && S < 4) return respondSuit(S);
    if (ob === mk(1, 4)) return respond1NT();
    if (ob === mk(2, 4)) return [{ bid: 'P', on: 'hcp', hi: 4 }, { bid: mk(7, 4), on: 'hcp', lo: 16 }, { bid: mk(6, 4), on: 'hcp', lo: 12, hi: 15 },
      { bid: mk(4, 3), on: 'hcp', lo: 5, hi: 11, len: { 3: 6 } }, { bid: mk(4, 2), on: 'hcp', lo: 5, hi: 11, len: { 2: 6 } }, { bid: mk(3, 4), on: 'hcp', lo: 5, hi: 11 }];
    if (ob === mk(2, 0)) return [{ bid: mk(2, 1), tag: 'relay' }];
    if (ol === 2) {
      const c = [];
      if (S >= 2) c.push({ bid: mk(4, S), on: 'hcp', lo: 16, len: { [S]: 2 } });
      c.push({ bid: mk(3, 4), on: 'hcp', lo: 16, x: H => S < 2 || H.bal }, { bid: mk(3, S), on: 'hcp', hi: 15, len: { [S]: 3 }, tag: 'final' }, { bid: 'P' });
      return c;
    }
    if (ol === 3 && S < 4) return [S >= 2 ? { bid: mk(4, S), on: 'hcp', lo: 15, len: { [S]: 2 } } : { bid: mk(3, 4), on: 'hcp', lo: 16 }, { bid: 'P' }];
    return null;
  }
  function respondSuit(S) {
    const c = [{ bid: 'P', hi: 5 }];
    if (S >= 2) c.push(
      { bid: mk(4, S), sp: S, lo: 13, len: { [S]: 3 } },
      { bid: mk(3, S), sp: S, lo: 10, hi: 12, len: { [S]: 3 } },
      { bid: mk(2, S), sp: S, lo: 6, hi: 9, len: { [S]: 3 } });
    // At the one level: the longest four-card suit above S; up the line with 4-4, the higher with 5-5.
    const one = H => {
      let b = -1;
      for (let t = S + 1; t < 4; t++) if (H.L[t] >= 4 && (b < 0 || H.L[t] > H.L[b] || (H.L[t] === H.L[b] && H.L[t] >= 5))) b = t;
      return b;
    };
    for (let t = S + 1; t < 4; t++) c.push({ bid: mk(1, t), lo: 6, len: { [t]: 4 }, x: H => one(H) === t });
    if (S < 2) c.push({ bid: mk(3, 4), on: 'hcp', lo: 13, hi: 15, bal: true });
    const two = H => { let b = -1; for (let t = 0; t < S; t++) if (H.L[t] >= (t === 2 ? 5 : 4) && (b < 0 || H.L[t] >= H.L[b])) b = t; return b; };
    for (let t = 0; t < S; t++) c.push({ bid: mk(2, t), lo: 10, len: { [t]: t === 2 ? 5 : 4 }, x: H => two(H) === t });
    if (S < 2) c.push(
      { bid: mk(3, S), lo: 10, hi: 12, len: { [S]: S === 1 ? 4 : 5 } },
      { bid: mk(2, S), lo: 6, hi: 9, len: { [S]: S === 1 ? 4 : 5 } });
    if (S >= 2) c.push({ bid: mk(3, 4), on: 'hcp', lo: 13, hi: 15, bal: true });
    c.push({ bid: mk(2, 4), on: 'hcp', lo: 11, hi: 12, bal: true }, { bid: mk(1, 4), lo: 6, hi: 12 });
    return c;
  }
  function respond1NT() {
    const weak = H => { let b = -1; for (const t of [1, 2, 3]) if (H.L[t] >= 5 && (b < 0 || H.L[t] >= H.L[b])) b = t; return b; };
    const c = [];
    for (const t of [3, 2, 1]) c.push({ bid: mk(2, t), on: 'hcp', hi: 7, len: { [t]: 5 }, x: H => weak(H) === t, tag: 'final' });
    c.push({ bid: 'P', on: 'hcp', hi: 7 });
    c.push({ bid: mk(7, 4), on: 'hcp', lo: 20 }, { bid: mk(6, 4), on: 'hcp', lo: 18, hi: 19 },
      { bid: mk(4, 4), on: 'hcp', lo: 16, hi: 17, x: H => H.L[2] < 4 && H.L[3] < 4 });
    for (const t of [3, 2]) c.push({ bid: mk(4, t), on: 'hcp', lo: 10, hi: 15, len: { [t]: 6 } });
    for (const t of [3, 2]) c.push({ bid: mk(3, t), on: 'hcp', lo: 10, hi: 15, len: { [t]: 5 } });
    c.push({ bid: mk(2, 0), on: 'hcp', lo: 8, x: H => H.L[2] >= 4 || H.L[3] >= 4, tag: 'stayman' });
    c.push({ bid: mk(3, 4), on: 'hcp', lo: 10, hi: 15 }, { bid: mk(2, 4), on: 'hcp', lo: 8, hi: 9 });
    return c;
  }
  function strongRebid() {
    const c = [{ bid: mk(3, 4), on: 'hcp', lo: 25, bal: true }, { bid: mk(2, 4), on: 'hcp', lo: 22, hi: 24, bal: true }];
    for (const t of [3, 2]) c.push({ bid: mk(2, t), len: { [t]: 5 }, x: H => longest(H) === t });
    for (const t of [1, 0]) c.push({ bid: mk(3, t), len: { [t]: 5 }, x: H => longest(H) === t });
    c.push({ bid: mk(2, 4) });
    return c;
  }
  // The opener's second bid, after opening one of suit S and partner's response r.
  function rebid(x, S, r) {
    if (!isBid(r.c)) return null;
    const rl = lvl(r.c), T = stn(r.c);
    // The longest suit other than those named (4+), the higher of equals.
    const second = (H, not) => { let b = -1; for (let u = 3; u >= 0; u--) if (!not.includes(u) && H.L[u] >= 4 && (b < 0 || H.L[u] > H.L[b])) b = u; return b; };
    if (T === S) {
      if (S < 2) return null;
      if (rl === 2) return [{ bid: mk(4, S), sp: S, lo: 19 }, { bid: mk(3, S), sp: S, lo: 16, hi: 18 }, { bid: 'P', hi: 15 }];
      if (rl === 3) return [{ bid: mk(4, S), sp: S, lo: 14 }, { bid: 'P', hi: 13 }];
      return null;
    }
    const own = [{ bid: mk(3, S), lo: 16, hi: 18, len: { [S]: 6 } }, { bid: mk(2, S), lo: 12, hi: 15, len: { [S]: 6 } }];
    const newSuits = [];
    for (let u = 0; u < 4; u++) if (u !== S && u !== T) {
      if (u < S) newSuits.push({ bid: mk(2, u), lo: 12, hi: 18, len: { [u]: 4 }, x: H => second(H, [S, T]) === u });
      else newSuits.push({ bid: mk(2, u), lo: 17, len: { [u]: 4 }, x: H => second(H, [S, T]) === u });
    }
    if (T === 4) {
      if (rl !== 1) return null;
      return [{ bid: mk(2, 4), on: 'hcp', lo: 18, hi: 19, bal: true }, { bid: 'P', on: 'hcp', hi: 14, bal: true }, ...own,
        ...newSuits, { bid: mk(2, S), hi: 15, len: { [S]: 5 } }, { bid: 'P' }];
    }
    if (rl === 1) {
      const c = [];
      if (T >= 2) c.push({ bid: mk(4, T), sp: T, lo: 19, len: { [T]: 4 } });
      c.push({ bid: mk(3, T), sp: T, lo: 16, hi: 18, len: { [T]: 4 } }, { bid: mk(2, T), sp: T, lo: 12, hi: 15, len: { [T]: 4 } });
      const up = H => { for (let u = T + 1; u < 4; u++) if (H.L[u] >= 4) return u; return -1; };
      for (let u = T + 1; u < 4; u++) c.push({ bid: mk(1, u), lo: 12, hi: 18, len: { [u]: 4 }, x: H => up(H) === u });
      c.push({ bid: mk(1, 4), on: 'hcp', lo: 12, hi: 14, bal: true }, { bid: mk(2, 4), on: 'hcp', lo: 18, hi: 19, bal: true },
        ...own, ...newSuits, { bid: mk(2, S), len: { [S]: 5 } }, { bid: mk(1, 4), hi: 15 }, { bid: mk(2, S) });
      return c;
    }
    if (rl === 2 && T < S) {
      return [{ bid: mk(2, 4), on: 'hcp', lo: 12, hi: 14, bal: true }, { bid: mk(3, 4), on: 'hcp', lo: 18, hi: 19, bal: true },
        { bid: mk(3, T), sp: T, lo: 12, len: { [T]: T >= 2 ? 3 : 4 } }, ...own,
        ...newSuits.filter(k => k.bid > r.c && lvl(k.bid) === 2), { bid: mk(2, S), len: { [S]: 5 } }, { bid: mk(2, 4) }, { bid: mk(3, S) }];
    }
    return null;
  }
  // The opponents opened and our side hasn't acted yet.
  function overcall(x) {
    const theirs = x.theirs;
    const best = H => { let b = -1; for (let t = 3; t >= 0; t--) if (!theirs.has(t) && H.L[t] >= 5 && (b < 0 || H.L[t] > H.L[b])) b = t; return b; };
    const shape = H => [...theirs].every(t => H.L[t] <= 2) && [0, 1, 2, 3].every(t => theirs.has(t) || H.L[t] >= 3);
    const c = [{ bid: 'X', lo: 17, tag: 'takeout' }];
    if (x.cheapest(4) === 1) c.push({ bid: mk(1, 4), on: 'hcp', lo: 15, hi: 18, bal: true, x: H => [...theirs].every(t => H.stop[t]) });
    for (let t = 3; t >= 0; t--) if (!theirs.has(t)) {
      const l = x.cheapest(t);
      if (l <= 3) c.push({ bid: mk(l, t), lo: [0, 8, 11, 14][l], hi: 17, len: { [t]: 5 }, x: H => best(H) === t });
    }
    c.push({ bid: 'X', lo: 12, tag: 'takeout', x: shape }, { bid: 'P' });
    return c;
  }
  // Partner overcalled or doubled for takeout; this is our first action since.
  function advance(x, act, rho) {
    const theirs = x.theirs, rhoPassed = rho.c === 'P';
    const stops = H => [...theirs].every(t => H.stop[t]);
    const c = [];
    if (act.c === 'X' && x.tags[act.i] === 'takeout') {
      const pick = H => { let b = -1; for (let t = 3; t >= 0; t--) if (!theirs.has(t) && (b < 0 || H.L[t] > H.L[b] || (H.L[t] === H.L[b] && t >= 2 && b < 2))) b = t; return b; };
      if (rhoPassed) c.push({ bid: mk(3, 4), on: 'hcp', lo: 13, x: H => stops(H) && H.bal });
      for (let t = 3; t >= 0; t--) if (!theirs.has(t)) {
        const l0 = x.cheapest(t);
        if (l0 > 7) continue;
        if (!rhoPassed) { c.push({ bid: mk(l0, t), lo: 6, len: { [t]: 4 }, x: H => pick(H) === t }); continue; }
        if (t >= 2 && l0 <= 4) c.push({ bid: mk(4, t), lo: 13, len: { [t]: 4 }, x: H => pick(H) === t });
        if (l0 + 1 <= 4) c.push({ bid: mk(l0 + 1, t), lo: 9, hi: 12, len: { [t]: 4 }, x: H => pick(H) === t });
        c.push({ bid: mk(l0, t), hi: 12, x: H => pick(H) === t }, { bid: mk(l0, t), x: H => pick(H) === t });
      }
      c.push({ bid: 'P' });
      return c;
    }
    if (!isBid(act.c)) return null;
    const S = stn(act.c);
    if (S === 4) return rhoPassed && act.c === mk(1, 4) ? respond1NT() : null;
    const l0 = x.cheapest(S);
    if (S >= 2) c.push({ bid: mk(4, S), sp: S, lo: 13, len: { [S]: 3 } });
    if (l0 + 1 <= 4) c.push({ bid: mk(l0 + 1, S), sp: S, lo: 10, hi: 12, len: { [S]: 3 } });
    if (l0 <= 3) c.push({ bid: mk(l0, S), sp: S, lo: 6, hi: 9, len: { [S]: 3 } });
    c.push({ bid: mk(3, 4), on: 'hcp', lo: 13, x: H => stops(H) && H.bal });
    const five = H => { let b = -1; for (let t = 3; t >= 0; t--) if (t !== S && !theirs.has(t) && H.L[t] >= 5 && (b < 0 || H.L[t] > H.L[b])) b = t; return b; };
    for (let t = 3; t >= 0; t--) if (t !== S && !theirs.has(t) && x.cheapest(t) <= 2) c.push({ bid: mk(x.cheapest(t), t), lo: 10, len: { [t]: 5 }, x: H => five(H) === t });
    const nl = x.cheapest(4);
    if (nl <= 2) c.push({ bid: mk(nl, 4), on: 'hcp', lo: nl === 1 ? 8 : 11, hi: 12, x: stops });
    c.push({ bid: 'P' });
    return c;
  }

  // Place the contract: partner's points (their least) plus ours decide partscore, game or slam, and the
  // best fit (a major first) the strain.
  function chooseStrain(x, H) {
    const p = x.p, theirs = x.theirs;
    const ntOK = (H.bal || p.bal) && [...theirs].every(t => H.stop[t]);
    const C0 = H.pts + p.lo;
    let fit = -1, fitN = 0;
    for (let t = 0; t < 4; t++) {
      if (theirs.has(t)) continue;
      const n = H.L[t] + p.len[t];
      if (n >= 8 && (fit < 0 || (t >= 2 && fit < 2) || ((t >= 2) === (fit >= 2) && n > fitN))) { fit = t; fitN = n; }
    }
    if (fit >= 2) return fit;
    if (fit >= 0) return ntOK && C0 >= 25 && C0 < 33 ? 4 : fit;
    if (ntOK && C0 >= 25) return 4;
    let seven = -1;
    for (let t = 0; t < 4; t++) if (!theirs.has(t) && p.len[t] >= 4 && H.L[t] + p.len[t] >= 7 && (seven < 0 || t >= 2)) seven = t;
    if (seven >= 0) return seven;
    if (ntOK) return 4;
    const own = longest(H);
    if (H.L[own] >= 6 && !theirs.has(own)) return own;
    let pb = -1;
    for (let t = 0; t < 4; t++) if (!theirs.has(t) && p.len[t] >= 4 && H.L[t] >= 2 && (pb < 0 || p.len[t] > p.len[pb])) pb = t;
    return pb >= 0 ? pb : 4;
  }
  function place(x, H) {
    const p = x.p, last = x.last, cur = last ? last.c : -1;
    const ours = !!last && side(last.s) === side(x.me);
    const strain = chooseStrain(x, H);
    const mine = strain < 4 ? H.sp[strain] : H.hcp, C = mine + p.lo, Chi = mine + Math.min(p.hi, 37);
    const gl = gameLevel(strain);
    const target = C >= 37 ? 7 : C >= 33 ? 6 : C >= (strain < 2 ? 29 : 25) ? gl : 0;
    const penalty = () => (!ours && last && x.dbl === 0 && lvl(cur) >= 2 && C >= 23 ? 'X' : 'P');
    if (target) {
      const b = mk(target, strain);
      if (b > cur) return b;
      return ours ? 'P' : penalty();
    }
    if (!x.contested && p.lo > 0 && p.hi - p.lo <= 8 && C >= 23 && Chi >= 25) {
      const b = mk(gl - 1, strain);
      if (b > cur) return b;
      if (ours) return 'P';
    }
    if (ours && stn(cur) === strain) return 'P';
    const fitLen = strain < 4 ? H.L[strain] + p.len[strain] : 0;
    // Against bidding opponents, compete only with an 8-card fit (to the level of the trumps held) or
    // about half the points.
    const maxL = !x.contested ? 3 : C >= 21 ? (strain === 4 ? 2 : 3) : fitLen >= 8 ? Math.min(3, fitLen - 6) : 0;
    for (let l = 1; l <= maxL; l++) if (mk(l, strain) > cur) return mk(l, strain);
    return penalty();
  }
  function placeMeaning(x, b) {
    const p = x.p, l = lvl(b), s = stn(b), gl = gameLevel(s);
    let lo = 0, hi = 24 - p.lo;
    if (l === 7) { lo = 37 - p.lo; hi = 40; }
    else if (l === 6) { lo = 33 - p.lo; hi = 36 - p.lo; }
    else if (l >= gl) { lo = (s < 2 ? 29 : 25) - p.lo; hi = 32 - p.lo; }
    else if (l === gl - 1 && !x.contested && p.lo > 0 && p.hi - p.lo <= 8) { lo = 23 - p.lo; hi = 24 - p.lo; }
    lo = Math.max(0, lo);
    const m = { lo, hi: Math.max(lo, hi) };
    if (s < 4) m.len = { [s]: p.len[s] >= 4 ? Math.max(3, 8 - p.len[s]) : 5 };
    return m;
  }

  // A computer player's call.
  function cpuBid(G, seat) {
    const { info, tags } = infos(G.auction, G.dealer);
    const x = ctxOf(G.auction, G.dealer, seat, info, tags);
    const H = feat(G.hands[seat]);
    const cands = situation(x);
    if (cands) for (const k of cands) if (x.legal(k.bid) && okFor(H, k)) return k.bid;
    const c = place(x, H);
    return x.legal(c) ? c : 'P';
  }

  // ---------- the game ----------
  // Chicago: four deals make a round. Dealer moves round the table; deal 1 nobody is vulnerable, deals 2
  // and 3 the dealer's side, deal 4 both. A deal everyone passes is dealt again.
  // G = { dealNo, dealer, vul[2], hands[4], orig[4], phase: 'bid' | 'play' | 'done', auction, turn,
  //       contract: {level, strain, decl, dbl}, trick: [{s, c}], tricks: [{lead, cards, win}], won[2],
  //       lastTrick, pSuit[4], scores[2], result }
  function newDeal(G = {}, rand = Math.random) {
    const n = G.dealNo || 1, k = (n - 1) % 4, dealer = k;
    const vul = k === 0 ? [false, false] : k === 3 ? [true, true] : side(dealer) === 0 ? [true, false] : [false, true];
    const hands = D.deal(4, 13, rand).map(sortHand);
    return Object.assign(G, {
      dealNo: n, dealer, vul, hands, orig: hands.map(h => h.slice()), phase: 'bid', auction: [], turn: dealer,
      contract: null, trick: [], tricks: [], won: [0, 0], lastTrick: null, pSuit: [-1, -1, -1, -1],
      scores: G.scores || [0, 0], result: null,
    });
  }
  function nextDeal(G, rand) {
    if (!(G.result && G.result.passout)) G.dealNo = (G.dealNo || 0) + 1;
    return newDeal(G, rand);
  }
  // Make a call. Returns 'call', 'contract' (the auction is over and play starts) or 'passout'.
  function bid(G, call) {
    if (G.phase !== 'bid' || !legalCall(G.auction, G.dealer, G.turn, call)) throw new Error('bad call ' + call);
    G.auction.push(call);
    const n = G.auction.length, { last, dbl } = auctionState(G.auction, G.dealer);
    const ended = n >= 4 && G.auction.slice(-3).every(c => c === 'P');
    if (!last && n === 4) { G.phase = 'done'; G.result = { passout: true }; return 'passout'; }
    if (!last || !ended) { G.turn = (G.turn + 1) % 4; return 'call'; }
    const strain = stn(last.c), sd = side(last.s);
    const decl = G.auction.map((c, i) => ({ c, s: (G.dealer + i) % 4 })).find(k => isBid(k.c) && stn(k.c) === strain && side(k.s) === sd).s;
    G.contract = { level: lvl(last.c), strain, decl, dbl };
    const { tags } = infos(G.auction, G.dealer);
    G.auction.forEach((c, i) => {
      const s = (G.dealer + i) % 4;
      if (isBid(c) && stn(c) < 4 && G.pSuit[s] < 0 && !['strong', 'stayman', 'relay'].includes(tags[i])) G.pSuit[s] = stn(c);
    });
    G.phase = 'play'; G.turn = (decl + 1) % 4;
    return 'contract';
  }
  const dummyOf = G => partner(G.contract.decl);
  const dummyShown = G => G.phase !== 'bid' && (G.tricks.length > 0 || G.trick.length > 0);
  function legalCards(hand, trick) {
    if (!trick.length) return hand.slice();
    const ls = SU[trick[0].c], f = hand.filter(c => SU[c] === ls);
    return f.length ? f : hand.slice();
  }
  const beatsC = (c, w, tr) => (SU[c] === SU[w] ? RV[c] > RV[w] : SU[c] === tr);
  function winnerOf(trick, tr) { let w = trick[0]; for (let i = 1; i < trick.length; i++) if (beatsC(trick[i].c, w.c, tr)) w = trick[i]; return w; }
  // Play a card for the seat whose turn it is. Returns 'card', 'trick' (the fourth card: the winner leads
  // next) or 'done' (the thirteenth trick).
  function play(G, c) {
    const s = G.turn;
    if (G.phase !== 'play' || !legalCards(G.hands[s], G.trick).includes(c)) throw new Error('bad card ' + c);
    G.hands[s] = G.hands[s].filter(x => x !== c);
    G.trick.push({ s, c });
    if (G.trick.length < 4) { G.turn = (s + 1) % 4; return 'card'; }
    const w = winnerOf(G.trick, G.contract.strain).s;
    G.won[side(w)]++;
    G.tricks.push({ lead: G.trick[0].s, cards: G.trick.map(t => t.c), win: w });
    G.lastTrick = { trick: G.trick, win: w };
    G.trick = []; G.turn = w;
    if (G.tricks.length < 13) return 'trick';
    finish(G);
    return 'done';
  }
  // Points for the declaring side: positive if the contract makes, negative if it goes down.
  function score(ct, tricks, vul) {
    const { level, strain, dbl } = ct, need = level + 6;
    if (tricks >= need) {
      const per = strain >= 2 ? 30 : 20, mult = [1, 2, 4][dbl];
      const tp = (level * per + (strain === 4 ? 10 : 0)) * mult;
      let sc = tp + (tp >= 100 ? (vul ? 500 : 300) : 50);
      if (level === 6) sc += vul ? 750 : 500;
      if (level === 7) sc += vul ? 1500 : 1000;
      sc += 50 * dbl;
      sc += (tricks - need) * (dbl ? (vul ? 200 : 100) * dbl : per);
      return sc;
    }
    const u = need - tricks;
    if (!dbl) return -u * (vul ? 100 : 50);
    const p = vul ? 200 + (u - 1) * 300 : u === 1 ? 100 : u === 2 ? 300 : 500 + (u - 3) * 300;
    return -p * dbl;
  }
  // Points go to the side that earns them: the declarers when they make it, the defenders when it goes down.
  function finish(G) {
    const ct = G.contract, sd = side(ct.decl), tricks = G.won[sd];
    const pts = score(ct, tricks, G.vul[sd]);
    const gain = [0, 0];
    if (pts >= 0) gain[sd] = pts; else gain[1 - sd] = -pts;
    G.scores[0] += gain[0]; G.scores[1] += gain[1];
    G.phase = 'done';
    G.result = { contract: ct, tricks, need: ct.level + 6, pts, gain };
  }

  // ---------- card play ----------
  // A quick player that only looks at what its seat may see (its hand, the cards played, and its partner's
  // hand on the declaring side). Used by 'easy' players, and to play out the deals 'normal' ones imagine.
  function heur(st, s) {
    const hand = st.hands[s], tr = st.tr, trick = st.trick;
    const leg = legalCards(hand, trick);
    if (leg.length === 1) return leg[0];
    const mine = x => hand.includes(x);
    const master = c => { for (let r = RV[c] + 1; r <= 14; r++) { const x = CARD[SU[c]][r]; if (!st.out[x] && !mine(x)) return false; } return true; };
    const lowest = a => a.reduce((m, c) => (RV[c] < RV[m] ? c : m));
    const highest = a => a.reduce((m, c) => (RV[c] > RV[m] ? c : m));
    const discard = () => {
      const pool = hand.filter(c => SU[c] !== tr);
      if (!pool.length) return lowest(hand);
      let best = null, bs = 1e9;
      for (let su = 0; su < 4; su++) {
        const g = pool.filter(c => SU[c] === su);
        if (!g.length) continue;
        const sc = RV[lowest(g)] + (g.some(master) ? 6 : 0) - g.length * 0.5;
        if (sc < bs) { bs = sc; best = lowest(g); }
      }
      return best;
    };
    if (!trick.length) return leadCard(st, s, hand, master);
    const w = winnerOf(trick, tr), pWin = w.s === partner(s), last = trick.length === 3;
    const follow = leg.filter(c => SU[c] === SU[trick[0].c]);
    if (follow.length) {
      if (pWin) return lowest(follow);
      const win = follow.filter(c => beatsC(c, w.c, tr));
      if (!win.length) return lowest(follow);
      if (last) return lowest(win);
      const mw = win.filter(master);
      if (mw.length) return lowest(mw);
      if (trick.length === 2) {
        // Third hand high, but the lowest of cards that are as good.
        let c = highest(win);
        for (let r = RV[c] - 1; r >= 2; r--) {
          const x = CARD[SU[c]][r];
          if (SU[c] === SU[w.c] && r <= RV[w.c]) break;
          if (mine(x)) c = x; else if (!st.out[x]) break;
        }
        return c;
      }
      return RV[trick[0].c] >= 11 ? lowest(win) : lowest(follow);
    }
    if (pWin && (last || master(w.c) || SU[w.c] === tr)) return discard();
    if (tr < 4) { const ok = hand.filter(c => SU[c] === tr && beatsC(c, w.c, tr)); if (ok.length) return lowest(ok); }
    return discard();
  }
  function leadCard(st, s, hand, master) {
    const tr = st.tr, pa = partner(s), we = side(s) === side(st.decl);
    const g = [[], [], [], []];
    for (const c of hand) g[SU[c]].push(c);
    for (const a of g) a.sort((a1, b1) => RV[b1] - RV[a1]);
    const low = a => a[a.length - 1];
    const seq = a => (a.length >= 2 && RV[a[0]] >= 11 && RV[a[0]] - RV[a[1]] === 1 ? a[0] : null);
    const sides = [0, 1, 2, 3].filter(t => t !== tr && g[t].length);
    if (we && tr < 4) {
      const ph = st.hands[pa];
      let outT = 0;
      for (let r = 2; r <= 14; r++) { const x = CARD[tr][r]; if (!st.out[x] && !hand.includes(x) && !ph.includes(x)) outT++; }
      const ourT = g[tr].length + ph.filter(c => SU[c] === tr).length;
      if (outT > 0 && g[tr].length && ourT > outT) return master(g[tr][0]) ? g[tr][0] : low(g[tr]);
      // A loser partner can ruff (from the hand with more trumps).
      const pT = ph.filter(c => SU[c] === tr).length;
      if (pT && pT <= g[tr].length) for (const t of sides) if (!ph.some(c => SU[c] === t) && !master(g[t][g[t].length - 1])) return low(g[t]);
      if (outT === 0) for (const t of sides) if (master(g[t][0])) return g[t][0];
    } else {
      for (const t of sides) if (master(g[t][0]) && (tr === 4 || st.n > 0)) return g[t][0];
    }
    if (st.n === 0 && !we) {
      const ps = st.pSuit[pa];
      if (ps >= 0 && ps !== tr && g[ps].length) { const a = g[ps]; return a.length <= 2 || seq(a) || RV[a[0]] === 14 ? a[0] : low(a); }
      if (tr === 4) {
        const t = sides.reduce((b, u) => (g[u].length > g[b].length ? u : b), sides[0]);
        return seq(g[t]) || (g[t].length >= 4 ? g[t][3] : low(g[t]));
      }
      for (const t of sides) if (seq(g[t])) return g[t][0];
      if (g[tr].length) for (const t of sides) if (g[t].length === 1 && RV[g[t][0]] < 11) return g[t][0];
      const safe = sides.filter(t => !(RV[g[t][0]] === 14 && (g[t].length < 2 || RV[g[t][1]] !== 13)));
      const from = safe.length ? safe : sides.length ? sides : [tr];
      const t = from.reduce((b, u) => (g[u].length > g[b].length ? u : b), from[0]);
      return low(g[t]);
    }
    if (!sides.length) return master(g[tr][0]) ? g[tr][0] : low(g[tr]);
    const t = sides.reduce((b, u) => (g[u].length > g[b].length ? u : b), sides[0]);
    return seq(g[t]) || low(g[t]);
  }

  // The state the players work on: hands, the trick, cards out (a 52-byte mask).
  function simState(G, hands) {
    const out = new Uint8Array(52);
    for (const t of G.tricks) for (const c of t.cards) out[c] = 1;
    for (const t of G.trick) out[t.c] = 1;
    return { hands: hands || G.hands.map(h => h.slice()), trick: G.trick.map(t => ({ s: t.s, c: t.c })), turn: G.turn,
      tr: G.contract.strain, decl: G.contract.decl, level: G.contract.level, won: G.won.slice(), out, n: G.tricks.length, pSuit: G.pSuit };
  }
  function simPlay(st, c) {
    const h = st.hands[st.turn];
    h.splice(h.indexOf(c), 1);
    st.trick.push({ s: st.turn, c }); st.out[c] = 1;
    if (st.trick.length < 4) { st.turn = (st.turn + 1) % 4; return; }
    const w = winnerOf(st.trick, st.tr).s;
    st.won[side(w)]++; st.n++; st.trick = []; st.turn = w;
  }
  // Cards in one hand that are as good as each other (nothing unplayed between them): keep the lowest.
  function distinct(cards, out) {
    const cs = cards.slice().sort((a, b) => SU[a] - SU[b] || RV[b] - RV[a]), keep = [];
    for (let i = 0; i < cs.length; i++) {
      const c = cs[i], n = cs[i + 1];
      let same = n != null && SU[n] === SU[c];
      if (same) for (let r = RV[n] + 1; r < RV[c]; r++) if (!out[CARD[SU[c]][r]]) { same = false; break; }
      if (!same) keep.push(c);
    }
    return keep;
  }
  // Deal the unseen cards to the hidden seats, keeping to the suits each has shown out of.
  function sampleHidden(cards, hidden, need, voids, rand) {
    for (let tries = 0; tries < 40; tries++) {
      const pool = D.shuffle(cards.slice(), rand), out = {};
      for (const h of hidden) out[h] = [];
      let ok = true;
      for (const c of pool) {
        const el = hidden.filter(h => out[h].length < need[h] && (tries > 30 || !voids[h][SU[c]]));
        if (!el.length) { ok = false; break; }
        let r = rand() * el.reduce((a, h) => a + need[h] - out[h].length, 0), pick = el[el.length - 1];
        for (const h of el) { r -= need[h] - out[h].length; if (r < 0) { pick = h; break; } }
        out[pick].push(c);
      }
      if (ok) return out;
    }
    return null;
  }
  // A computer player's card. 'normal' imagines `samples` deals of the cards it can't see, plays each
  // choice out in all of them (with heur) and keeps the one that does best for its side.
  function cpuCard(G, seat, level = 'normal', rand = Math.random, samples = 32) {
    if (level === 'easy') return heur(simState(G), seat);
    const st0 = simState(G);
    const cands = distinct(legalCards(G.hands[seat], G.trick), st0.out);
    if (cands.length === 1) return cands[0];
    const decl = G.contract.decl, dummy = partner(decl), me = seat === dummy ? decl : seat;
    const known = new Set([me, seat]);
    if (dummyShown(G)) known.add(dummy);
    const hidden = [0, 1, 2, 3].filter(s => !known.has(s));
    const unseen = [];
    for (let c = 0; c < 52; c++) if (!st0.out[c] && ![...known].some(s => G.hands[s].includes(c))) unseen.push(c);
    const voids = [0, 1, 2, 3].map(() => [false, false, false, false]);
    for (const t of [...G.tricks.map(t => t.cards.map((c, i) => ({ s: (t.lead + i) % 4, c }))), G.trick])
      for (const p of t.slice(1)) if (SU[p.c] !== SU[t[0].c]) voids[p.s][SU[t[0].c]] = true;
    const need = G.hands.map(h => h.length);
    const sd = side(seat), dsd = side(decl), goal = G.contract.level + 6;
    const totals = cands.map(() => 0);
    const n = hidden.length ? samples : 1;
    for (let k = 0; k < n; k++) {
      const deal = hidden.length ? sampleHidden(unseen, hidden, need, voids, rand) : {};
      if (!deal) continue;
      const hands = G.hands.map((h, s) => (hidden.includes(s) ? deal[s] : h));
      cands.forEach((c, i) => {
        const st = simState(G, hands.map(h => h.slice()));
        simPlay(st, c);
        while (st.n < 13) simPlay(st, heur(st, st.turn));
        const made = st.won[dsd] >= goal;
        totals[i] += st.won[sd] + ((sd === dsd) === made ? 3 : 0);
      });
    }
    let bi = 0;
    totals.forEach((v, i) => { if (v > totals[bi]) bi = i; });
    return cands[bi];
  }

  return { SW, bsuit, rv, cardOf: (r, s) => CARD[s][r], DISPLAY, sortHand, side, partner, lvl, stn, mk, isBid, gameLevel,
    feat, auctionState, legalCall, infos, cpuBid, newDeal, nextDeal, bid, dummyOf, dummyShown, legalCards, winnerOf,
    play, score, heur, simState, cpuCard };
});
