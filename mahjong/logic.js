'use strict';
// Mahjong, Hong Kong rules, with no DOM: tiles, winning hands, faan, payouts, the flow of a hand and the
// computer players. MahjongLogic in the page; module.exports in Node (tests).
//
// Tiles are numbers ("kinds"): 0-8 characters 1-9, 9-17 dots 1-9, 18-26 bamboo 1-9, 27-30 East South
// West North, 31 red, 32 green, 33 white dragon; 34-37 flowers (plum, orchid, chrysanthemum, bamboo,
// numbered 1-4) and 38-41 seasons (spring, summer, autumn, winter, 1-4). 144 tiles in all.
// Seats 0-3 play in that order (0 is the person; 1 sits on their right). Winds: 0 East .. 3 North.
(function (root) {

const MIN_FAAN = 3, MAX_FAAN = 10;
// Half-spicy (半辣) payout for 0..10 faan: doubles up to 4 faan, then rises by half steps.
const PAY = [1, 2, 4, 8, 16, 24, 32, 48, 64, 96, 128];

const isSuit = k => k < 27;
const suitOf = k => (k < 27 ? Math.floor(k / 9) : 3);
const isHonor = k => k >= 27 && k < 34;
const isWind = k => k >= 27 && k <= 30;
const isDragon = k => k >= 31 && k <= 33;
const isFlower = k => k >= 34;
const isTerminal = k => k < 27 && (k % 9 === 0 || k % 9 === 8);
const isOrphan = k => isTerminal(k) || isHonor(k);
const ORPHANS = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];
const flowerNum = f => ((f - 34) % 4) + 1;

function shuffle(a, rand) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function newWall(rand) {
  const w = [];
  for (let k = 0; k < 34; k++) w.push(k, k, k, k);
  for (let f = 34; f < 42; f++) w.push(f);
  return shuffle(w, rand);
}
function countsOf(tiles) {
  const c = new Array(34).fill(0);
  for (const k of tiles) if (k < 34) c[k]++;
  return c;
}
function meldTiles(m) {
  if (m.type === 'chow') return [m.tile, m.tile + 1, m.tile + 2];
  return new Array(m.type === 'kong' ? 4 : 3).fill(m.tile);
}
const isExposed = m => !(m.type === 'kong' && m.concealed);
function removeN(hand, k, n) {
  for (let i = 0; i < n; i++) { const j = hand.indexOf(k); if (j < 0) throw new Error('tile not in hand: ' + k); hand.splice(j, 1); }
}

// ---------- winning hands ----------
// Every way to split counts c into a pair plus exactly n sets: [{ pair, sets: [{ type: 'pung'|'chow', tile }] }].
function decompose(c, n) {
  const out = [], sets = [];
  function rec(i) {
    while (i < 34 && !c[i]) i++;
    if (i === 34) { if (sets.length === n) out.push(sets.slice()); return; }
    if (sets.length >= n) return;
    if (c[i] >= 3) { c[i] -= 3; sets.push({ type: 'pung', tile: i }); rec(i); sets.pop(); c[i] += 3; }
    if (isSuit(i) && i % 9 <= 6 && c[i + 1] && c[i + 2]) {
      c[i]--; c[i + 1]--; c[i + 2]--; sets.push({ type: 'chow', tile: i });
      rec(i);
      sets.pop(); c[i]++; c[i + 1]++; c[i + 2]++;
    }
  }
  const res = [];
  for (let p = 0; p < 34; p++) {
    if (c[p] < 2) continue;
    c[p] -= 2; out.length = 0; rec(0); c[p] += 2;
    for (const s of out) res.push({ pair: p, sets: s });
  }
  return res;
}
function isThirteenOrphans(c) {
  let sum = 0;
  for (let k = 0; k < 34; k++) sum += c[k];
  return sum === 14 && ORPHANS.every(k => c[k] >= 1) && ORPHANS.reduce((a, k) => a + c[k], 0) === 14;
}
function isNineGates(c) {
  for (let s = 0; s < 3; s++) {
    const b = s * 9;
    let n = 0;
    for (let i = 0; i < 9; i++) n += c[b + i];
    if (n !== 14) continue;
    if (c[b] >= 3 && c[b + 8] >= 3 && [1, 2, 3, 4, 5, 6, 7].every(i => c[b + i] >= 1)) return true;
  }
  return false;
}

// Score a winning hand. hand: { tiles: the concealed tiles including the winning one, melds, flowers }.
// ctx: { win (kind), selfDraw, seatWind, roundWind, lastTile, kongDraw, robKong, heavenly, earthly }.
// Returns the best reading, { faan (capped at 10), items: [[key, faan]], limit }, or null if it isn't a win.
function scoreHand(hand, ctx) {
  const melds = hand.melds || [], flowers = hand.flowers || [];
  const n = 4 - melds.length;
  if (hand.tiles.length !== 3 * n + 2) return null;
  const c = countsOf(hand.tiles);
  const all = hand.tiles.concat(...melds.map(meldTiles));
  const readings = decompose(c, n).map(d => readHand(d, melds, all, flowers, ctx));
  if (!melds.length && isThirteenOrphans(c)) readings.push(limitHand(['thirteenOrphans'], ctx));
  if (!readings.length) return null;
  return readings.reduce((a, b) => (b.faan > a.faan ? b : a));
}
function limitHand(keys, ctx) {
  if (ctx.heavenly) keys.push('heavenly');
  if (ctx.earthly) keys.push('earthly');
  return { faan: MAX_FAAN, limit: true, items: keys.map(k => [k, null]) };
}
function readHand(d, melds, all, flowers, ctx) {
  const sets = melds.map(m => ({ type: m.type === 'chow' ? 'chow' : 'pung', tile: m.tile, kong: m.type === 'kong', concealed: !isExposed(m) }))
    .concat(d.sets.map(s => ({ type: s.type, tile: s.tile, kong: false, concealed: true, inHand: true })));
  // A pung completed by someone's discard is not concealed, unless the winning tile can sit elsewhere.
  if (!ctx.selfDraw && ctx.win != null) {
    const elsewhere = d.pair === ctx.win || d.sets.some(s => s.type === 'chow' && ctx.win >= s.tile && ctx.win <= s.tile + 2);
    const s = !elsewhere && sets.find(x => x.inHand && x.type === 'pung' && x.tile === ctx.win);
    if (s) s.concealed = false;
  }
  const pungs = sets.filter(s => s.type === 'pung'), chows = sets.filter(s => s.type === 'chow');

  const limits = [];
  if (pungs.length === 4 && pungs.every(s => s.concealed)) limits.push('fourConcealed');
  if (sets.filter(s => s.kong).length === 4) limits.push('fourKongs');
  if (all.every(isHonor)) limits.push('allHonors');
  if (all.every(isTerminal)) limits.push('allTerminals');
  if (pungs.filter(s => isWind(s.tile)).length === 4) limits.push('greatWinds');
  if (!melds.length && isNineGates(countsOf(all))) limits.push('nineGates');
  if (limits.length || ctx.heavenly || ctx.earthly) return limitHand(limits, ctx);

  const items = [];
  const add = (k, f) => items.push([k, f]);
  const suits = new Set(all.filter(isSuit).map(suitOf)), honors = all.some(isHonor);
  if (chows.length === 4) add('allChows', 1);
  if (pungs.length === 4) add('allPungs', 3);
  if (suits.size === 1 && !honors) add('pureFlush', 7);
  else if (suits.size === 1) add('halfFlush', 3);
  if (all.every(isOrphan)) add('mixedTerminals', 1);
  const dragons = pungs.filter(s => isDragon(s.tile));
  if (dragons.length === 3) add('greatDragons', 8);
  else if (dragons.length === 2 && isDragon(d.pair)) add('smallDragons', 5);
  else for (const s of dragons) add(['red', 'green', 'white'][s.tile - 31], 1);
  const winds = pungs.filter(s => isWind(s.tile));
  if (winds.length === 3 && isWind(d.pair)) add('smallWinds', 6);
  else {
    if (winds.some(s => s.tile === 27 + ctx.seatWind)) add('seatWind', 1);
    if (winds.some(s => s.tile === 27 + ctx.roundWind)) add('roundWind', 1);
  }
  if (!melds.some(isExposed)) add('concealed', 1);
  if (ctx.selfDraw) add('selfDrawn', 1);
  if (!flowers.length) add('noFlowers', 1);
  else {
    const own = flowers.filter(f => flowerNum(f) === ctx.seatWind + 1).length;
    if (own) add('ownFlower', own);
    if ([34, 35, 36, 37].every(f => flowers.includes(f))) add('flowerSet', 2);
    if ([38, 39, 40, 41].every(f => flowers.includes(f))) add('seasonSet', 2);
  }
  if (ctx.selfDraw && ctx.lastTile) add('lastTile', 1);
  if (ctx.selfDraw && ctx.kongDraw) add('kongBloom', 2);
  if (ctx.robKong) add('robKong', 1);
  const faan = items.reduce((a, it) => a + it[1], 0);
  if (!items.length) add('chicken', 0);
  return { faan: Math.min(faan, MAX_FAAN), items, limit: false };
}
// What each loser pays: the discarder pays the full amount; on a self-draw, each of the other three pays half.
function payment(faan, selfDraw) { const v = PAY[Math.min(faan, MAX_FAAN)]; return selfDraw ? v / 2 : v; }

// ---------- how far a hand is from winning (for the computer players) ----------
// Tiles still needed to make n sets and a pair from counts c (0 = complete; 1 = ready).
function needStd(c, n) {
  let total = 0;
  for (let k = 0; k < 34; k++) total += c[k];
  let best = 99, sets = 0, parts = 0, pair = 0;
  function score() {
    let singles = total - 3 * sets - 2 * parts - 2 * pair, need = parts;
    for (let i = sets + parts; i < n; i++) { if (singles > 0) { singles--; need += 2; } else need += 3; }
    if (!pair) need += singles > 0 ? 1 : 2;
    if (need < best) best = need;
  }
  function rec(i) {
    while (i < 34 && !c[i]) i++;
    if (i >= 34) { score(); return; }
    const room = sets + parts < n, suit = isSuit(i), r = i % 9;
    if (room && c[i] >= 3) { c[i] -= 3; sets++; rec(i); sets--; c[i] += 3; }
    if (room && suit && r <= 6 && c[i + 1] && c[i + 2]) {
      c[i]--; c[i + 1]--; c[i + 2]--; sets++; rec(i); sets--; c[i]++; c[i + 1]++; c[i + 2]++;
    }
    if (c[i] >= 2) {
      if (!pair) { c[i] -= 2; pair = 1; rec(i); pair = 0; c[i] += 2; }
      if (room) { c[i] -= 2; parts++; rec(i); parts--; c[i] += 2; }
    }
    if (room && suit && r <= 7 && c[i + 1]) { c[i]--; c[i + 1]--; parts++; rec(i); parts--; c[i]++; c[i + 1]++; }
    if (room && suit && r <= 6 && c[i + 2]) { c[i]--; c[i + 2]--; parts++; rec(i); parts--; c[i]++; c[i + 2]++; }
    const keep = c[i]; c[i] = 0; rec(i + 1); c[i] = keep;
  }
  rec(0);
  return best;
}
// The same, using pungs only.
function needPung(c, n) {
  let total = 0, trips = 0, pairs = 0;
  for (let k = 0; k < 34; k++) { total += c[k]; if (c[k] >= 3) trips++; else if (c[k] === 2) pairs++; }
  const sets = Math.min(trips, n);
  const head = pairs > 0 ? 1 : 0;
  const parts = Math.min(pairs - head, n - sets);
  let singles = total - 3 * sets - 2 * parts - 2 * head, need = parts;
  for (let i = sets + parts; i < n; i++) { if (singles > 0) { singles--; need += 2; } else need += 3; }
  if (!head) need += singles > 0 ? 1 : 2;
  return need;
}
function needOrphans(c) {
  let kinds = 0, pair = 0;
  for (const k of ORPHANS) { if (c[k]) kinds++; if (c[k] >= 2) pair = 1; }
  return 14 - kinds - pair;
}

// ---------- the computer players ----------
const seatWind = (G, s) => (s - G.dealer + 4) % 4;
// What seat s knows: its melds, flowers, winds, and how many of each kind it hasn't seen.
function playerView(G, s) {
  const unseen = new Array(34).fill(4);
  const see = k => { if (k < 34) unseen[k]--; };
  G.hands[s].forEach(see);
  for (let p = 0; p < 4; p++) { G.ponds[p].forEach(see); G.melds[p].forEach(m => meldTiles(m).forEach(see)); }
  return { melds: G.melds[s], flowers: G.flowers[s], seatWind: seatWind(G, s), roundWind: G.round, unseen };
}
const tileValue = (k, P) => (isDragon(k) ? 1 : isWind(k) ? (k === 27 + P.seatWind) + (k === 27 + P.roundWind) : 0);
// A rough count of the faan an ordinary hand would score as it stands.
function estFaan(c, P) {
  let f = 0, pairs = 0;
  if (!P.flowers.length) f += 1;
  else {
    f += P.flowers.filter(x => flowerNum(x) === P.seatWind + 1).length;
    if ([34, 35, 36, 37].every(x => P.flowers.includes(x))) f += 2;
    if ([38, 39, 40, 41].every(x => P.flowers.includes(x))) f += 2;
  }
  for (const m of P.melds) if (m.type !== 'chow') f += tileValue(m.tile, P);
  for (let k = 27; k < 34; k++) {
    const v = tileValue(k, P);
    if (v && c[k] >= 3) f += v; else if (v && c[k] === 2) pairs += v;
  }
  if (!P.melds.some(isExposed)) f += 1;
  return f + Math.min(pairs, 2) * 0.5;
}
// The hands a computer player can aim for. Each gives "tiles still needed", plus a penalty for an
// ordinary hand that wouldn't reach 3 faan, minus a little for the big ones.
const PLANS = [{ k: 'std' }, { k: 'pungs' }, { k: 'orphans' }];
for (let s = 0; s < 3; s++) PLANS.push({ k: 'half', s }, { k: 'pure', s });
function planNeed(plan, c, P) {
  const n = 4 - P.melds.length;
  switch (plan.k) {
    case 'std': return needStd(c, n) + Math.max(0, 3 - estFaan(c, P));
    case 'pungs': return P.melds.some(m => m.type === 'chow') ? Infinity : needPung(c, n);
    case 'orphans': {
      if (P.melds.length || ORPHANS.some(k => !c[k] && !P.unseen[k])) return Infinity;
      const need = needOrphans(c);
      return need <= 4 ? need - 1 : Infinity;
    }
    default: { // half: one suit plus honours; pure: one suit only
      const pure = plan.k === 'pure', ok = k => suitOf(k) === plan.s || (!pure && isHonor(k));
      if (!P.melds.every(m => ok(m.tile))) return Infinity;
      const f = c.map((x, k) => (ok(k) ? x : 0));
      if (f.reduce((a, b) => a + b, 0) < (pure ? 8 : 6) - 3 * P.melds.length) return Infinity;
      return needStd(f, n) - (pure ? 0.5 : 0);
    }
  }
}
function bestPlan(c, P) {
  let best = { value: Infinity, plan: PLANS[0] };
  for (const plan of PLANS) { const v = planNeed(plan, c, P); if (v < best.value) best = { value: v, plan }; }
  return best;
}
// How many unseen tiles would bring this plan closer.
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
// For a ready 13-tile hand: how many unseen tiles would win with 3+ faan (self-draw-only waits count a third).
function goodWaits(tiles, P) {
  let n = 0;
  const hand = { tiles: null, melds: P.melds, flowers: P.flowers };
  for (let w = 0; w < 34; w++) {
    if (!P.unseen[w]) continue;
    hand.tiles = tiles.concat(w);
    const base = { win: w, seatWind: P.seatWind, roundWind: P.roundWind };
    const d = scoreHand(hand, { ...base, selfDraw: false });
    if (!d) continue;
    if (d.faan >= MIN_FAAN) n += P.unseen[w];
    else if (scoreHand(hand, { ...base, selfDraw: true }).faan >= MIN_FAAN) n += P.unseen[w] / 3;
  }
  return n;
}
// How dangerous discarding k is, against opponents who look close to winning.
function danger(G, s, k, P) {
  let d = 0;
  for (let q = 0; q < 4; q++) {
    if (q === s) continue;
    const ms = G.melds[q].filter(isExposed);
    let threat = ms.length >= 3 ? 1 : ms.length === 2 ? 0.4 : 0;
    if (G.wall.length < 16) threat += 0.3;
    if (!threat || G.ponds[q].includes(k)) continue;
    const seen = 4 - P.unseen[k];
    let risk = isHonor(k) ? (seen >= 3 ? 0.05 : seen === 2 ? 0.3 : 0.7) : isTerminal(k) ? 0.6 : (k % 9 === 1 || k % 9 === 7) ? 0.8 : 1;
    const suits = new Set(ms.filter(m => isSuit(m.tile)).map(m => suitOf(m.tile)));
    if (ms.length >= 2 && suits.size === 1) risk *= suits.has(suitOf(k)) || isHonor(k) ? 1.8 : 0.3;
    d += threat * risk;
  }
  return d;
}
// The tile seat s should discard from its 14.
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
        if (needStd(c, 4 - P.melds.length) === 1) {
          const tiles = hand.slice(); removeN(tiles, e.k, 1);
          const w = goodWaits(tiles, P);
          e.score = w > 0 ? 100 - w * 8 : Math.max(e.score, 200);
        }
        c[e.k]++;
      }
      e.score += danger(G, s, e.k, P) * defend;
    }
  }
  evals.sort((a, b) => a.score - b.score || b.k - a.k);
  return evals[0].k;
}
// Best value seat s could reach by discarding one tile from counts c, with melds as in P.
function bestAfterDiscard(c, P) {
  let best = Infinity;
  for (let k = 0; k < 34; k++) {
    if (!c[k]) continue;
    c[k]--; best = Math.min(best, bestPlan(c, P).value); c[k]++;
  }
  return best;
}
// What a computer player does with a discard it could claim: { type, start? } or null to pass.
function cpuClaim(G, s, opts, level, rand = Math.random) {
  if (opts.win) return { type: 'win' };
  const tile = G.last ? G.last.tile : null;
  const P = playerView(G, s), c = countsOf(G.hands[s]);
  let bestV = bestPlan(c, P).value - (level === 'easy' ? -0.3 : 0.01), pick = null;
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
// What a computer player does with its 14 tiles: win, kong or discard.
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
// G holds the whole game as plain JSON (so the page can save it at the start of each phase).
// Phases: deal -> draw -> act -> (claim -> draw | act) ... -> end -> deal ... -> done.
function newGame(opts, rand = Math.random) {
  return { rounds: opts.rounds || 1, level: opts.level || 'normal', round: 0, dealer: Math.floor(rand() * 4), dealerMoves: 0,
    handNo: 1, repeat: 0, scores: [0, 0, 0, 0], phase: 'deal' };
}
function deal(G, rand) {
  Object.assign(G, { wall: newWall(rand), hands: [[], [], [], []], melds: [[], [], [], []], flowers: [[], [], [], []],
    ponds: [[], [], [], []], turn: G.dealer, drawn: null, replacement: null, kongDraw: false, afterClaim: false,
    last: null, rob: null, discards: 0, claims: 0, result: null });
  for (let i = 0; i < 13; i++) for (let s = 0; s < 4; s++) G.hands[(G.dealer + s) % 4].push(G.wall.shift());
  // Flowers go face up and are replaced from the back of the wall, dealer first, until nobody holds one.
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
function winScore(G, s, tiles, ctx) {
  const sc = scoreHand({ tiles, melds: G.melds[s], flowers: G.flowers[s] }, { seatWind: seatWind(G, s), roundWind: G.round, ...ctx });
  return sc && sc.faan >= MIN_FAAN ? sc : null;
}
// After drawing (or claiming): { win: score|null, kongs: [{ kind: 'concealed'|'added', tile }] }.
function actOptions(G, s) {
  const o = { win: null, kongs: [] };
  if (G.afterClaim) return o;
  const hand = G.hands[s];
  o.win = winScore(G, s, hand, { selfDraw: true, win: G.drawn, lastTile: G.wall.length === 0, kongDraw: G.kongDraw,
    heavenly: s === G.dealer && G.discards === 0 && G.claims === 0 && G.melds[s].length === 0 });
  if (G.wall.length) {
    const c = countsOf(hand);
    for (let k = 0; k < 34; k++) if (c[k] === 4) o.kongs.push({ kind: 'concealed', tile: k });
    for (const m of G.melds[s]) if (m.type === 'pung' && c[m.tile]) o.kongs.push({ kind: 'added', tile: m.tile });
  }
  return o;
}
// What seat s may do with the tile seat d just discarded: { win, pung, kong, chows: [start kinds] }.
function claimOptions(G, s, d, tile) {
  const hand = G.hands[s], c = countsOf(hand);
  const o = { win: null, pung: false, kong: false, chows: [] };
  o.win = winScore(G, s, hand.concat(tile), { selfDraw: false, win: tile,
    earthly: d === G.dealer && G.discards === 1 && G.claims === 0 && G.melds.every(m => !m.length) });
  if (!G.wall.length) return o; // the last discard can only be won
  o.pung = c[tile] >= 2;
  o.kong = c[tile] >= 3;
  if (s === (d + 1) % 4 && isSuit(tile)) {
    for (let st = tile - 2; st <= tile; st++) {
      if (st < 0 || suitOf(st) !== suitOf(tile) || st % 9 > 6) continue;
      if ([st, st + 1, st + 2].every(k => k === tile || c[k] > 0)) o.chows.push(st);
    }
  }
  return o;
}
const hasOption = o => !!(o && (o.win || o.pung || o.kong || (o.chows && o.chows.length)));

// Play one phase of G. io supplies the decisions and shows what happens (all may be async):
//   io.act(seat, opts) -> { type: 'win' } | { type: 'kong', kind, tile } | { type: 'discard', tile }
//   io.claims(opts[4], fromSeat, tile, robbing) -> choices[4] ({ type: 'win'|'pung'|'kong'|'chow', start? } or null)
//   io.event(name, data), io.handOver(G); io.rand
async function playPhase(G, io) {
  const ev = (name, data) => (io.event ? io.event(name, data) : undefined);
  switch (G.phase) {
    case 'deal': deal(G, io.rand || Math.random); await ev('deal'); return;
    case 'draw': {
      const s = G.turn, kong = G.replacement === 'kong';
      let back = kong, k;
      G.replacement = null;
      for (;;) {
        if (!G.wall.length) { G.result = { draw: true }; G.phase = 'end'; await ev('exhausted'); return; }
        k = back ? G.wall.pop() : G.wall.shift();
        if (!isFlower(k)) break;
        G.flowers[s].push(k); back = true;
        await ev('flower', { seat: s, tile: k });
      }
      G.hands[s].push(k);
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
    case 'rob': { // someone is adding a tile to a pung: the others may win on it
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
function settle(G) {
  const r = G.result, pay = [0, 0, 0, 0];
  if (!r.draw) {
    const v = payment(r.score.faan, r.selfDraw);
    if (r.selfDraw) { for (let p = 0; p < 4; p++) if (p !== r.winner) { pay[p] -= v; pay[r.winner] += v; } }
    else { pay[r.from] -= v; pay[r.winner] += v; }
  }
  r.pay = pay; r.paid = true;
  for (let p = 0; p < 4; p++) G.scores[p] += pay[p];
  r.dealer = G.dealer;
}
// The dealer stays after winning or a drawn hand; otherwise the deal passes on, and after all four have
// dealt, the round wind moves on. The game ends after G.rounds rounds.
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
// An io where every seat is a computer player (tests). levels: optional level per seat.
function cpuIO(G, rand = Math.random, levels) {
  const lv = s => (levels ? levels[s] : G.level);
  return {
    rand,
    act: (s, opts) => cpuAct(G, s, opts, lv(s), rand),
    claims: opts => opts.map((o, s) => (o ? cpuClaim(G, s, o, lv(s), rand) : null)),
  };
}

const api = { MIN_FAAN, MAX_FAAN, PAY, ORPHANS, isSuit, suitOf, isHonor, isWind, isDragon, isFlower, isTerminal, flowerNum,
  shuffle, newWall, countsOf, meldTiles, isExposed, removeN, decompose, scoreHand, payment, needStd, needPung, needOrphans,
  seatWind, playerView, bestPlan, chooseDiscard, cpuClaim, cpuAct, newGame, deal, actOptions, claimOptions, hasOption,
  playPhase, settle, nextHand, cpuIO };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else root.MahjongLogic = api;
})(typeof window !== 'undefined' ? window : globalThis);
