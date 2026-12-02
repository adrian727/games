'use strict';
// Taiwanese 16-tile mahjong (台灣十六張), with no DOM: winning hands, tai, payouts, the flow of a hand and
// the computer players. Tiles and hand shapes come from ../common/tiles.js (MahjongTiles). `Taiwan` in the
// page; module.exports in Node (tests). Seats 0-3 play in that order (0 is the person; 1 sits on their right).
//
// Everyone holds 16 tiles; a win is 17: five sets and a pair. Any complete hand may win (no minimum tai).
// The last 16 tiles of the wall are never drawn (留牌): the hand is drawn when only they are left.
(function (root, T) {
const { isSuit, suitOf, isHonor, isWind, isDragon, isFlower, isTerminal, flowerNum, newWall, countsOf, meldTiles, isExposed,
  removeN, chowStarts, decompose, waitsOf, needStd, needPung } = T;

const HAND = 16, SETS = 5, KEEP = 16;
const BASE = 300, PER_TAI = 100; // 底 300, 每台 100
const tilesLeft = G => Math.max(0, G.wall.length - KEEP);

// ---------- scoring ----------
// Score a winning hand. hand: { tiles: the concealed tiles including the winning one, melds, flowers }.
// ctx: { win, selfDraw, seatWind, roundWind, lastTile, kongDraw, robKong, heavenly, earthly, human, single }.
// single: the hand was waiting on one kind only (獨聽). Returns the best reading, { tai, items: [[key, tai]] },
// or null if it isn't a win. The dealer's own tai (莊家, 連莊) are added when paying (see pay).
function scoreHand(hand, ctx) {
  const melds = hand.melds || [], flowers = hand.flowers || [];
  const n = SETS - melds.length;
  if (hand.tiles.length !== 3 * n + 2) return null;
  const c = countsOf(hand.tiles);
  const all = hand.tiles.concat(...melds.map(meldTiles));
  const readings = decompose(c, n).map(d => readHand(d, melds, all, flowers, ctx));
  if (!readings.length) return null;
  return readings.reduce((a, b) => (b.tai > a.tai ? b : a));
}
function readHand(d, melds, all, flowers, ctx) {
  const sets = melds.map(m => ({ type: m.type === 'chow' ? 'chow' : 'pung', tile: m.tile, concealed: !isExposed(m), claimed: isExposed(m) }))
    .concat(d.sets.map(s => ({ type: s.type, tile: s.tile, concealed: true, inHand: true })));
  // A pung completed by someone's discard is not concealed, unless the winning tile can sit elsewhere.
  if (!ctx.selfDraw && ctx.win != null) {
    const elsewhere = d.pair === ctx.win || d.sets.some(s => s.type === 'chow' && ctx.win >= s.tile && ctx.win <= s.tile + 2);
    const s = !elsewhere && sets.find(x => x.inHand && x.type === 'pung' && x.tile === ctx.win);
    if (s) s.concealed = false;
  }
  const pungs = sets.filter(s => s.type === 'pung'), chows = sets.filter(s => s.type === 'chow');
  const items = [];
  const add = (k, f) => items.push([k, f]);
  if (ctx.heavenly) add('heavenly', 24);
  else if (ctx.earthly) add('earthly', 16);
  else if (ctx.human) add('human', 16);

  const closed = !melds.some(isExposed);
  if (closed && ctx.selfDraw) add('closedSelf', 3);
  else if (closed) add('closed', 1);
  else if (ctx.selfDraw) add('selfDrawn', 1);

  const suits = new Set(all.filter(isSuit).map(suitOf)), honors = all.some(isHonor);
  if (all.every(isHonor)) add('allHonors', 16);
  else if (suits.size === 1 && !honors) add('pureFlush', 8);
  else if (suits.size === 1) add('halfFlush', 4);
  if (pungs.length === SETS) add('allPungs', 4);
  const hidden = pungs.filter(s => s.concealed).length;
  if (hidden === 5) add('fiveConcealed', 8);
  else if (hidden === 4) add('fourConcealed', 5);
  else if (hidden === 3) add('threeConcealed', 2);

  const dragons = pungs.filter(s => isDragon(s.tile));
  if (dragons.length === 3) add('greatDragons', 8);
  else if (dragons.length === 2 && isDragon(d.pair)) add('smallDragons', 4);
  else for (const s of dragons) add(['red', 'green', 'white'][s.tile - 31], 1);
  const winds = pungs.filter(s => isWind(s.tile));
  if (winds.length === 4) add('greatWinds', 16);
  else if (winds.length === 3 && isWind(d.pair)) add('smallWinds', 8);
  else {
    if (winds.some(s => s.tile === 27 + ctx.seatWind)) add('seatWind', 1);
    if (winds.some(s => s.tile === 27 + ctx.roundWind)) add('roundWind', 1);
  }
  // 平胡: five chows, no honours and no flowers, won on someone's discard with a two-sided wait.
  if (chows.length === SETS && !honors && !flowers.length && !ctx.selfDraw && ctx.win != null &&
      d.sets.some(s => s.type === 'chow' && ((ctx.win === s.tile && s.tile % 9 !== 6) || (ctx.win === s.tile + 2 && s.tile % 9 !== 0)))) add('allChows', 2);
  // 全求人: every set claimed, won on a discard that completes the pair.
  if (melds.length === SETS && melds.every(isExposed) && !ctx.selfDraw) add('allClaimed', 2);
  else if (ctx.single) add('single', 1);

  const own = flowers.filter(f => flowerNum(f) === ctx.seatWind + 1).length;
  if (own) add('ownFlower', own);
  if ([34, 35, 36, 37].every(f => flowers.includes(f))) add('flowerSet', 2);
  if ([38, 39, 40, 41].every(f => flowers.includes(f))) add('seasonSet', 2);
  if (ctx.lastTile) add(ctx.selfDraw ? 'lastTile' : 'lastDiscard', 1);
  if (ctx.selfDraw && ctx.kongDraw) add('kongBloom', 1);
  if (ctx.robKong) add('robKong', 1);
  const tai = items.reduce((a, it) => a + it[1], 0);
  if (!items.length) add('chicken', 0);
  return { tai, items };
}
// The dealer's extra tai, when the dealer wins or pays: 莊家 1, plus 2 for each hand dealt again (連莊, 拉莊).
const dealerTai = repeat => 1 + 2 * repeat;
const pay = tai => BASE + PER_TAI * tai;

// ---------- the computer players ----------
const seatWind = (G, s) => (s - G.dealer + 4) % 4;
function playerView(G, s) {
  const unseen = new Array(34).fill(4);
  const see = k => { if (k < 34) unseen[k]--; };
  G.hands[s].forEach(see);
  for (let p = 0; p < 4; p++) { G.ponds[p].forEach(see); G.melds[p].forEach(m => meldTiles(m).forEach(see)); }
  return { melds: G.melds[s], flowers: G.flowers[s], seatWind: seatWind(G, s), roundWind: G.round, unseen };
}
// The hands a computer player can aim for, as "tiles still needed", a little less for the bigger ones.
const PLANS = [{ k: 'std' }, { k: 'pungs' }];
for (let s = 0; s < 3; s++) PLANS.push({ k: 'half', s }, { k: 'pure', s });
function planNeed(plan, c, P) {
  const n = SETS - P.melds.length;
  switch (plan.k) {
    case 'std': return needStd(c, n);
    case 'pungs': return P.melds.some(m => m.type === 'chow') ? Infinity : needPung(c, n) - 0.25;
    default: { // half: one suit plus honours; pure: one suit only
      const pure = plan.k === 'pure', ok = k => suitOf(k) === plan.s || (!pure && isHonor(k));
      if (!P.melds.every(m => ok(m.tile))) return Infinity;
      const f = c.map((x, k) => (ok(k) ? x : 0));
      if (f.reduce((a, b) => a + b, 0) < (pure ? 10 : 8) - 3 * P.melds.length) return Infinity;
      return needStd(f, n) - (pure ? 0.5 : 0.25);
    }
  }
}
function bestPlan(c, P) {
  let best = { value: Infinity, plan: PLANS[0] };
  for (const plan of PLANS) { const v = planNeed(plan, c, P); if (v < best.value) best = { value: v, plan }; }
  return best;
}
function acceptance(c, P, plan) {
  const base = planNeed(plan, c, P);
  let n = 0;
  for (let w = 0; w < 34; w++) {
    if (!P.unseen[w]) continue;
    c[w]++;
    if (planNeed(plan, c, P) < base) n += P.unseen[w];
    c[w]--;
  }
  return n;
}
// For a ready hand: how many unseen tiles would win, weighted a little by how much they'd score.
function goodWaits(tiles, P) {
  let n = 0;
  const hand = { tiles: null, melds: P.melds, flowers: P.flowers };
  for (let w = 0; w < 34; w++) {
    if (!P.unseen[w]) continue;
    hand.tiles = tiles.concat(w);
    const sc = scoreHand(hand, { win: w, seatWind: P.seatWind, roundWind: P.roundWind, selfDraw: false });
    if (sc) n += P.unseen[w] * (1 + Math.min(sc.tai, 8) / 8);
  }
  return n;
}
function danger(G, s, k, P) {
  let d = 0;
  for (let q = 0; q < 4; q++) {
    if (q === s) continue;
    const ms = G.melds[q].filter(isExposed);
    let threat = ms.length >= 3 ? 1 : ms.length === 2 ? 0.4 : 0;
    if (tilesLeft(G) < 20) threat += 0.3;
    if (!threat || G.ponds[q].includes(k)) continue;
    const seen = 4 - P.unseen[k];
    let risk = isHonor(k) ? (seen >= 3 ? 0.05 : seen === 2 ? 0.3 : 0.7) : isTerminal(k) ? 0.6 : (k % 9 === 1 || k % 9 === 7) ? 0.8 : 1;
    const suits = new Set(ms.filter(m => isSuit(m.tile)).map(m => suitOf(m.tile)));
    if (ms.length >= 2 && suits.size === 1) risk *= suits.has(suitOf(k)) || isHonor(k) ? 1.8 : 0.3;
    d += threat * risk;
  }
  return d;
}
function chooseDiscard(G, s, level, rand = Math.random) {
  const hand = G.hands[s], P = playerView(G, s), c = countsOf(hand);
  const evals = [...new Set(hand)].map(k => {
    c[k]--; const b = bestPlan(c, P); c[k]++;
    return { k, value: b.value, plan: b.plan, score: 0 };
  });
  if (level === 'easy') {
    for (const e of evals) e.score = e.value * 100 + rand() * 90;
  } else {
    const min = Math.min(...evals.map(e => e.value));
    const defend = min >= 3 ? 60 : min >= 2 ? 35 : 10;
    for (const e of evals) {
      e.score = e.value * 100;
      if (e.value <= min + 1) {
        c[e.k]--;
        e.score -= acceptance(c, P, e.plan);
        if (needStd(c, SETS - P.melds.length) === 1) {
          const tiles = hand.slice(); removeN(tiles, e.k, 1);
          const w = goodWaits(tiles, P);
          e.score = w > 0 ? 100 - w * 6 : Math.max(e.score, 200);
        }
        c[e.k]++;
      }
      e.score += danger(G, s, e.k, P) * defend;
    }
  }
  evals.sort((a, b) => a.score - b.score || b.k - a.k);
  return evals[0].k;
}
function bestAfterDiscard(c, P) {
  let best = Infinity;
  for (let k = 0; k < 34; k++) {
    if (!c[k]) continue;
    c[k]--; best = Math.min(best, bestPlan(c, P).value); c[k]++;
  }
  return best;
}
function cpuClaim(G, s, opts, level, rand = Math.random) {
  if (opts.win) return { type: 'win' };
  const tile = G.last ? G.last.tile : null;
  const P = playerView(G, s), c = countsOf(G.hands[s]);
  // Claiming gives up the concealed hand's tai, so it must bring the hand clearly closer.
  const closedBonus = P.melds.some(isExposed) ? 0.01 : 0.35;
  let bestV = bestPlan(c, P).value - (level === 'easy' ? -0.3 : closedBonus), pick = null;
  const tryMeld = (choice, meld, used) => {
    for (const k of used) c[k]--;
    const P2 = { ...P, melds: P.melds.concat(meld) };
    const v = meld.type === 'kong' ? bestPlan(c, P2).value - 0.2 : bestAfterDiscard(c, P2);
    for (const k of used) c[k]++;
    if (v < bestV) { bestV = v; pick = choice; }
  };
  if (opts.kong) tryMeld({ type: 'kong' }, { type: 'kong', tile }, [tile, tile, tile]);
  if (opts.pung) tryMeld({ type: 'pung' }, { type: 'pung', tile }, [tile, tile]);
  for (const st of opts.chows) tryMeld({ type: 'chow', start: st }, { type: 'chow', tile: st }, [st, st + 1, st + 2].filter(k => k !== tile));
  if (level === 'easy' && pick && rand() < 0.3) return null;
  return pick;
}
function cpuAct(G, s, opts, level, rand = Math.random) {
  if (opts.win) return { type: 'win' };
  if (opts.kongs.length) {
    const P = playerView(G, s), c = countsOf(G.hands[s]);
    const without = bestAfterDiscard(c, P);
    for (const kg of opts.kongs) {
      let v;
      if (kg.kind === 'concealed') {
        c[kg.tile] -= 4;
        v = bestPlan(c, { ...P, melds: P.melds.concat({ type: 'kong', tile: kg.tile, concealed: true }) }).value;
        c[kg.tile] += 4;
      } else {
        c[kg.tile]--;
        v = bestPlan(c, { ...P, melds: P.melds.map(m => (m.type === 'pung' && m.tile === kg.tile ? { ...m, type: 'kong' } : m)) }).value;
        c[kg.tile]++;
      }
      if (v <= without) return { type: 'kong', kind: kg.kind, tile: kg.tile };
    }
  }
  return { type: 'discard', tile: chooseDiscard(G, s, level, rand) };
}

// ---------- the flow of a game ----------
// G holds the whole game as plain JSON. Phases: deal -> draw -> act -> (claim -> draw | act) ... -> end -> deal ... -> done.
function newGame(opts, rand = Math.random) {
  return { rounds: opts.rounds || 1, level: opts.level || 'normal', round: 0, dealer: Math.floor(rand() * 4), dealerMoves: 0,
    handNo: 1, repeat: 0, scores: [0, 0, 0, 0], phase: 'deal' };
}
function deal(G, rand) {
  Object.assign(G, { wall: newWall(rand), hands: [[], [], [], []], melds: [[], [], [], []], flowers: [[], [], [], []],
    ponds: [[], [], [], []], turn: G.dealer, drawn: null, replacement: null, kongDraw: false, afterClaim: false,
    last: null, rob: null, discards: 0, claims: 0, draws: [0, 0, 0, 0], result: null });
  for (let i = 0; i < HAND; i++) for (let s = 0; s < 4; s++) G.hands[(G.dealer + s) % 4].push(G.wall.shift());
  for (let again = true; again;) {
    again = false;
    for (let i = 0; i < 4; i++) {
      const s = (G.dealer + i) % 4, h = G.hands[s];
      for (let j = 0; j < h.length; j++) {
        while (isFlower(h[j])) { G.flowers[s].push(h[j]); h[j] = G.wall.pop(); again = true; }
      }
    }
  }
  G.phase = 'draw';
}
// Whether a hand was waiting on one kind only, before the winning tile.
function singleWait(G, s, tiles, win) {
  const c = countsOf(tiles); c[win]--;
  return waitsOf(c, SETS - G.melds[s].length).length === 1;
}
function winScore(G, s, tiles, ctx) {
  return scoreHand({ tiles, melds: G.melds[s], flowers: G.flowers[s] },
    { seatWind: seatWind(G, s), roundWind: G.round, single: singleWait(G, s, tiles, ctx.win), ...ctx });
}
function actOptions(G, s) {
  const o = { win: null, kongs: [] };
  if (G.afterClaim) return o;
  const hand = G.hands[s], first = G.discards === 0 && G.claims === 0;
  o.win = winScore(G, s, hand, { selfDraw: true, win: G.drawn, lastTile: tilesLeft(G) === 0, kongDraw: G.kongDraw,
    heavenly: s === G.dealer && first && !G.melds[s].length,
    earthly: s !== G.dealer && G.draws[s] === 1 && G.claims === 0 && !G.melds[s].length });
  if (tilesLeft(G)) {
    const c = countsOf(hand);
    for (let k = 0; k < 34; k++) if (c[k] === 4) o.kongs.push({ kind: 'concealed', tile: k });
    for (const m of G.melds[s]) if (m.type === 'pung' && c[m.tile]) o.kongs.push({ kind: 'added', tile: m.tile });
  }
  return o;
}
function claimOptions(G, s, d, tile) {
  const hand = G.hands[s], c = countsOf(hand);
  const o = { win: null, pung: false, kong: false, chows: [] };
  o.win = winScore(G, s, hand.concat(tile), { selfDraw: false, win: tile, lastTile: tilesLeft(G) === 0,
    human: d === G.dealer && G.discards === 1 && G.claims === 0 });
  if (!tilesLeft(G)) return o; // the last discard can only be won
  o.pung = c[tile] >= 2;
  o.kong = c[tile] >= 3;
  if (s === (d + 1) % 4) o.chows = chowStarts(hand, tile);
  return o;
}
const hasOption = o => !!(o && (o.win || o.pung || o.kong || (o.chows && o.chows.length)));

async function playPhase(G, io) {
  const ev = (name, data) => (io.event ? io.event(name, data) : undefined);
  switch (G.phase) {
    case 'deal': deal(G, io.rand || Math.random); await ev('deal'); return;
    case 'draw': {
      const s = G.turn, kong = G.replacement === 'kong';
      let back = kong, k;
      G.replacement = null;
      for (;;) {
        if (!tilesLeft(G)) { G.result = { draw: true }; G.phase = 'end'; await ev('exhausted'); return; }
        k = back ? G.wall.pop() : G.wall.shift();
        if (!isFlower(k)) break;
        G.flowers[s].push(k); back = true;
        await ev('flower', { seat: s, tile: k });
      }
      G.hands[s].push(k);
      G.draws[s]++;
      Object.assign(G, { drawn: k, kongDraw: kong, afterClaim: false, phase: 'act' });
      await ev('draw', { seat: s, tile: k });
      return;
    }
    case 'act': {
      const s = G.turn, opts = actOptions(G, s);
      const ch = await io.act(s, opts);
      if (ch.type === 'win' && opts.win) {
        G.result = { winner: s, from: null, selfDraw: true, score: opts.win, win: G.drawn, tiles: G.hands[s].slice() };
        G.phase = 'end'; await ev('win', { seat: s, selfDraw: true }); return;
      }
      if (ch.type === 'kong' && opts.kongs.some(x => x.kind === ch.kind && x.tile === ch.tile)) {
        G.drawn = null;
        if (ch.kind === 'concealed') {
          removeN(G.hands[s], ch.tile, 4);
          G.melds[s].push({ type: 'kong', tile: ch.tile, concealed: true });
          G.replacement = 'kong'; G.phase = 'draw';
        } else {
          G.rob = { seat: s, tile: ch.tile }; G.phase = 'rob';
        }
        await ev('kong', { seat: s, tile: ch.tile, concealed: ch.kind === 'concealed' });
        return;
      }
      const t = ch.type === 'discard' && G.hands[s].includes(ch.tile) ? ch.tile : G.hands[s][G.hands[s].length - 1];
      removeN(G.hands[s], t, 1);
      G.ponds[s].push(t);
      Object.assign(G, { last: { seat: s, tile: t }, drawn: null, afterClaim: false, phase: 'claim' });
      G.discards++;
      await ev('discard', { seat: s, tile: t });
      return;
    }
    case 'claim': {
      const { seat: d, tile } = G.last, opts = [null, null, null, null];
      for (let i = 1; i < 4; i++) { const s = (d + i) % 4, o = claimOptions(G, s, d, tile); if (hasOption(o)) opts[s] = o; }
      const ch = opts.some(Boolean) ? await io.claims(opts, d, tile, false) : [null, null, null, null];
      const valid = (s, c) => c && opts[s] && (c.type === 'win' ? opts[s].win : c.type === 'chow' ? opts[s].chows.includes(c.start) : opts[s][c.type]);
      let pick = null;
      for (const types of [['win'], ['pung', 'kong'], ['chow']]) {
        for (let i = 1; i < 4 && !pick; i++) { const s = (d + i) % 4; if (valid(s, ch[s]) && types.includes(ch[s].type)) pick = [s, ch[s]]; }
        if (pick) break;
      }
      if (!pick) { G.turn = (d + 1) % 4; G.last = null; G.phase = 'draw'; return; }
      const [s, c] = pick, hand = G.hands[s];
      G.ponds[d].pop();
      if (c.type === 'win') {
        G.result = { winner: s, from: d, selfDraw: false, score: opts[s].win, win: tile, tiles: hand.concat(tile) };
        G.phase = 'end'; await ev('win', { seat: s, from: d }); return;
      }
      G.claims++; G.turn = s; G.last = null; G.drawn = null;
      if (c.type === 'chow') {
        for (let k = c.start; k < c.start + 3; k++) if (k !== tile) removeN(hand, k, 1);
        G.melds[s].push({ type: 'chow', tile: c.start, from: d, claimed: tile });
      } else {
        removeN(hand, tile, c.type === 'kong' ? 3 : 2);
        G.melds[s].push({ type: c.type, tile, from: d });
      }
      if (c.type === 'kong') G.replacement = 'kong', G.phase = 'draw';
      else G.afterClaim = true, G.phase = 'act';
      await ev('claim', { seat: s, type: c.type, tile, from: d });
      return;
    }
    case 'rob': {
      const { seat: s, tile } = G.rob, opts = [null, null, null, null];
      for (let i = 1; i < 4; i++) {
        const p = (s + i) % 4, w = winScore(G, p, G.hands[p].concat(tile), { selfDraw: false, win: tile, robKong: true });
        if (w) opts[p] = { win: w, pung: false, kong: false, chows: [] };
      }
      const ch = opts.some(Boolean) ? await io.claims(opts, s, tile, true) : [null, null, null, null];
      for (let i = 1; i < 4; i++) {
        const p = (s + i) % 4;
        if (opts[p] && ch[p] && ch[p].type === 'win') {
          removeN(G.hands[s], tile, 1);
          G.result = { winner: p, from: s, selfDraw: false, robKong: true, score: opts[p].win, win: tile, tiles: G.hands[p].concat(tile) };
          G.rob = null; G.phase = 'end'; await ev('win', { seat: p, from: s }); return;
        }
      }
      G.melds[s].find(m => m.type === 'pung' && m.tile === tile).type = 'kong';
      removeN(G.hands[s], tile, 1);
      Object.assign(G, { rob: null, replacement: 'kong', phase: 'draw' });
      return;
    }
    case 'end': {
      if (!G.result.paid) settle(G);
      if (io.handOver) await io.handOver(G);
      nextHand(G);
      return;
    }
  }
}
// Each loser pays 底 + 台 × 100; the dealer's tai count between the dealer and each other player.
function settle(G) {
  const r = G.result, p = [0, 0, 0, 0];
  r.dealerTai = dealerTai(G.repeat);
  r.lines = [];
  if (!r.draw) {
    const payers = r.selfDraw ? [0, 1, 2, 3].filter(q => q !== r.winner) : [r.from];
    for (const q of payers) {
      const extra = r.winner === G.dealer || q === G.dealer ? r.dealerTai : 0, v = pay(r.score.tai + extra);
      p[q] -= v; p[r.winner] += v;
      r.lines.push({ seat: q, tai: r.score.tai + extra, amount: v });
    }
  }
  r.pay = p; r.paid = true;
  for (let q = 0; q < 4; q++) G.scores[q] += p[q];
  r.dealer = G.dealer; r.repeat = G.repeat;
}
// The dealer deals again after winning or a drawn hand; otherwise the deal passes on, and after all four
// have dealt the round wind moves on.
function nextHand(G) {
  const r = G.result;
  if (r.draw || r.winner === G.dealer) G.repeat++;
  else {
    G.dealer = (G.dealer + 1) % 4; G.repeat = 0;
    if (++G.dealerMoves === 4) { G.dealerMoves = 0; G.round++; }
  }
  G.handNo++;
  G.phase = G.round >= G.rounds ? 'done' : 'deal';
}
function cpuIO(G, rand = Math.random, levels) {
  const lv = s => (levels ? levels[s] : G.level);
  return {
    rand,
    act: (s, opts) => cpuAct(G, s, opts, lv(s), rand),
    claims: opts => opts.map((o, s) => (o ? cpuClaim(G, s, o, lv(s), rand) : null)),
  };
}

const api = { ...T, HAND, SETS, KEEP, BASE, PER_TAI, tilesLeft, scoreHand, dealerTai, pay, seatWind, playerView, bestPlan,
  chooseDiscard, cpuClaim, cpuAct, newGame, deal, actOptions, claimOptions, hasOption, playPhase, settle, nextHand, cpuIO };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else root.Taiwan = api;
})(typeof window !== 'undefined' ? window : globalThis,
  typeof MahjongTiles !== 'undefined' ? MahjongTiles : require('../common/tiles.js'));
