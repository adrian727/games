'use strict';
// Tien Gow (天九), four players with Chinese dominoes: the rules and the computer players. No DOM:
// `TienGow` in the page, `module.exports` in Node. The whole game is one plain-JSON object (see newDeal).
//
// The tiles are ../common/tiles.js (Tiles); military tiles in a group tie.
//
// What can be played (a "play", { type, key, n }: a lower key is higher; a play only beats one of the
// same type):
//   c1 a civil tile · m1 a military tile
//   c2 two of a civil kind · m2 two military tiles of the same group (九 八 七 五)
//   x2 a civil and a military tile: 天九, 地八, 人七, 和五 (key 0..3)
//   zun 至尊, 丁三 and 二四: unbeatable when led, and only a discard when not
//   c3 two 天 and a 九 (… down to two 和 and a 五) · m3 a 天 and two 九 (…) · q4 two 天 and two 九 (…)
(function (root, factory) {
  const m = factory(root.Tiles || require('../common/tiles.js'));
  if (typeof module === 'object' && module.exports) module.exports = m;
  else root.TienGow = m;
})(typeof window !== 'undefined' ? window : globalThis, function (D) {
  const { KINDS, kind, civ, rank, ZUN3, ZUN6, order, sortHand } = D;
  const MIX = [0, 1, 2, 4];                 // 天 goes with 九, 地 with 八, 人 with 七, 和 with 五

  function classify(tiles) {
    const n = tiles.length;
    const cs = tiles.filter(civ).map(rank).sort((a, b) => a - b), ms = tiles.filter(t => !civ(t)).map(rank).sort((a, b) => a - b);
    if (n === 1) return { n, type: cs.length ? 'c1' : 'm1', key: cs.length ? cs[0] : ms[0] };
    if (n === 2) {
      if (cs.length === 2) return cs[0] === cs[1] ? { n, type: 'c2', key: cs[0] } : null;
      if (ms.length === 2) {
        if (ms[0] === 3 && ms[1] === 5) return { n, type: 'zun', key: 0 };
        return ms[0] === ms[1] && ms[0] !== 3 && ms[0] !== 5 ? { n, type: 'm2', key: ms[0] } : null;
      }
      return cs[0] <= 3 && ms[0] === MIX[cs[0]] ? { n, type: 'x2', key: cs[0] } : null;
    }
    // Triples and fours: civil tiles all one of 天 地 人 和, military all its matching group.
    if (n > 4 || !cs.length || !ms.length || cs[0] > 3 || cs.some(r => r !== cs[0]) || ms.some(r => r !== MIX[cs[0]])) return null;
    if (cs.length > 2 || ms.length > 2) return null;
    return { n, type: n === 4 ? 'q4' : cs.length === 2 ? 'c3' : 'm3', key: cs[0] };
  }
  const beats = (p, q) => !!p && p.type === q.type && p.type !== 'zun' && p.key < q.key;

  // ---------- the game ----------
  // G = { dealNo, banker, hands[4], turn, trick: {lead, n, play, best, plays: [{s, tiles, up}]} | null,
  //       lastTrick, won[4] (tiles won, 支), up[32] (tiles played face up), gone[32] (seat that discarded a tile
  //       face down, or -1), pay[4] (this deal so far), zun (who led 至尊, or -1), phase 'play'|'done',
  //       scores[4], result }
  // Seats: 0 you, then 1, 2, 3 to your right round the table (counter-clockwise, as in Chinese games).
  function newDeal(G = {}, rand = Math.random) {
    const tiles = D.shuffle(D.all(), rand);
    const banker = G.result ? G.result.winner : G.banker != null ? G.banker : Math.floor(rand() * 4);
    return Object.assign(G, {
      dealNo: (G.dealNo || 0) + 1, banker, hands: [0, 1, 2, 3].map(s => sortHand(tiles.slice(s * 8, s * 8 + 8))),
      turn: banker, trick: null, lastTrick: null, won: [0, 0, 0, 0], up: Array(32).fill(false), gone: Array(32).fill(-1),
      pay: [0, 0, 0, 0], zun: -1, phase: 'play', scores: G.scores || [0, 0, 0, 0], result: null,
    });
  }
  // The last trick, when one more tile each ends the deal.
  const lastTrickFor = (G, s, n) => G.hands[s].length === n;
  // A player who has won nothing can't win a one-tile last trick (they can with two or more tiles).
  const blocked = (G, s, n) => n === 1 && lastTrickFor(G, s, n) && G.won[s] === 0;
  // Why a move isn't allowed ('notYours', 'notCombo', 'count', 'tooLow', 'zunFollow', 'blocked'), or '' if it is.
  // A move is { tiles, up }: up = played face up (to lead or to beat), otherwise a face-down discard.
  function check(G, s, move) {
    const { tiles, up } = move;
    if (!tiles.length || !tiles.every(t => G.hands[s].includes(t)) || new Set(tiles).size !== tiles.length) return 'notYours';
    const tr = G.trick;
    if (!tr) return up && classify(tiles) ? '' : 'notCombo';
    if (tiles.length !== tr.n) return 'count';
    if (!up) return '';
    const p = classify(tiles);
    if (!p) return 'notCombo';
    if (p.type === 'zun' || tr.play.type === 'zun') return 'zunFollow';
    if (!beats(p, tr.plays.find(x => x.s === tr.best).play)) return 'tooLow';
    if (blocked(G, s, tr.n)) return 'blocked';
    return '';
  }
  // Apply the turn's move. Returns 'play', 'trick' (a trick ended: G.lastTrick) or 'done' (the deal ended).
  function play(G, move) {
    const s = G.turn, why = check(G, s, move);
    if (why) throw new Error('bad move: ' + why);
    const tiles = move.tiles.slice();
    G.hands[s] = G.hands[s].filter(t => !tiles.includes(t));
    const p = move.up ? classify(tiles) : null;
    if (move.up) for (const t of tiles) G.up[t] = true; else for (const t of tiles) G.gone[t] = s;
    if (!G.trick) {
      G.trick = { lead: s, n: tiles.length, play: p, best: s, plays: [] };
      if (p.type === 'zun') { // 賀尊: the others pay at once, double between the banker and the rest
        G.zun = s;
        for (let o = 0; o < 4; o++) if (o !== s) { const a = o === G.banker || s === G.banker ? 4 : 2; G.pay[o] -= a; G.pay[s] += a; }
      }
    } else if (move.up) G.trick.best = s;
    G.trick.plays.push({ s, tiles, up: !!move.up, play: p });
    if (G.trick.plays.length < 4) { G.turn = (s + 1) % 4; return 'play'; }
    const tr = G.trick;
    tr.win = tr.best;
    G.won[tr.win] += tr.n;
    G.lastTrick = tr; G.trick = null; G.turn = tr.win;
    if (G.hands.every(h => !h.length)) { finish(G); return 'done'; }
    return 'trick';
  }
  // Settling (結): whoever wins the last trick wins the deal. Each other player pays the winner 4 less the
  // tiles they won (5 if none); one who won 5 or 6 gets 1 or 2 back instead. The winner taking 7 tiles
  // (七支) gets 10 from each, all 8 (八支) 20. Payments to or from the banker are doubled, and winning the last
  // trick by leading 至尊 (包尊結) doubles everything again.
  function settle(won, w, banker, zunJie) {
    const pay = [0, 0, 0, 0];
    for (let l = 0; l < 4; l++) {
      if (l === w) continue;
      let a = won[w] === 8 ? 20 : won[w] === 7 ? 10 : won[l] === 0 ? 5 : 4 - won[l];
      if (a > 0 && (l === banker || w === banker)) a *= 2;
      if (a > 0 && zunJie) a *= 2;
      pay[l] -= a; pay[w] += a;
    }
    return pay;
  }
  function finish(G) {
    const tr = G.lastTrick, w = tr.win, zunJie = tr.play.type === 'zun';
    const set = settle(G.won, w, G.banker, zunJie);
    const pay = G.pay.map((p, s) => p + set[s]);
    for (let s = 0; s < 4; s++) G.scores[s] += pay[s];
    G.phase = 'done';
    G.result = { winner: w, won: G.won.slice(), pay, hezun: G.pay.slice(), zun: G.zun, zunJie,
      special: G.won[w] === 8 ? 'eight' : G.won[w] === 7 ? 'seven' : '', banker: G.banker, last: tr.plays.find(x => x.s === w).tiles };
  }

  // ---------- finding plays ----------
  // Every distinct play in a hand (tiles of a kind are interchangeable), optionally only of n tiles.
  function options(hand, n) {
    const out = [], seen = new Set(), h = hand.slice();
    for (let k = n || 1; k <= (n || Math.min(4, h.length)); k++) {
      if (k > h.length) break;
      for (const m of D.combos(h.length, k)) {
        const tiles = D.pick(h, m), p = classify(tiles);
        if (!p) continue;
        const id = tiles.map(kind).sort((a, b) => a - b).join();
        if (seen.has(id)) continue;
        seen.add(id); out.push({ tiles, play: p });
      }
    }
    return out;
  }
  // How many of each civil rank and military group player s hasn't seen (not in their hand, not played face
  // up, not discarded by them). Tiles others discarded face down count as unseen: s can't know them.
  function unseen(G, s) {
    const c = Array(11).fill(0), m = Array(6).fill(0), mine = new Set(G.hands[s]);
    for (let t = 0; t < 32; t++) {
      if (mine.has(t) || G.up[t] || G.gone[t] === s) continue;
      if (civ(t)) c[rank(t)]++; else m[rank(t)]++;
    }
    return { c, m };
  }
  // Could some set of unseen tiles beat play p?
  function beatable(p, u) {
    const { c, m } = u;
    for (let k = 0; k < p.key; k++) {
      switch (p.type) {
        case 'c1': if (c[k]) return true; break;
        case 'm1': if (m[k]) return true; break;
        case 'c2': if (c[k] >= 2) return true; break;
        case 'm2': if (k !== 3 && m[k] >= 2) return true; break;
        case 'x2': if (c[k] && m[MIX[k]]) return true; break;
        case 'c3': if (c[k] >= 2 && m[MIX[k]]) return true; break;
        case 'm3': if (c[k] && m[MIX[k]] >= 2) return true; break;
        case 'q4': if (c[k] >= 2 && m[MIX[k]] >= 2) return true; break;
      }
    }
    return false;
  }
  // Roughly how likely nobody else beats p: certain if no unseen tiles can, otherwise less the more
  // unseen tiles beat it (singles) or a flat guess for sets (someone needs the right two tiles).
  function safety(p, u, G, s) {
    if (p.type === 'zun') return 1;
    if (!beatable(p, u)) return 1;
    if (p.n > 1) return 0.65;
    let b = 0;
    if (p.type === 'c1') for (let k = 0; k < p.key; k++) b += u.c[k];
    else for (let k = 0; k < p.key; k++) b += u.m[k];
    const U = u.c.reduce((a, x) => a + x, 0) + u.m.reduce((a, x) => a + x, 0);
    const held = G.hands.reduce((a, h, o) => a + (o === s ? 0 : h.length), 0);
    return Math.pow(1 - Math.min(1, held / Math.max(1, U)), b);
  }
  // How well a hand will do at the end: the safety of its best single tile (the last trick is usually one
  // tile), plus a little for every other safe play.
  function endStrength(hand, u, G, s) {
    if (!hand.length) return 0;
    let best = 0;
    for (const t of hand) best = Math.max(best, safety(classify([t]), u, G, s));
    return best;
  }
  // A tile's worth keeping: its strength as a single, and more if it makes a set with another tile.
  function keepValue(t, hand) {
    let v = civ(t) ? 1 - rank(t) / 11 : 1 - rank(t) / 6;
    for (const o of hand) if (o !== t && classify([t, o]) && classify([t, o]).type !== 'zun') { v += 0.4; break; }
    if ((t === ZUN3 || t === ZUN6) && hand.includes(t === ZUN3 ? ZUN6 : ZUN3)) v += 1;
    return v;
  }
  // The n tiles least worth keeping, and a couple of other choices close to it.
  function discards(hand, n, many = 1) {
    const vs = hand.map(t => [t, keepValue(t, hand)]).sort((a, b) => a[1] - b[1]);
    const out = [vs.slice(0, n).map(x => x[0])];
    if (many > 1 && hand.length > n) {
      const seen = new Set([out[0].map(kind).sort().join()]);
      for (let i = n; i < vs.length && out.length < many; i++) {
        for (let j = 0; j < n && out.length < many; j++) {
          const alt = out[0].slice(); alt[j] = vs[i][0];
          const id = alt.map(kind).sort().join();
          if (!seen.has(id)) { seen.add(id); out.push(alt); }
        }
      }
    }
    return out;
  }
  const W_END = 2.5; // how much the last trick matters next to tiles won now

  // The quick player: weighs tiles won now against keeping a strong tile for the last trick.
  function heur(G, s) {
    const hand = G.hands[s], u = unseen(G, s), tr = G.trick;
    const rest = tiles => hand.filter(t => !tiles.includes(t));
    if (!tr) {
      let best = null, bv = -1e9;
      for (const o of options(hand)) {
        const r = rest(o.tiles);
        let v = o.play.n * safety(o.play, u, G, s) + (r.length ? W_END * endStrength(r, u, G, s) : W_END * safety(o.play, u, G, s));
        if (o.play.type === 'zun') v += 2;
        v -= o.tiles.reduce((a, t) => a + keepValue(t, hand), 0) * 0.05;
        if (v > bv) { bv = v; best = o; }
      }
      return { tiles: best.tiles, up: true };
    }
    const dis = discards(hand, tr.n)[0];
    const keep = rest(dis);
    let bv = keep.length ? W_END * endStrength(keep, u, G, s) : 0, best = { tiles: dis, up: false };
    const left = 3 - tr.plays.length; // players still to play after s
    for (const o of options(hand, tr.n)) {
      if (check(G, s, { tiles: o.tiles, up: true })) continue;
      const r = rest(o.tiles), safe = left === 0 ? 1 : safety(o.play, u, G, s);
      const v = tr.n * safe + (r.length ? W_END * endStrength(r, u, G, s) : W_END * safe) + 0.01;
      if (v > bv) { bv = v; best = { tiles: o.tiles, up: true }; }
    }
    return best;
  }

  // A copy of the game with the tiles s can't see dealt out at random (keeping hand sizes).
  function simState(G, s, rand) {
    const pool = [], mine = new Set(G.hands[s]);
    for (let t = 0; t < 32; t++) if (!mine.has(t) && !G.up[t] && G.gone[t] !== s) pool.push(t);
    D.shuffle(pool, rand);
    let i = 0;
    const hands = G.hands.map((h, o) => (o === s ? h.slice() : pool.slice(i, (i += h.length))));
    return {
      banker: G.banker, hands, turn: G.turn, won: G.won.slice(), up: G.up.slice(), gone: G.gone.slice(), pay: G.pay.slice(),
      zun: G.zun, phase: G.phase, scores: [0, 0, 0, 0], lastTrick: null,
      trick: G.trick && { ...G.trick, plays: G.trick.plays.slice() },
    };
  }
  // A computer player's move. Easy: the quick player. Normal: try each sensible move on `samples` guesses at
  // the hidden tiles, play each guess out with the quick player, and keep the move that wins most.
  function cpuMove(G, s, level = 'normal', rand = Math.random, samples = 24) {
    const h = heur(G, s);
    if (level === 'easy') return h;
    const tr = G.trick, hand = G.hands[s];
    let cands;
    if (!tr) cands = options(hand).map(o => ({ tiles: o.tiles, up: true }));
    else {
      cands = options(hand, tr.n).filter(o => !check(G, s, { tiles: o.tiles, up: true })).map(o => ({ tiles: o.tiles, up: true }));
      for (const d of discards(hand, tr.n, 3)) cands.push({ tiles: d, up: false });
    }
    if (cands.length <= 1) return cands[0] || h;
    const tot = cands.map(() => 0);
    for (let k = 0; k < samples; k++) {
      const base = simState(G, s, rand);
      cands.forEach((m, i) => {
        const S = { ...base, hands: base.hands.map(x => x.slice()), won: base.won.slice(), up: base.up.slice(), gone: base.gone.slice(),
          pay: base.pay.slice(), scores: [0, 0, 0, 0], trick: base.trick && { ...base.trick, plays: base.trick.plays.slice() } };
        play(S, m);
        while (S.phase === 'play') play(S, heur(S, S.turn));
        tot[i] += S.result.pay[s] + 0.1 * S.won[s];
      });
    }
    let bi = 0;
    for (let i = 1; i < cands.length; i++) if (tot[i] > tot[bi]) bi = i;
    return cands[bi];
  }

  return { KINDS, kind, civ, rank, order, sortHand, ZUN3, ZUN6, MIX, classify, beats, newDeal, check, play, settle,
    options, unseen, beatable, heur, cpuMove, discards, blocked };
});
