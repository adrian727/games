'use strict';
// Japanese (riichi) mahjong, with no DOM: yaku, han and fu, points, the flow of a hand and the computer
// players. Tiles and hand shapes come from ../common/tiles.js (MahjongTiles). `Riichi` in the page;
// module.exports in Node (tests). Seats 0-3 play in that order (0 is the person; 1 sits on their right).
//
// 136 tiles (no flowers, no red fives). 14 tiles form the dead wall: kong replacements and dora
// indicators. Everyone starts with 25,000 points. A win needs at least one yaku; dora alone isn't one.
(function (root, T) {
const { ORPHANS, isSuit, suitOf, isHonor, isWind, isDragon, isTerminal, isOrphan, isSimple, newWall, countsOf, meldTiles,
  isExposed, removeN, chowStarts, decompose, isThirteenOrphans, isSevenPairs, isNineGates, waitsOf, needStd, needPung,
  needOrphans, needPairs } = T;

const START = 25000, STICK = 1000, HONBA = 300;
const GREEN_TILES = [19, 20, 21, 23, 25, 32]; // 2 3 4 6 8 bamboo and the green dragon
// The dora is the tile after its indicator: 9 → 1 in a suit, East → South → West → North → East, red → green → white → red.
const doraOf = k => (k < 27 ? Math.floor(k / 9) * 9 + ((k % 9) + 1) % 9 : k <= 30 ? 27 + ((k - 27 + 1) % 4) : 31 + ((k - 31 + 1) % 3));
const up100 = x => Math.ceil(x / 100) * 100;

// ---------- scoring ----------
// The limit names by basic points: 2000 mangan, 3000 haneman, 4000 baiman, 6000 sanbaiman, 8000 yakuman.
function basicPoints(han, fu, yakuman) {
  if (yakuman) return { basic: 8000 * yakuman, limit: 'yakuman' };
  if (han >= 13) return { basic: 8000, limit: 'kazoe' };
  if (han >= 11) return { basic: 6000, limit: 'sanbaiman' };
  if (han >= 8) return { basic: 4000, limit: 'baiman' };
  if (han >= 6) return { basic: 3000, limit: 'haneman' };
  const b = fu * Math.pow(2, han + 2);
  if (han >= 5 || b >= 2000) return { basic: 2000, limit: 'mangan' };
  return { basic: b, limit: null };
}
// What a win is worth: { ron, tsumo: [from dealer, from each other] } (before honba), for a dealer or not.
function winPoints(basic, dealer) {
  return dealer ? { ron: up100(basic * 6), tsumo: [0, up100(basic * 2)] } : { ron: up100(basic * 4), tsumo: [up100(basic * 2), up100(basic)] };
}
// Score a winning hand. hand: { tiles: concealed tiles including the winning one, melds }.
// ctx: { win, selfDraw, seatWind, roundWind, riichi, double, ippatsu, lastTile, kongDraw, robKong, heavenly,
// earthly, dora: [dora kinds], ura: [ura dora kinds] }.
// Returns the best reading, { han, fu, yakuman, items: [[key, han]], basic, limit }, or null if it isn't a win
// or has no yaku.
function scoreHand(hand, ctx) {
  const melds = hand.melds || [];
  const n = 4 - melds.length;
  if (hand.tiles.length !== 3 * n + 2) return null;
  const c = countsOf(hand.tiles);
  const all = hand.tiles.concat(...melds.map(meldTiles));
  const menzen = !melds.some(isExposed);
  const out = [];
  if (!melds.length && isThirteenOrphans(c)) out.push(finish([['kokushi', 13]], 0, all, ctx, 1));
  if (!melds.length && isSevenPairs(c)) out.push(readPairs(c, all, ctx));
  for (const d of decompose(c, n)) for (const as of waitSpots(d, ctx.win)) out.push(readStd(d, as, melds, all, menzen, ctx));
  const ok = out.filter(Boolean);
  if (!ok.length) return null;
  return ok.reduce((a, b) => (b.basic > a.basic || (b.basic === a.basic && b.han > a.han) ? b : a));
}
// Where the winning tile can sit in a reading, and so what kind of wait it was.
function waitSpots(d, win) {
  const out = [];
  if (d.pair === win) out.push({ wait: 'tanki', i: -1 });
  d.sets.forEach((s, i) => {
    if (s.type === 'pung' && s.tile === win) out.push({ wait: 'shanpon', i });
    if (s.type !== 'chow') return;
    if (win === s.tile + 1) out.push({ wait: 'kanchan', i });
    else if (win === s.tile) out.push({ wait: s.tile % 9 === 6 ? 'penchan' : 'ryanmen', i });
    else if (win === s.tile + 2) out.push({ wait: s.tile % 9 === 0 ? 'penchan' : 'ryanmen', i });
  });
  return out;
}
const isValueWind = (k, ctx) => k === 27 + ctx.seatWind || k === 27 + ctx.roundWind;
const isYakuhai = (k, ctx) => isDragon(k) || isValueWind(k, ctx);
// Yaku every kind of hand can have: riichi, ippatsu, self-drawn, last tile, and the flushes.
function situational(items, menzen, ctx) {
  if (ctx.double) items.push(['doubleRiichi', 2]); else if (ctx.riichi) items.push(['riichi', 1]);
  if (ctx.riichi && ctx.ippatsu) items.push(['ippatsu', 1]);
  if (menzen && ctx.selfDraw) items.push(['tsumo', 1]);
  if (ctx.lastTile && !ctx.kongDraw) items.push([ctx.selfDraw ? 'haitei' : 'houtei', 1]);
  if (ctx.kongDraw && ctx.selfDraw) items.push(['rinshan', 1]);
  if (ctx.robKong) items.push(['chankan', 1]);
}
function flushes(items, all, menzen) {
  const suits = new Set(all.filter(isSuit).map(suitOf)), honors = all.some(isHonor);
  if (suits.size === 1 && !honors) items.push(['chinitsu', menzen ? 6 : 5]);
  else if (suits.size === 1) items.push(['honitsu', menzen ? 3 : 2]);
}
function readPairs(c, all, ctx) {
  if (all.every(isHonor)) return finish([['tsuuiisou', 13]], 25, all, ctx, 1);
  const items = [['chiitoitsu', 2]];
  situational(items, true, ctx);
  if (all.every(isSimple)) items.push(['tanyao', 1]);
  if (all.every(isOrphan)) items.push(['honroutou', 2]);
  flushes(items, all, true);
  return finish(items, 25, all, ctx);
}
function readStd(d, as, melds, all, menzen, ctx) {
  const sets = melds.map(m => ({ type: m.type === 'chow' ? 'chow' : 'pung', tile: m.tile, kong: m.type === 'kong', concealed: !isExposed(m) }))
    .concat(d.sets.map(s => ({ type: s.type, tile: s.tile, kong: false, concealed: true })));
  // A pung finished with someone's discard counts as open.
  if (!ctx.selfDraw && as.wait === 'shanpon') sets[melds.length + as.i].concealed = false;
  const pungs = sets.filter(s => s.type === 'pung'), chows = sets.filter(s => s.type === 'chow');
  const hidden = pungs.filter(s => s.concealed).length, kongs = sets.filter(s => s.kong).length;
  const dragons = pungs.filter(s => isDragon(s.tile)).length, winds = pungs.filter(s => isWind(s.tile)).length;

  const yakuman = [];
  if (hidden === 4) yakuman.push('suuankou');
  if (dragons === 3) yakuman.push('daisangen');
  if (winds === 4) yakuman.push('daisuushii');
  else if (winds === 3 && isWind(d.pair)) yakuman.push('shousuushii');
  if (all.every(isHonor)) yakuman.push('tsuuiisou');
  if (all.every(isTerminal)) yakuman.push('chinroutou');
  if (all.every(k => GREEN_TILES.includes(k))) yakuman.push('ryuuiisou');
  if (!melds.length && isNineGates(countsOf(all))) yakuman.push('chuuren');
  if (kongs === 4) yakuman.push('suukantsu');
  if (ctx.heavenly) yakuman.push('tenhou');
  if (ctx.earthly) yakuman.push('chiihou');
  if (yakuman.length) return finish(yakuman.map(k => [k, 13]), 0, all, ctx, yakuman.length);

  const items = [];
  situational(items, menzen, ctx);
  const pinfu = menzen && chows.length === 4 && !isYakuhai(d.pair, ctx) && as.wait === 'ryanmen';
  if (pinfu) items.push(['pinfu', 1]);
  if (all.every(isSimple)) items.push(['tanyao', 1]);
  if (menzen) {
    const seen = {}; let pairs = 0;
    for (const s of chows) { seen[s.tile] = (seen[s.tile] || 0) + 1; if (seen[s.tile] === 2) { pairs++; seen[s.tile] = 0; } }
    if (pairs === 2) items.push(['ryanpeikou', 3]); else if (pairs === 1) items.push(['iipeikou', 1]);
  }
  for (const s of pungs) {
    if (isDragon(s.tile)) items.push([['chun', 'hatsu', 'haku'][s.tile - 31], 1]);
    if (s.tile === 27 + ctx.seatWind) items.push(['seatWind', 1]);
    if (s.tile === 27 + ctx.roundWind) items.push(['roundWind', 1]);
  }
  const has = (type, k) => sets.some(s => s.type === type && s.tile === k);
  for (let r = 0; r < 9; r++) {
    if (r <= 6 && [0, 9, 18].every(b => has('chow', b + r))) items.push(['sanshoku', menzen ? 2 : 1]);
    if ([0, 9, 18].every(b => has('pung', b + r))) items.push(['sanshokuDoukou', 2]);
  }
  if ([0, 9, 18].some(b => has('chow', b) && has('chow', b + 3) && has('chow', b + 6))) items.push(['ittsu', menzen ? 2 : 1]);
  const ends = s => (s.type === 'chow' ? s.tile % 9 === 0 || s.tile % 9 === 6 : isOrphan(s.tile));
  if (chows.length && sets.every(ends) && isOrphan(d.pair)) {
    if (all.some(isHonor)) items.push(['chanta', menzen ? 2 : 1]); else items.push(['junchan', menzen ? 3 : 2]);
  }
  if (pungs.length === 4) items.push(['toitoi', 2]);
  if (hidden === 3) items.push(['sanankou', 2]);
  if (kongs === 3) items.push(['sankantsu', 2]);
  if (dragons === 2 && isDragon(d.pair)) items.push(['shousangen', 2]);
  if (all.every(isOrphan)) items.push(['honroutou', 2]);
  flushes(items, all, menzen);
  if (!items.length) return null;

  // Fu: 20, +10 for a concealed hand won on a discard, +2 for a self-draw (not with pinfu), sets, the pair, the wait.
  let fu;
  if (pinfu && ctx.selfDraw) fu = 20;
  else {
    fu = 20 + (menzen && !ctx.selfDraw ? 10 : 0) + (ctx.selfDraw ? 2 : 0);
    for (const s of pungs) fu += 2 * (isOrphan(s.tile) ? 2 : 1) * (s.concealed ? 2 : 1) * (s.kong ? 4 : 1);
    if (isDragon(d.pair)) fu += 2;
    if (d.pair === 27 + ctx.seatWind) fu += 2;
    if (d.pair === 27 + ctx.roundWind) fu += 2;
    if (as.wait === 'kanchan' || as.wait === 'penchan' || as.wait === 'tanki') fu += 2;
    if (!menzen && fu === 20) fu = 30;
    fu = Math.ceil(fu / 10) * 10;
  }
  return finish(items, fu, all, ctx);
}
// Add the dora and work out the points.
function finish(items, fu, all, ctx, yakuman = 0) {
  if (!yakuman) {
    const count = list => (list || []).reduce((a, dk) => a + all.filter(k => k === dk).length, 0);
    const dora = count(ctx.dora), ura = ctx.riichi ? count(ctx.ura) : 0;
    if (dora) items.push(['dora', dora]);
    if (ura) items.push(['ura', ura]);
  }
  const han = items.reduce((a, it) => a + it[1], 0);
  return { han, fu, yakuman, items, ...basicPoints(han, fu, yakuman) };
}

// ---------- the table ----------
const seatWind = (G, s) => (s - G.dealer + 4) % 4;
const tilesLeft = G => G.wall.length;
const doraList = G => G.dead.slice(4, 4 + G.doraCount).map(doraOf);
const uraList = G => G.dead.slice(9, 9 + G.doraCount).map(doraOf);
const indicators = G => G.dead.slice(4, 4 + G.doraCount);
// The kinds that would complete seat s's 13 tiles (or a hand with melds).
function waitsFor(tiles, melds) {
  return waitsOf(countsOf(tiles), 4 - melds.length, { sevenPairs: !melds.length, orphans: !melds.length });
}
const menzenOf = melds => !melds.some(isExposed);
// Whether seat s can't win on a discard: one of its waits is among its own discards, or it let a winning
// tile go since its last discard (for good, once it has declared riichi).
function furiten(G, s) {
  if (G.skipped[s]) return true;
  const w = waitsFor(G.hands[s], G.melds[s]);
  return w.some(k => G.gone[s].includes(k));
}
function winCtx(G, s, extra) {
  return { seatWind: seatWind(G, s), roundWind: G.round, riichi: G.riichi[s] >= 0, double: G.double[s], ippatsu: G.ippatsu[s],
    dora: doraList(G), ura: uraList(G), ...extra };
}

// ---------- the computer players ----------
function playerView(G, s) {
  const unseen = new Array(34).fill(4);
  const see = k => { if (k < 34) unseen[k]--; };
  G.hands[s].forEach(see);
  indicators(G).forEach(see);
  for (let p = 0; p < 4; p++) { G.ponds[p].forEach(see); G.melds[p].forEach(m => meldTiles(m).forEach(see)); }
  return { melds: G.melds[s], seatWind: seatWind(G, s), roundWind: G.round, unseen, menzen: menzenOf(G.melds[s]), dora: doraList(G) };
}
// The hands a computer player can aim for, as "tiles still needed". An open hand needs a yaku it can still
// make (a dragon or value wind pung, all simples, a flush, all pungs); a concealed one can always riichi.
const PLANS = [{ k: 'std' }, { k: 'pairs' }, { k: 'orphans' }, { k: 'yakuhai' }, { k: 'tanyao' }, { k: 'pungs' }];
for (let s = 0; s < 3; s++) PLANS.push({ k: 'half', s }, { k: 'pure', s });
function planNeed(plan, c, P) {
  const n = 4 - P.melds.length, ctx = { seatWind: P.seatWind, roundWind: P.roundWind };
  switch (plan.k) {
    case 'std': return P.menzen ? needStd(c, n) : Infinity;
    case 'pairs': return P.melds.length ? Infinity : needPairs(c) + 0.4;
    case 'orphans': {
      if (P.melds.length || ORPHANS.some(k => !c[k] && !P.unseen[k])) return Infinity;
      const need = needOrphans(c);
      return need <= 4 ? need - 1 : Infinity;
    }
    case 'yakuhai': {
      if (P.melds.some(m => m.type !== 'chow' && isYakuhai(m.tile, ctx))) return needStd(c, n);
      let best = Infinity;
      for (let k = 27; k < 34; k++) if (isYakuhai(k, ctx) && c[k] >= 2) best = Math.min(best, needStd(c, n) + (c[k] >= 3 ? 0 : P.unseen[k] ? 0.5 : Infinity));
      return best;
    }
    case 'tanyao': {
      if (!P.melds.every(m => meldTiles(m).every(isSimple))) return Infinity;
      return needStd(c.map((x, k) => (isSimple(k) ? x : 0)), n) + (P.menzen ? 0.3 : 0);
    }
    case 'pungs': return P.melds.some(m => m.type === 'chow') ? Infinity : needPung(c, n) + 0.3;
    default: {
      const pure = plan.k === 'pure', ok = k => suitOf(k) === plan.s || (!pure && isHonor(k));
      if (!P.melds.every(m => ok(m.tile))) return Infinity;
      const f = c.map((x, k) => (ok(k) ? x : 0));
      if (f.reduce((a, b) => a + b, 0) < (pure ? 8 : 6) - 3 * P.melds.length) return Infinity;
      return needStd(f, n) - (pure ? 0.4 : 0.1);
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
// For a ready hand: unseen tiles that would win with a yaku (riichi counts for a concealed hand), a little
// more for the ones worth more.
function goodWaits(tiles, P) {
  let n = 0;
  for (const w of waitsFor(tiles, P.melds)) {
    if (!P.unseen[w]) continue;
    const sc = scoreHand({ tiles: tiles.concat(w), melds: P.melds },
      { win: w, selfDraw: false, seatWind: P.seatWind, roundWind: P.roundWind, riichi: P.menzen, dora: P.dora });
    if (sc) n += P.unseen[w] * (1 + Math.min(sc.basic, 4000) / 4000);
  }
  return n;
}
// How dangerous discarding k is: against a player in riichi, safe only if they discarded it themselves
// (or it was let go by everyone since their riichi); suji and honours seen often are safer.
function danger(G, s, k, P) {
  let d = 0;
  for (let q = 0; q < 4; q++) {
    if (q === s) continue;
    const open = G.melds[q].filter(isExposed).length;
    const threat = G.riichi[q] >= 0 ? 1 : open >= 3 ? 0.6 : open === 2 ? 0.25 : 0;
    if (!threat || G.gone[q].includes(k) || (G.riichi[q] >= 0 && G.passed[q].includes(k))) continue;
    const seen = 4 - P.unseen[k];
    let risk;
    if (isHonor(k)) risk = seen >= 3 ? 0.03 : seen === 2 ? 0.25 : 0.6;
    else {
      const r = k % 9, g = G.gone[q];
      const suji = (r >= 3 && g.includes(k - 3)) + (r <= 5 && g.includes(k + 3));
      const needBoth = r >= 3 && r <= 5;
      risk = isTerminal(k) ? 0.6 : (r === 1 || r === 7) ? 0.8 : 1;
      if (suji && (!needBoth || suji === 2)) risk *= 0.35;
      else if (suji) risk *= 0.7;
    }
    d += threat * risk;
  }
  return d;
}
function chooseDiscard(G, s, level, rand = Math.random, allowed = null) {
  const hand = G.hands[s], P = playerView(G, s), c = countsOf(hand);
  const kinds = [...new Set(hand)].filter(k => !allowed || allowed.includes(k));
  const evals = kinds.map(k => {
    c[k]--; const b = bestPlan(c, P); c[k]++;
    return { k, value: b.value, plan: b.plan, score: 0 };
  });
  if (level === 'easy') {
    for (const e of evals) e.score = e.value * 100 + rand() * 90 - (P.dora.includes(e.k) ? 20 : 0);
  } else {
    const min = Math.min(...evals.map(e => e.value));
    const riichiOn = G.riichi.some((r, q) => q !== s && r >= 0);
    const defend = riichiOn ? (min >= 3 ? 400 : min >= 2 ? 160 : 40) : (min >= 3 ? 50 : min >= 2 ? 30 : 10);
    for (const e of evals) {
      e.score = e.value * 100 - (P.dora.includes(e.k) ? 15 : 0);
      if (e.value <= min + 1) {
        c[e.k]--;
        e.score -= acceptance(c, P, e.plan);
        const tiles = hand.slice(); removeN(tiles, e.k, 1);
        if (waitsFor(tiles, P.melds).length) {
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
  // Opening a concealed hand gives up riichi, so it must help clearly.
  let bestV = bestPlan(c, P).value - (level === 'easy' ? -0.3 : P.menzen ? 0.6 : 0.05), pick = null;
  const tryMeld = (choice, meld, used) => {
    for (const k of used) c[k]--;
    const P2 = { ...P, melds: P.melds.concat(meld), menzen: false };
    const v = meld.type === 'kong' ? bestPlan(c, P2).value - 0.1 : bestAfterDiscard(c, P2);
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
  if (opts.locked) return { type: 'discard', tile: G.drawn };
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
  const tile = chooseDiscard(G, s, level, rand, opts.discardable);
  if (opts.riichi && opts.riichi.length) {
    // Declare when the best discard leaves the hand ready; otherwise the best riichi discard if it's nearly as good.
    if (opts.riichi.includes(tile)) return { type: 'riichi', tile };
  }
  return { type: 'discard', tile };
}

// ---------- the flow of a game ----------
// G holds the whole game as plain JSON. Phases: deal -> draw -> act -> (claim -> draw | act) ... -> end -> deal ... -> done.
// rounds: 1 (East only) or 2 (East and South).
function newGame(opts, rand = Math.random) {
  return { rounds: opts.rounds || 1, level: opts.level || 'normal', round: 0, dealer: Math.floor(rand() * 4), dealerMoves: 0,
    handNo: 1, repeat: 0, sticks: 0, scores: [START, START, START, START], phase: 'deal' };
}
function deal(G, rand) {
  const wall = newWall(rand, false);
  Object.assign(G, { wall, dead: wall.splice(wall.length - 14, 14), doraCount: 1, kans: 0,
    hands: [[], [], [], []], melds: [[], [], [], []], flowers: [[], [], [], []], ponds: [[], [], [], []],
    gone: [[], [], [], []], passed: [[], [], [], []], riichi: [-1, -1, -1, -1], double: [false, false, false, false],
    ippatsu: [false, false, false, false], skipped: [false, false, false, false], draws: [0, 0, 0, 0],
    turn: G.dealer, drawn: null, replacement: null, kongDraw: false, afterClaim: false, forbid: [],
    last: null, rob: null, discards: 0, claims: 0, result: null });
  for (let i = 0; i < 13; i++) for (let s = 0; s < 4; s++) G.hands[(G.dealer + s) % 4].push(G.wall.shift());
  G.phase = 'draw';
}
const noCalls = G => G.claims === 0 && G.kans === 0;
// After drawing (or claiming): { win, kongs, riichi: [tiles to discard for riichi], locked, discardable }.
function actOptions(G, s) {
  const hand = G.hands[s], o = { win: null, kongs: [], riichi: [], locked: G.riichi[s] >= 0 };
  if (G.afterClaim) {
    const ok = [...new Set(hand)].filter(k => !G.forbid.includes(k));
    if (ok.length && ok.length < new Set(hand).size) o.discardable = ok;
    return o;
  }
  const sc = scoreHand({ tiles: hand, melds: G.melds[s] }, winCtx(G, s, { selfDraw: true, win: G.drawn, lastTile: !G.wall.length,
    kongDraw: G.kongDraw, heavenly: s === G.dealer && G.draws[s] === 1 && noCalls(G),
    earthly: s !== G.dealer && G.draws[s] === 1 && noCalls(G) && G.riichi[s] < 0 }));
  o.win = sc;
  if (o.locked) { o.discardable = [G.drawn]; return o; }
  if (G.wall.length && G.kans < 4) {
    const c = countsOf(hand);
    for (let k = 0; k < 34; k++) if (c[k] === 4) o.kongs.push({ kind: 'concealed', tile: k });
    for (const m of G.melds[s]) if (m.type === 'pung' && c[m.tile]) o.kongs.push({ kind: 'added', tile: m.tile });
  }
  if (menzenOf(G.melds[s]) && G.scores[s] >= STICK && G.wall.length >= 4) {
    for (const k of new Set(hand)) {
      const rest = hand.slice(); removeN(rest, k, 1);
      if (waitsFor(rest, G.melds[s]).length) o.riichi.push(k);
    }
  }
  return o;
}
// What seat s may do with the tile seat d just discarded: { win, pung, kong, chows }.
function claimOptions(G, s, d, tile) {
  const hand = G.hands[s];
  const o = { win: null, pung: false, kong: false, chows: [] };
  if (!furiten(G, s)) {
    o.win = scoreHand({ tiles: hand.concat(tile), melds: G.melds[s] }, winCtx(G, s, { selfDraw: false, win: tile, lastTile: !G.wall.length }));
  }
  if (!G.wall.length || G.riichi[s] >= 0) return o; // no calls on the last discard, or after riichi
  const n = hand.filter(k => k === tile).length;
  o.pung = n >= 2;
  o.kong = n >= 3 && G.kans < 4;
  if (s === (d + 1) % 4) o.chows = chowStarts(hand, tile).filter(st => {
    // Don't offer a chow that would leave nothing allowed to discard.
    const rest = hand.slice();
    for (let k = st; k < st + 3; k++) if (k !== tile) removeN(rest, k, 1);
    return rest.some(k => !swapBan(tile, st).includes(k));
  });
  if (o.pung) {
    const rest = hand.filter(k => k !== tile);
    if (!rest.length) o.pung = false;
  }
  return o;
}
// After a chow, you may not discard the claimed tile, nor the tile at the other end of the run (喰い替え).
function swapBan(tile, st) {
  const ban = [tile];
  if (tile === st && st % 9 <= 5) ban.push(st + 3);
  if (tile === st + 2 && st % 9 >= 1) ban.push(st - 1);
  return ban;
}
const hasOption = o => !!(o && (o.win || o.pung || o.kong || (o.chows && o.chows.length)));
const breakIppatsu = G => { G.ippatsu = [false, false, false, false]; };
// A kong: a replacement from the dead wall, one more dora indicator, and the live wall loses its last tile.
function kongDone(G) {
  G.kans++; G.doraCount = Math.min(5, G.doraCount + 1);
  G.dead.push(G.wall.pop());
  G.replacement = 'kong';
  breakIppatsu(G);
}

async function playPhase(G, io) {
  const ev = (name, data) => (io.event ? io.event(name, data) : undefined);
  switch (G.phase) {
    case 'deal': deal(G, io.rand || Math.random); await ev('deal'); return;
    case 'draw': {
      const s = G.turn, kong = G.replacement === 'kong';
      G.replacement = null;
      if (!kong && !G.wall.length) { exhausted(G); G.phase = 'end'; await ev('exhausted'); return; }
      const k = kong ? G.dead[G.kans - 1] : G.wall.shift();
      G.hands[s].push(k);
      G.draws[s]++;
      Object.assign(G, { drawn: k, kongDraw: kong, afterClaim: false, phase: 'act', forbid: [] });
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
          kongDone(G); G.phase = 'draw';
        } else {
          G.rob = { seat: s, tile: ch.tile }; G.phase = 'rob';
        }
        await ev('kong', { seat: s, tile: ch.tile, concealed: ch.kind === 'concealed' });
        return;
      }
      const ok = k => G.hands[s].includes(k) && (!opts.discardable || opts.discardable.includes(k));
      const riichi = ch.type === 'riichi' && opts.riichi.includes(ch.tile);
      let t = (ch.type === 'discard' || riichi) && ok(ch.tile) ? ch.tile : null;
      if (t == null) t = opts.locked ? G.drawn : G.hands[s].find(k => !opts.discardable || opts.discardable.includes(k));
      if (G.riichi[s] >= 0) G.ippatsu[s] = false;
      removeN(G.hands[s], t, 1);
      G.ponds[s].push(t); G.gone[s].push(t);
      if (G.riichi[s] < 0) G.skipped[s] = false; // letting a winning tile go only lasts until your next discard
      if (riichi) {
        G.riichi[s] = G.ponds[s].length - 1;
        G.double[s] = G.draws[s] === 1 && noCalls(G);
        G.ippatsu[s] = true;
        await ev('riichi', { seat: s });
      }
      for (let q = 0; q < 4; q++) if (G.riichi[q] >= 0 && q !== s) G.passed[q].push(t);
      Object.assign(G, { last: { seat: s, tile: t, riichi }, drawn: null, afterClaim: false, phase: 'claim', forbid: [] });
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
      // Anyone who could have won on it and didn't is furiten until their next discard (for good after riichi).
      for (let s = 0; s < 4; s++) if (opts[s] && opts[s].win && !(pick && pick[0] === s && pick[1].type === 'win')) G.skipped[s] = true;
      if (!pick || pick[1].type !== 'win') riichiPaid(G);
      if (!pick) { G.turn = (d + 1) % 4; G.last = null; G.phase = 'draw'; return; }
      const [s, c] = pick, hand = G.hands[s];
      if (c.type === 'win') {
        G.result = { winner: s, from: d, selfDraw: false, score: opts[s].win, win: tile, tiles: hand.concat(tile) };
        G.phase = 'end'; await ev('win', { seat: s, from: d }); return;
      }
      G.ponds[d].pop();
      G.claims++; G.turn = s; G.last = null; G.drawn = null;
      breakIppatsu(G);
      if (c.type === 'chow') {
        for (let k = c.start; k < c.start + 3; k++) if (k !== tile) removeN(hand, k, 1);
        G.melds[s].push({ type: 'chow', tile: c.start, from: d, claimed: tile });
        G.forbid = swapBan(tile, c.start);
      } else {
        removeN(hand, tile, c.type === 'kong' ? 3 : 2);
        G.melds[s].push({ type: c.type, tile, from: d });
        G.forbid = [tile];
      }
      if (c.type === 'kong') { kongDone(G); G.phase = 'draw'; }
      else G.afterClaim = true, G.phase = 'act';
      await ev('claim', { seat: s, type: c.type, tile, from: d });
      return;
    }
    case 'rob': { // someone is adding a tile to a pung: the others may win on it (chankan)
      const { seat: s, tile } = G.rob, opts = [null, null, null, null];
      for (let i = 1; i < 4; i++) {
        const p = (s + i) % 4;
        if (furiten(G, p)) continue;
        const w = scoreHand({ tiles: G.hands[p].concat(tile), melds: G.melds[p] }, winCtx(G, p, { selfDraw: false, win: tile, robKong: true }));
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
        if (opts[p]) G.skipped[p] = true;
      }
      G.melds[s].find(m => m.type === 'pung' && m.tile === tile).type = 'kong';
      removeN(G.hands[s], tile, 1);
      G.rob = null;
      kongDone(G); G.phase = 'draw';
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
// A riichi's 1,000 points go on the table once its discard isn't won on.
function riichiPaid(G) {
  const l = G.last;
  if (l && l.riichi && !l.paid) { G.scores[l.seat] -= STICK; G.sticks++; l.paid = true; }
}
// The wall ran out: ready hands (tenpai) share 3,000 points from the others.
function exhausted(G) {
  const ready = [0, 1, 2, 3].map(s => waitsFor(G.hands[s], G.melds[s]).length > 0);
  G.result = { draw: true, ready };
}
function settle(G) {
  const r = G.result, p = [0, 0, 0, 0];
  r.dealer = G.dealer; r.honba = G.repeat; r.sticks = G.sticks;
  if (r.draw) {
    const n = r.ready.filter(Boolean).length;
    if (n > 0 && n < 4) for (let s = 0; s < 4; s++) p[s] = r.ready[s] ? 3000 / n : -3000 / (4 - n);
  } else {
    const w = r.winner, dealer = w === G.dealer, pts = winPoints(r.score.basic, dealer);
    if (r.selfDraw) {
      // A dealer's win: everyone pays the same. Otherwise the dealer pays the larger share.
      for (let q = 0; q < 4; q++) {
        if (q === w) continue;
        const v = (!dealer && q === G.dealer ? pts.tsumo[0] : pts.tsumo[1]) + 100 * G.repeat;
        p[q] -= v; p[w] += v;
      }
    } else {
      const v = pts.ron + HONBA * G.repeat;
      p[r.from] -= v; p[w] += v;
    }
    p[w] += STICK * G.sticks;
    G.sticks = 0;
  }
  r.pay = p; r.paid = true;
  for (let q = 0; q < 4; q++) G.scores[q] += p[q];
}
// The dealer deals again after winning, or a draw with a ready hand, adding a counter (本場) each time;
// otherwise the deal passes on. The game ends after the last round, or when anyone goes below zero.
function nextHand(G) {
  const r = G.result;
  const keep = r.draw ? r.ready[G.dealer] : r.winner === G.dealer;
  if (keep || r.draw) G.repeat++; else G.repeat = 0;
  if (!keep) {
    G.dealer = (G.dealer + 1) % 4;
    if (++G.dealerMoves === 4) { G.dealerMoves = 0; G.round++; }
  }
  G.handNo++;
  if (G.round >= G.rounds || G.scores.some(x => x < 0)) {
    G.phase = 'done';
    if (G.sticks) { // points left on the table go to the leader
      const top = [0, 1, 2, 3].reduce((a, b) => (G.scores[b] > G.scores[a] ? b : a));
      G.scores[top] += STICK * G.sticks; G.sticks = 0;
    }
  } else G.phase = 'deal';
}
function cpuIO(G, rand = Math.random, levels) {
  const lv = s => (levels ? levels[s] : G.level);
  return {
    rand,
    act: (s, opts) => cpuAct(G, s, opts, lv(s), rand),
    claims: opts => opts.map((o, s) => (o ? cpuClaim(G, s, o, lv(s), rand) : null)),
  };
}

const api = { ...T, START, STICK, HONBA, doraOf, basicPoints, winPoints, scoreHand, seatWind, tilesLeft, doraList, uraList,
  indicators, waitsFor, furiten, playerView, bestPlan, bestAfterDiscard, chooseDiscard, cpuClaim, cpuAct, newGame, deal, actOptions,
  claimOptions, swapBan, hasOption, playPhase, settle, nextHand, cpuIO };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else root.Riichi = api;
})(typeof window !== 'undefined' ? window : globalThis,
  typeof MahjongTiles !== 'undefined' ? MahjongTiles : require('../common/tiles.js'));
