'use strict';
// Hexwhirl: a dependency-free HTML5 canvas puzzle on a hex grid.
// Turn three touching hexes (or the six around a pivot) until three of one
// colour touch each other in a triangle; they clear, the columns fall and refill.
//
// Grid: flat-top hexes in COLS columns of ROWS; odd columns sit half a hex lower.
// Cells are indexed k = c * ROWS + r (r = 0 is the top row).

const COLS = 10, ROWS = 8;
const STEP_MS = 150;
const SQ3 = Math.sqrt(3);
const RUSH_SECONDS = 180;

const PALETTE = [
  { sym: 'dot',     light: '#ffd0d6', base: '#ff5d73', dark: '#8a1a2b' },
  { sym: 'square',  light: '#ffe2bd', base: '#ffa53a', dark: '#8a4a00' },
  { sym: 'tri',     light: '#fff7c7', base: '#ffd93d', dark: '#806a00' },
  { sym: 'diamond', light: '#c9ffe0', base: '#3ddc84', dark: '#0d6b38' },
  { sym: 'ring',    light: '#cfe8ff', base: '#3fa7ff', dark: '#0b4588' },
  { sym: 'plus',    light: '#efd6ff', base: '#c06bff', dark: '#561a8c' },
];

// ---------- i18n ----------
const STRINGS = {
  en: {
    tagline: 'turn the hexes', lang: '中文', allGames: 'All games', look: 'Look', howTo: 'How to play', howTitle: 'How to play', ok: 'Got it',
    classic: 'Classic', zen: 'Zen', rush: 'Rush',
    classicDesc: 'Clear the bombs before they count down.', zenDesc: 'No bombs, no clock. Just turn.',
    rushDesc: 'Score as much as you can in 3 minutes.',
    best: 'Best: {n}', score: 'Score', level: 'Level', time: 'Time', moves: 'Moves', hint: 'Hint',
    chain: 'Chain ×{n}', levelUp: 'Level {n}', shuffling: 'Shuffling…', nova: 'Nova!', pivot: 'Pivot!', supernova: 'Supernova!',
    boom: 'Boom!', timeUp: "Time's up!", gameOver: 'Game over',
    scoreLine: 'Score <b>{s}</b>', scoreLevelLine: 'Score <b>{s}</b> · level {l}', newBest: 'New best score!',
    playAgain: 'Play again', menu: 'Menu', dir: 'Turn direction',
    howBody: `<p><b>Turn:</b> click or tap where three hexes meet to turn them. The ↻ button sets the direction; with a mouse, right-click turns the other way. On touch, the first tap selects and the second turns.</p>
<p><b>Clear:</b> three hexes of one colour that all touch each other form a triangle and clear. A turn keeps going, up to a full circle, until something clears. A turn that clears nothing is free.</p>
<p><b>Nova:</b> a group of 5 or more leaves a glowing nova behind. When a nova clears, it blasts all six of its neighbours.</p>
<p><b>Pivot:</b> surround any hex with six of one colour and it becomes a silver pivot. Tap a pivot to turn the ring around it. Three pivots in a triangle set off a supernova.</p>
<p><b>Bombs</b> (Classic): each one counts down every time you clear something. Clear it before it reaches 0.</p>`,
  },
  'zh-Hant': {
    tagline: '轉動六角格', lang: 'EN', allGames: '所有遊戲', look: '外觀', howTo: '玩法', howTitle: '玩法', ok: '知道了',
    classic: '經典模式', zen: '禪模式', rush: '限時模式',
    classicDesc: '在炸彈倒數完之前把它消除。', zenDesc: '沒有炸彈、沒有時限，盡情轉動。',
    rushDesc: '在 3 分鐘內盡量拿高分。',
    best: '最高分：{n}', score: '得分', level: '等級', time: '時間', moves: '步數', hint: '提示',
    chain: '連鎖 ×{n}', levelUp: '第 {n} 級', shuffling: '重新洗牌…', nova: '新星！', pivot: '軸心！', supernova: '超新星！',
    boom: '爆炸了！', timeUp: '時間到！', gameOver: '遊戲結束',
    scoreLine: '得分 <b>{s}</b>', scoreLevelLine: '得分 <b>{s}</b> · 第 {l} 級', newBest: '新紀錄！',
    playAgain: '再玩一次', menu: '主選單', dir: '轉動方向',
    howBody: `<p><b>轉動：</b>點擊三個六角格相接的位置來轉動它們。↻ 按鈕可切換方向；用滑鼠時按右鍵會反方向轉。觸控時第一下選取，第二下轉動。</p>
<p><b>消除：</b>三個同色而且互相接觸的六角格組成三角形就會消除。轉動會一直進行（最多轉一整圈），直到有東西消除為止；沒有消除任何東西的轉動不算步數。</p>
<p><b>新星：</b>一次消除 5 個或以上同色格會留下一顆發光的新星。新星被消除時會炸掉周圍六格。</p>
<p><b>軸心：</b>用六個同色格圍住任何一格，它就會變成銀色軸心。點擊軸心可轉動它周圍的一圈。三個軸心組成三角形會引發超新星。</p>
<p><b>炸彈</b>（經典模式）：每次消除時都會倒數一次。要在倒數到 0 之前消除它。</p>`,
  },
};
function detectLang() {
  try { const q = new URLSearchParams(location.search).get('lang'); if (STRINGS[q]) return q; } catch {}
  // One language for the whole site (games-lang); older versions kept their own choice (hexwhirl-lang).
  try { const s = localStorage.getItem('games-lang') || localStorage.getItem('hexwhirl-lang'); if (STRINGS[s]) return s; } catch {}
  const nav = (typeof navigator !== 'undefined' && (navigator.languages || [navigator.language])) || [];
  return nav.some(l => /^zh-(hant|tw|hk|mo)/i.test(l)) ? 'zh-Hant' : 'en';
}
let lang = detectLang();
function t(k, vars) {
  let s = STRINGS[lang][k] ?? STRINGS.en[k];
  if (vars && typeof s === 'string') s = s.replace(/\{(\w+)\}/g, (_, v) => vars[v]);
  return s;
}
function applyStaticText() {
  document.documentElement.lang = lang === 'zh-Hant' ? 'zh-Hant' : 'en';
  for (const el of document.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
  $('#dirBtn').setAttribute('aria-label', t('dir'));
}

// ---------- utilities ----------
const $ = s => document.querySelector(s);
const rnd = n => Math.floor(Math.random() * n);
const now = () => performance.now();
const fmt = n => n.toLocaleString('en-US');
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} },
};
const EASE = {
  lin: t => t,
  in: t => t * t,
  out: t => 1 - (1 - t) * (1 - t),
  inOut: t => (t < .5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t)),
};

// ---------- grid topology (independent of pixel size) ----------
const K = (c, r) => c * ROWS + r;
const CR = k => [Math.floor(k / ROWS), k % ROWS];
const inb = (c, r) => c >= 0 && c < COLS && r >= 0 && r < ROWS;
const N = COLS * ROWS;
// The six neighbours, clockwise on screen starting from the top (may be off-board).
function around(c, r) {
  const o = c & 1;
  return [[c, r - 1], [c + 1, r - 1 + o], [c + 1, r + o], [c, r + 1], [c - 1, r + o], [c - 1, r - 1 + o]];
}
const NB = [], RING = [], TRI_OF = [];
const TRIPLES = [];
(function buildTopology() {
  const ux = k => 1.5 * CR(k)[0], uy = k => { const [c, r] = CR(k); return SQ3 * (r + (c & 1) / 2); };
  const seen = new Map();
  for (let k = 0; k < N; k++) {
    const [c, r] = CR(k);
    const a = around(c, r);
    NB[k] = a.filter(([x, y]) => inb(x, y)).map(([x, y]) => K(x, y));
    RING[k] = a.every(([x, y]) => inb(x, y)) ? a.map(([x, y]) => K(x, y)) : null;
    TRI_OF[k] = [];
    for (let i = 0; i < 6; i++) {
      const p = a[i], q = a[(i + 1) % 6];
      if (!inb(...p) || !inb(...q)) continue;
      const cells = [k, K(...p), K(...q)];
      const id = [...cells].sort((x, y) => x - y).join(',');
      if (seen.has(id)) continue;
      const mx = (ux(cells[0]) + ux(cells[1]) + ux(cells[2])) / 3, my = (uy(cells[0]) + uy(cells[1]) + uy(cells[2])) / 3;
      cells.sort((x, y) => Math.atan2(uy(x) - my, ux(x) - mx) - Math.atan2(uy(y) - my, ux(y) - mx)); // clockwise on screen
      seen.set(id, TRIPLES.length);
      TRIPLES.push({ i: TRIPLES.length, cells });
    }
  }
  for (const T of TRIPLES) for (const k of T.cells) TRI_OF[k].push(T.i);
})();
// Cells within two steps of k (including k).
function within2(k) {
  const out = new Set([k]);
  for (const a of NB[k]) { out.add(a); for (const b of NB[a]) out.add(b); }
  return out;
}

// ---------- geometry (pixels; set by layout()) ----------
let S = 30, H = S * SQ3, BW = 0, BH = 0;
const X = k => S + 1.5 * S * Math.floor(k / ROWS);
const Y = k => { const c = Math.floor(k / ROWS), r = k % ROWS; return H / 2 + r * H + (c & 1 ? H / 2 : 0); };
function centroid(cells) {
  let x = 0, y = 0;
  for (const k of cells) { x += X(k); y += Y(k); }
  return { x: x / cells.length, y: y / cells.length };
}
const tripleTarget = T => ({ id: 't' + T.i, cells: T.cells, ring: false });
const ringTarget = k => ({ id: 'r' + k, cells: RING[k], ring: true, pivot: k });
const tgCenter = tg => (tg.ring ? { x: X(tg.pivot), y: Y(tg.pivot) } : centroid(tg.cells));

// ---------- state ----------
const G = {
  mode: 'classic', grid: new Array(N).fill(null), score: 0, level: 1, progress: 0, moves: 0,
  ncolors: 5, bombDue: 6, pendingBomb: false, timeLeft: 0, over: true, busy: false, shake: 0,
};
let sel = null, hint = null, dir = 1, pid = 0;
function mk(color, kind = 'gem') { return { id: ++pid, color, kind, timer: 0, fresh: false, x: 0, y: 0, s: 1, a: 1, flash: 0, spin: 0 }; }

const isPivot = p => p && p.kind === 'pivot';
const colorOf = p => (p && p.kind !== 'pivot' ? p.color : -1);
const need = () => 40 + 15 * G.level;
const bombEvery = () => Math.max(4, 10 - Math.floor(G.level / 2));
const bombTimer = () => Math.max(7, 16 - Math.floor(G.level / 2));

// ---------- matching ----------
function ringColor(k) {
  const R = RING[k]; if (!R) return -1;
  const c0 = colorOf(G.grid[R[0]]); if (c0 < 0) return -1;
  for (const q of R) if (colorOf(G.grid[q]) !== c0) return -1;
  return c0;
}
function hasMatch() {
  const g = G.grid;
  for (const T of TRIPLES) {
    const [a, b, c] = T.cells, ca = colorOf(g[a]);
    if (ca >= 0 && ca === colorOf(g[b]) && ca === colorOf(g[c])) return true;
    if (isPivot(g[a]) && isPivot(g[b]) && isPivot(g[c])) return true;
  }
  for (let k = 0; k < N; k++) if (ringColor(k) >= 0) return true;
  return false;
}
function findMatches() {
  const g = G.grid, parent = new Map();
  const find = x => { while (parent.get(x) !== x) { parent.set(x, parent.get(parent.get(x))); x = parent.get(x); } return x; };
  const union = (a, b) => {
    for (const v of [a, b]) if (!parent.has(v)) parent.set(v, v);
    parent.set(find(a), find(b));
  };
  const tris = [];
  for (const T of TRIPLES) {
    const [a, b, c] = T.cells, ca = colorOf(g[a]);
    if (ca >= 0 && ca === colorOf(g[b]) && ca === colorOf(g[c])) { union(a, b); union(b, c); }
    else if (isPivot(g[a]) && isPivot(g[b]) && isPivot(g[c])) tris.push(T);
  }
  const groups = new Map();
  for (const k of parent.keys()) { const r = find(k); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(k); }
  const rings = [];
  for (let k = 0; k < N; k++) if (ringColor(k) >= 0) rings.push({ center: k, cells: RING[k] });
  return { clusters: [...groups.values()], rings, tris };
}
// Move the piece at cells[i] to cells[i + d] (d = 1 clockwise, -1 anticlockwise).
function permute(cells, d) {
  const g = G.grid, n = cells.length, ps = cells.map(k => g[k]);
  ps.forEach((p, i) => { g[cells[(i + d + n) % n]] = p; });
}
// A turn that would clear something, or null. Starts at a random place so hints vary.
function findMove() {
  const off = rnd(TRIPLES.length);
  for (let j = 0; j < TRIPLES.length; j++) {
    const T = TRIPLES[(j + off) % TRIPLES.length];
    for (const d of [1, -1]) {
      permute(T.cells, d); const ok = hasMatch(); permute(T.cells, -d);
      if (ok) return { tg: tripleTarget(T), d };
    }
  }
  for (let k = 0; k < N; k++) {
    if (!isPivot(G.grid[k]) || !RING[k]) continue;
    for (let s = 1; s <= 5; s++) {
      permute(RING[k], 1);
      if (hasMatch()) { for (let u = s; u < 6; u++) permute(RING[k], 1); return { tg: ringTarget(k), d: s <= 3 ? 1 : -1 }; }
    }
    permute(RING[k], 1); // sixth step: back to where it started
  }
  return null;
}

// ---------- animation ----------
const anims = [], particles = [], popups = [];
function tween(ms, fn, ease = EASE.out) {
  return new Promise(res => anims.push({ t0: now(), ms, fn, ease, res }));
}
function stepAnims(tm) {
  for (let i = anims.length - 1; i >= 0; i--) {
    const a = anims[i], u = Math.min(1, (tm - a.t0) / a.ms);
    a.fn(a.ease(u));
    if (u >= 1) { anims.splice(i, 1); a.res(); }
  }
}
function snapAll() {
  G.grid.forEach((p, k) => { if (p) { p.x = X(k); p.y = Y(k); } });
}
function burst(x, y, color, n = 7, speed = 1) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = (60 + Math.random() * 160) * speed * S / 30;
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, life: 0, max: .45 + Math.random() * .35, color, size: S * (.08 + Math.random() * .1) });
  }
}
function popup(x, y, text) { popups.push({ x, y, text, life: 0 }); }
function banner(text) {
  const b = $('#banner');
  b.textContent = text; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
}
async function animStep(cells, d, ctr, spinPiece) {
  const g = G.grid, ps = cells.map(k => g[k]), n = cells.length, da = d * 2 * Math.PI / n;
  const st = ps.map(p => ({ a: Math.atan2(p.y - ctr.y, p.x - ctr.x), r: Math.hypot(p.x - ctr.x, p.y - ctr.y) }));
  const spin0 = spinPiece ? spinPiece.spin : 0;
  await tween(STEP_MS, u => {
    ps.forEach((p, i) => { const a = st[i].a + da * u; p.x = ctr.x + st[i].r * Math.cos(a); p.y = ctr.y + st[i].r * Math.sin(a); });
    if (spinPiece) spinPiece.spin = spin0 + da * u;
  }, EASE.inOut);
  permute(cells, d);
  cells.forEach(k => { g[k].x = X(k); g[k].y = Y(k); });
}

// ---------- sound (WebAudio synth, no files) ----------
let actx = null, muted = store.get('hexwhirl-muted') === '1';
function audio() {
  if (muted) return null;
  if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (actx.state !== 'running') actx.resume().catch(() => {});
  return actx;
}
// iPhone/iPad leave the context 'interrupted', or silently dead, after an app switch: drop it when the
// page hides and start (or resume) one on the next tap, since iOS only lets a tap start sound.
document.addEventListener('visibilitychange', () => { if (document.hidden && actx) { actx.close().catch(() => {}); actx = null; } });
// Music started or stopped from Control Center or the lock screen interrupts it without the page hiding,
// and resume() often can't bring an 'interrupted' context back: a tap swaps it for a fresh one.
['pointerup', 'touchend', 'keydown'].forEach(t => addEventListener(t, () => {
  if (actx && actx.state === 'interrupted') { actx.close().catch(() => {}); actx = null; }
  audio();
}, true));
function tone(freq, dur, type = 'sine', vol = .12, when = 0, to = null) {
  const a = audio(); if (!a) return;
  const t0 = a.currentTime + when, o = a.createOscillator(), gn = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  gn.gain.setValueAtTime(vol, t0); gn.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
  o.connect(gn).connect(a.destination); o.start(t0); o.stop(t0 + dur + .02);
}
const SFX = {
  turn: () => tone(330, .06, 'triangle', .05, 0, 420),
  clear: chain => { const b = 440 * Math.pow(2, Math.min(chain - 1, 8) * 2 / 12); [0, 4, 7].forEach((s, i) => tone(b * Math.pow(2, s / 12), .22, 'sine', .09, i * .045)); },
  nova: () => { tone(660, .4, 'sine', .08, 0, 1320); tone(990, .3, 'triangle', .05, .05); },
  pivot: () => [0, 5, 9, 12].forEach((s, i) => tone(520 * Math.pow(2, s / 12), .35, 'sine', .07, i * .06)),
  blast: () => tone(180, .35, 'sawtooth', .07, 0, 50),
  tick: () => tone(1400, .04, 'square', .035),
  level: () => [0, 4, 7, 12, 16].forEach((s, i) => tone(392 * Math.pow(2, s / 12), .3, 'triangle', .07, i * .07)),
  boom: () => { tone(120, .8, 'sawtooth', .14, 0, 30); tone(70, .9, 'square', .08, .05, 25); },
  over: () => [7, 4, 0, -5].forEach((s, i) => tone(392 * Math.pow(2, s / 12), .35, 'triangle', .07, i * .14)),
};

// ---------- board setup ----------
function newBoard() {
  for (let tries = 0; tries < 300; tries++) {
    const g = G.grid = new Array(N).fill(null);
    for (let k = 0; k < N; k++) {
      const bad = new Set();
      for (const ti of TRI_OF[k]) {
        const [a, b] = TRIPLES[ti].cells.filter(q => q !== k).map(q => g[q]);
        if (a && b && a.color === b.color) bad.add(a.color);
      }
      const opts = [...Array(G.ncolors).keys()].filter(c => !bad.has(c));
      g[k] = mk(opts.length ? opts[rnd(opts.length)] : rnd(G.ncolors));
    }
    if (!hasMatch() && findMove()) break;
  }
  snapAll();
}
async function reshuffle() {
  banner(t('shuffling'));
  const ps = G.grid.slice();
  await tween(250, u => ps.forEach(p => { p.s = 1 - u; }), EASE.in);
  let ok = false;
  for (let tries = 0; tries < 200 && !ok; tries++) {
    for (let i = ps.length - 1; i > 0; i--) { const j = rnd(i + 1); [ps[i], ps[j]] = [ps[j], ps[i]]; }
    G.grid = ps.slice();
    ok = !hasMatch() && !!findMove();
  }
  if (!ok) newBoard();
  snapAll();
  const all = G.grid.slice();
  all.forEach(p => { p.s = 0; });
  await tween(300, u => all.forEach(p => { p.s = u; }), EASE.out);
}

// ---------- turning and resolving ----------
async function turn(tg, d) {
  if (G.busy || G.over) return;
  G.busy = true; hint = null;
  const ctr = tgCenter(tg), n = tg.cells.length, spinner = tg.ring ? G.grid[tg.pivot] : null;
  let scored = false;
  for (let i = 1; i <= n; i++) {
    SFX.turn();
    await animStep(tg.cells, d, ctr, spinner);
    if (i < n && hasMatch()) { scored = true; break; }
  }
  if (scored) {
    G.moves++;
    if (G.mode === 'classic' && --G.bombDue <= 0) { G.pendingBomb = true; G.bombDue = bombEvery(); }
    await resolve(new Set(tg.cells));
    await afterMove();
  }
  G.busy = false;
  updateHud();
}

async function resolve(moved) {
  const g = G.grid;
  for (let chain = 1; ; chain++) {
    const m = findMatches();
    if (!m.clusters.length && !m.rings.length && !m.tris.length) return;
    const clear = new Set(), keep = new Map();
    const mult = chain * (G.mode === 'classic' ? G.level : 1);
    let pts = 0, special = null;

    for (const cl of m.clusters) {
      const n = cl.length, p = n * n * 5;
      pts += p; cl.forEach(k => clear.add(k));
      if (n >= 5) {
        const plain = cl.filter(k => g[k].kind !== 'nova'), pool = plain.length ? plain : cl;
        const c = centroid(pool);
        const at = pool.find(k => moved && moved.has(k)) ??
          pool.reduce((b, k) => (Math.hypot(X(k) - c.x, Y(k) - c.y) < Math.hypot(X(b) - c.x, Y(b) - c.y) ? k : b));
        keep.set(at, mk(g[at].color, 'nova'));
        special = special || 'nova';
      }
      const c = centroid(cl);
      popup(c.x, c.y, '+' + fmt(p * mult));
    }
    for (const rg of m.rings) {
      rg.cells.forEach(k => clear.add(k));
      if (!keep.has(rg.center)) keep.set(rg.center, mk(-1, 'pivot'));
      pts += 500; special = 'pivot';
      popup(X(rg.center), Y(rg.center) - S, '+' + fmt(500 * mult));
    }
    for (const T of m.tris) {
      for (const k of T.cells) for (const q of within2(k)) clear.add(q);
      pts += 5000; special = 'supernova';
      const c = centroid(T.cells);
      popup(c.x, c.y, '+' + fmt(5000 * mult));
      G.shake = .4;
    }
    // Novas that clear blast their neighbours, which can set off further novas.
    const queue = [...clear].filter(k => g[k].kind === 'nova' && !keep.has(k)), blasted = new Set(queue);
    while (queue.length) {
      const k = queue.pop();
      burst(X(k), Y(k), '#ffffff', 14, 1.6);
      for (const q of NB[k]) {
        if (keep.has(q)) continue;
        if (!clear.has(q)) { clear.add(q); pts += 20; }
        if (g[q].kind === 'nova' && !blasted.has(q)) { blasted.add(q); queue.push(q); }
      }
    }
    for (const k of keep.keys()) clear.delete(k);
    for (const k of clear) {
      if (g[k].kind === 'bomb') { pts += 250; popup(X(k), Y(k), '✓'); }
      if (g[k].kind === 'pivot') pts += 1000;
    }
    G.score += pts * mult;

    if (special === 'supernova') SFX.boom(); else if (special === 'pivot') SFX.pivot(); else if (special === 'nova') SFX.nova();
    if (blasted.size) SFX.blast();
    SFX.clear(chain);
    if (special && special !== 'nova') banner(t(special));
    else if (chain >= 2) banner(t('chain', { n: chain }));
    else if (special) banner(t(special));

    const dying = [...clear].map(k => g[k]);
    for (const p of dying) burst(p.x, p.y, p.kind === 'pivot' ? '#e8f0ff' : PALETTE[p.color].base);
    const changing = [...keep.keys()].map(k => g[k]);
    await tween(200, u => {
      for (const p of dying) { p.s = 1 - u; p.a = 1 - u * .6; }
      for (const p of changing) p.s = 1 + .25 * Math.sin(u * Math.PI);
    }, EASE.in);
    for (const k of clear) g[k] = null;
    for (const [k, np] of keep) { np.x = X(k); np.y = Y(k); np.flash = 1; g[k] = np; }

    if (G.mode === 'classic') addProgress(clear.size + keep.size);
    updateHud();
    await fall();
    moved = null;
  }
}

function addProgress(n) {
  G.progress += n;
  while (G.progress >= need()) {
    G.progress -= need();
    G.level++;
    if (G.level >= 4) G.ncolors = 6;
    banner(t('levelUp', { n: G.level }));
    SFX.level();
  }
}

async function fall() {
  const g = G.grid, fresh = [];
  for (let c = 0; c < COLS; c++) {
    let w = ROWS - 1;
    for (let r = ROWS - 1; r >= 0; r--) {
      const p = g[K(c, r)];
      if (p) { if (r !== w) { g[K(c, w)] = p; g[K(c, r)] = null; } w--; }
    }
    const gap = w + 1;
    for (let r = w; r >= 0; r--) {
      const p = mk(rnd(G.ncolors));
      p.x = X(K(c, r)); p.y = Y(K(c, r)) - gap * H;
      g[K(c, r)] = p; fresh.push(p);
    }
  }
  if (G.pendingBomb && fresh.length) {
    const p = fresh[rnd(fresh.length)];
    p.kind = 'bomb'; p.timer = bombTimer(); p.fresh = true;
    G.pendingBomb = false;
  }
  const moving = [];
  let maxD = 0;
  g.forEach((p, k) => {
    const ty = Y(k); p.x = X(k);
    if (Math.abs(p.y - ty) > .5) { moving.push({ p, y0: p.y, y1: ty }); maxD = Math.max(maxD, (ty - p.y) / H); }
  });
  if (!moving.length) return;
  await tween(Math.min(520, 160 + 55 * maxD), u => { for (const m of moving) m.p.y = m.y0 + (m.y1 - m.y0) * u; }, EASE.in);
}

async function afterMove() {
  if (G.mode === 'classic') {
    let boom = -1, low = false;
    G.grid.forEach((p, k) => {
      if (p.kind !== 'bomb') return;
      if (p.fresh) { p.fresh = false; return; }
      p.timer--;
      if (p.timer <= 3) low = true;
      if (p.timer <= 0 && boom < 0) boom = k;
    });
    if (low) SFX.tick();
    if (boom >= 0) { await explode(boom); endGame('bomb'); return; }
  }
  if (G.mode === 'rush' && G.timeLeft <= 0) { endGame('time'); return; }
  if (!findMove()) await reshuffle();
}

async function explode(k) {
  SFX.boom();
  G.shake = .7;
  const p = G.grid[k];
  burst(X(k), Y(k), '#ffb070', 40, 2.4);
  burst(X(k), Y(k), '#ffffff', 20, 1.6);
  await tween(600, u => { p.s = 1 + u * 1.2; p.a = 1 - u; p.flash = 1 - u; }, EASE.out);
}

// ---------- rendering ----------
// ---------- looks (../looks.js): piece style and background ----------
if (window.Looks) Looks.setup({ key: 'hexwhirl-look', options: [
  { id: 'pieces', name: { en: 'Pieces', 'zh-Hant': '棋子' }, choices: [
      { id: 'jewel', name: { en: 'Jewels', 'zh-Hant': '寶石' }, swatch: 'radial-gradient(circle at 35% 30%, #fff 0 8%, #ff8a9a 20%, #f0334a 55%, #7d0c1e)' },
      { id: 'bold', name: { en: 'Bold', 'zh-Hant': '鮮明' }, swatch: 'radial-gradient(circle, #f0334a 0 52%, #2a0610 53% 62%, transparent 63%), #f4f4f8' },
      { id: 'candy', name: { en: 'Candy', 'zh-Hant': '糖果' }, swatch: 'radial-gradient(circle at 35% 30%, #fff 0 18%, #ffc2c8 45%, #ff7d8e)' }] },
  { id: 'bg', name: { en: 'Background', 'zh-Hant': '背景' }, choices: [
      { id: 'teal', name: { en: 'Teal', 'zh-Hant': '藍綠' }, swatch: 'radial-gradient(circle at 50% 0%, #135a63, #0b2e3a 55%, #061722)' },
      { id: 'night', name: { en: 'Night', 'zh-Hant': '夜空' }, swatch: 'radial-gradient(circle at 50% 0%, #3a2a7a, #17123a 55%, #0b0920)' },
      { id: 'forest', name: { en: 'Forest', 'zh-Hant': '森林' }, swatch: 'radial-gradient(circle at 50% 0%, #2f6a3e, #163a22 55%, #0a1d10)' },
      { id: 'sunset', name: { en: 'Sunset', 'zh-Hant': '晚霞' }, swatch: 'radial-gradient(circle at 50% 0%, #8a3a5a, #4a1a3a 55%, #200a1a)' }] },
] });
const pieceStyle = () => (window.Looks && Looks.get('pieces')) || 'jewel';
document.addEventListener('click', e => { if (e.target.closest('[data-looks]')) showModal(t('look'), Looks.panel(), [[t('ok'), () => {}, true]], true); });
const canvas = $('#board'), ctx = canvas.getContext('2d');
function hexPath(x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 3 * i, px = x + r * Math.cos(a), py = y + r * Math.sin(a);
    if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
  }
  ctx.closePath();
}
function symbol(kind, x, y, r) {
  ctx.beginPath();
  switch (kind) {
    case 'dot': ctx.arc(x, y, r * .8, 0, Math.PI * 2); break;
    case 'square': ctx.rect(x - r * .7, y - r * .7, r * 1.4, r * 1.4); break;
    case 'tri': ctx.moveTo(x, y - r); ctx.lineTo(x + r * .95, y + r * .7); ctx.lineTo(x - r * .95, y + r * .7); ctx.closePath(); break;
    case 'diamond': ctx.moveTo(x, y - r); ctx.lineTo(x + r * .75, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r * .75, y); ctx.closePath(); break;
    case 'ring': ctx.arc(x, y, r * .85, 0, Math.PI * 2); ctx.arc(x, y, r * .45, 0, Math.PI * 2, true); break;
    case 'plus': { const w = r * .34; ctx.rect(x - w, y - r * .9, w * 2, r * 1.8); ctx.rect(x - r * .9, y - w, r * 1.8, w * 2); break; }
  }
  ctx.fill('evenodd');
}
function star(x, y, ro, ri, pts, rot = 0) {
  ctx.beginPath();
  for (let i = 0; i < pts * 2; i++) {
    const a = rot - Math.PI / 2 + i * Math.PI / pts, r = i & 1 ? ri : ro;
    if (i) ctx.lineTo(x + r * Math.cos(a), y + r * Math.sin(a)); else ctx.moveTo(x + r * Math.cos(a), y + r * Math.sin(a));
  }
  ctx.closePath();
}
function drawPiece(p, tm) {
  if (p.s <= .01 || p.a <= 0) return;
  const r = S * .93 * p.s, x = p.x, y = p.y;
  ctx.save();
  ctx.globalAlpha = p.a;
  if (p.kind === 'pivot') {
    const gr = ctx.createLinearGradient(x, y - r, x, y + r);
    gr.addColorStop(0, '#ffffff'); gr.addColorStop(.5, '#b9c6d8'); gr.addColorStop(1, '#5b6b82');
    hexPath(x, y, r); ctx.fillStyle = gr; ctx.fill();
    const ir = r * .52;
    let fill;
    if (ctx.createConicGradient) {
      fill = ctx.createConicGradient(p.spin + tm / 1400, x, y);
      PALETTE.forEach((P, i) => fill.addColorStop(i / PALETTE.length, P.base));
      fill.addColorStop(1, PALETTE[0].base);
    } else fill = '#9fb3ff';
    ctx.beginPath(); ctx.arc(x, y, ir, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, ir * .45, 0, Math.PI * 2); ctx.fillStyle = '#eef3fb'; ctx.fill();
  } else {
    const P = PALETTE[p.color], style = pieceStyle();
    if (style === 'bold') {
      // Flat colour, a thick dark rim and a white symbol: the clearest pieces.
      hexPath(x, y, r); ctx.fillStyle = P.dark; ctx.fill();
      hexPath(x, y, r * .84); ctx.fillStyle = P.base; ctx.fill();
    } else if (style === 'candy') {
      const gr = ctx.createLinearGradient(x, y - r, x, y + r);
      gr.addColorStop(0, '#ffffff'); gr.addColorStop(.45, P.light); gr.addColorStop(1, P.base);
      hexPath(x, y, r); ctx.fillStyle = gr; ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.6)';
      ctx.beginPath(); ctx.ellipse(x - r * .1, y - r * .45, r * .5, r * .17, -.2, 0, Math.PI * 2); ctx.fill();
    } else {
      const gr = ctx.createLinearGradient(x, y - r, x, y + r);
      gr.addColorStop(0, P.light); gr.addColorStop(.42, P.base); gr.addColorStop(1, P.dark);
      hexPath(x, y, r); ctx.fillStyle = gr; ctx.fill();
      hexPath(x, y, r * .76); ctx.fillStyle = P.base; ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.18)';
      ctx.beginPath(); ctx.ellipse(x - r * .12, y - r * .42, r * .45, r * .16, -.2, 0, Math.PI * 2); ctx.fill();
    }
    if (p.kind === 'bomb') {
      const warn = p.timer <= 3, pulse = warn ? .5 + .5 * Math.sin(tm / 90) : 0;
      ctx.beginPath(); ctx.arc(x, y, r * .5, 0, Math.PI * 2);
      ctx.fillStyle = warn ? `rgb(${120 + 100 * pulse | 0},20,25)` : '#1b1f2a'; ctx.fill();
      ctx.lineWidth = Math.max(1.5, r * .07); ctx.strokeStyle = P.light; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = `800 ${r * .55 | 0}px system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(p.timer, x, y + r * .03);
    } else {
      ctx.fillStyle = style === 'bold' ? '#ffffff' : style === 'candy' ? P.dark : P.light; ctx.globalAlpha = p.a * (style === 'jewel' ? .85 : 1);
      symbol(P.sym, x, y, r * (style === 'bold' ? .34 : .3));
      ctx.globalAlpha = p.a;
    }
    if (p.kind === 'nova') {
      const pulse = .5 + .5 * Math.sin(tm / 220 + p.id);
      ctx.shadowColor = '#fff'; ctx.shadowBlur = S * (.3 + .4 * pulse);
      hexPath(x, y, r * .98); ctx.lineWidth = Math.max(2, r * .09); ctx.strokeStyle = `rgba(255,255,255,${.6 + .4 * pulse})`; ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,255,255,.92)';
      star(x, y, r * .5, r * .18, 4, tm / 900); ctx.fill();
    }
  }
  if (p.flash > 0) {
    hexPath(x, y, r); ctx.fillStyle = `rgba(255,255,255,${p.flash * .8})`; ctx.fill();
  }
  ctx.restore();
}
function drawTarget(tg, d, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineWidth = Math.max(2, S * .1); ctx.strokeStyle = '#fff'; ctx.lineJoin = 'round';
  ctx.shadowColor = 'rgba(255,255,255,.8)'; ctx.shadowBlur = S * .3;
  for (const k of tg.cells) { hexPath(X(k), Y(k), S * .95); ctx.stroke(); }
  if (tg.ring) { hexPath(X(tg.pivot), Y(tg.pivot), S * .95); ctx.stroke(); }
  ctx.shadowBlur = 0;
  // Direction arrow at the centre of the turn.
  const c = tgCenter(tg), rr = tg.ring ? S * .72 : S * .36;
  ctx.lineWidth = Math.max(2.5, S * .1);
  ctx.strokeStyle = 'rgba(10,20,30,.8)';
  const a0 = -Math.PI * .9, a1 = Math.PI * .35;
  for (const [col, w] of [['rgba(10,20,30,.75)', 2.2], ['#fff', 1]]) {
    ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = Math.max(2, S * .08) * w;
    ctx.beginPath();
    if (d > 0) ctx.arc(c.x, c.y, rr, a0, a1); else ctx.arc(c.x, c.y, rr, Math.PI - a0, Math.PI - a1, true);
    ctx.stroke();
    const ea = d > 0 ? a1 : Math.PI - a1, ex = c.x + rr * Math.cos(ea), ey = c.y + rr * Math.sin(ea);
    const tang = ea + d * Math.PI / 2, hs = S * .2 * (w > 1 ? 1.25 : 1);
    ctx.beginPath();
    ctx.moveTo(ex + hs * Math.cos(tang), ey + hs * Math.sin(tang));
    ctx.lineTo(ex + hs * .8 * Math.cos(tang + 2.3), ey + hs * .8 * Math.sin(tang + 2.3));
    ctx.lineTo(ex + hs * .8 * Math.cos(tang - 2.3), ey + hs * .8 * Math.sin(tang - 2.3));
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
function draw(tm, dt) {
  const dpr = window.devicePixelRatio || 1;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, BW, BH);
  if (G.shake > 0) {
    G.shake = Math.max(0, G.shake - dt);
    const m = S * .25 * G.shake;
    ctx.translate((Math.random() - .5) * m, (Math.random() - .5) * m);
  }
  ctx.fillStyle = 'rgba(255,255,255,.045)';
  for (let k = 0; k < N; k++) { hexPath(X(k), Y(k), S * .95); ctx.fill(); }

  // Clip to the board so pieces falling in from above are hidden until they arrive.
  ctx.save();
  ctx.beginPath(); ctx.rect(-S, 0, BW + 2 * S, BH + S); ctx.clip();
  for (const p of G.grid) if (p) { drawPiece(p, tm); if (p.flash > 0) p.flash = Math.max(0, p.flash - dt * 3); }
  ctx.restore();

  if (!G.busy && !G.over) {
    if (hint) {
      const age = (tm - hint.t0) / 1000;
      if (age > 3) hint = null; else drawTarget(hint.tg, hint.d, .55 + .45 * Math.sin(age * 8));
    }
    if (sel && (!hint || sel.id !== hint.tg.id)) drawTarget(sel, dir, .95);
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const q = particles[i];
    q.life += dt;
    if (q.life >= q.max) { particles.splice(i, 1); continue; }
    q.vy += 500 * dt * S / 30; q.x += q.vx * dt; q.y += q.vy * dt;
    ctx.globalAlpha = 1 - q.life / q.max; ctx.fillStyle = q.color;
    ctx.beginPath(); ctx.arc(q.x, q.y, q.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `800 ${Math.max(13, S * .55) | 0}px system-ui, sans-serif`;
  ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineJoin = 'round';
  for (let i = popups.length - 1; i >= 0; i--) {
    const q = popups[i];
    q.life += dt;
    if (q.life >= 1) { popups.splice(i, 1); continue; }
    const y = q.y - q.life * S * 1.2;
    ctx.globalAlpha = Math.min(1, 2 * (1 - q.life));
    ctx.strokeText(q.text, q.x, y); ctx.fillStyle = '#fff'; ctx.fillText(q.text, q.x, y);
  }
  ctx.globalAlpha = 1;
}

let lastFrame = now(), lastSec = -1;
function frame() {
  const tm = now(), dt = Math.min(.1, (tm - lastFrame) / 1000);
  lastFrame = tm;
  stepAnims(tm);
  if (G.mode === 'rush' && !G.over && onGameScreen()) {
    G.timeLeft = Math.max(0, G.timeLeft - dt);
    const sec = Math.ceil(G.timeLeft);
    if (sec !== lastSec) { lastSec = sec; updateHud(); if (sec <= 10 && sec > 0) SFX.tick(); }
    if (G.timeLeft <= 0 && !G.busy) endGame('time');
  }
  if (onGameScreen()) draw(tm, dt);
  requestAnimationFrame(frame);
}

function layout() {
  const wrap = $('#boardWrap'), w = wrap.clientWidth, h = wrap.clientHeight;
  if (!w || !h) return 0;
  S = Math.max(8, Math.min(w / (1.5 * COLS + .5), h / (SQ3 * (ROWS + .5))));
  H = S * SQ3;
  BW = S * (1.5 * COLS + .5); BH = H * (ROWS + .5);
  const dpr = window.devicePixelRatio || 1;
  canvas.style.width = BW + 'px'; canvas.style.height = BH + 'px';
  canvas.width = Math.round(BW * dpr); canvas.height = Math.round(BH * dpr);
  if (!G.busy) snapAll();
  return S;
}
// Stack the top bar and HUD above the board, or put them in a column beside it (#game.side),
// whichever gives the bigger hexes.
function pickLayout() {
  if (!onGameScreen()) return;
  const g = $('#game');
  g.classList.remove('side'); const stacked = layout();
  g.classList.add('side'); const beside = layout();
  if (beside <= stacked * 1.03) { g.classList.remove('side'); layout(); }
}
window.addEventListener('resize', pickLayout);

// ---------- input ----------
function pick(x, y) {
  for (let k = 0; k < N; k++) {
    if (isPivot(G.grid[k]) && RING[k] && Math.hypot(x - X(k), y - Y(k)) < S * .6) return ringTarget(k);
  }
  let best = null, bd = Infinity;
  for (const T of TRIPLES) {
    const c = centroid(T.cells), d = Math.hypot(x - c.x, y - c.y);
    if (d < bd) { bd = d; best = T; }
  }
  return best && bd < S * 1.3 ? tripleTarget(best) : null;
}
function boardPos(e) {
  const r = canvas.getBoundingClientRect();
  return [(e.clientX - r.left) * BW / r.width, (e.clientY - r.top) * BH / r.height];
}
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') sel = pick(...boardPos(e)); });
canvas.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') sel = null; });
canvas.addEventListener('pointerdown', e => {
  e.preventDefault();
  audio();
  const tg = pick(...boardPos(e));
  if (!tg) { sel = null; return; }
  if (e.pointerType === 'mouse') { sel = tg; turn(tg, e.button === 2 ? -dir : dir); }
  else if (sel && sel.id === tg.id) turn(tg, dir);
  else sel = tg;
});

// ---------- screens, HUD, modal ----------
const onGameScreen = () => !$('#game').classList.contains('hidden');
function show(id) {
  for (const s of document.querySelectorAll('.screen')) s.classList.toggle('hidden', s.id !== id);
  if (id === 'game') requestAnimationFrame(layout);
}
function stat(label, value, cls = '') { return `<div class="stat ${cls}"><small>${label}</small><b>${value}</b></div>`; }
function updateHud() {
  const parts = [stat(t('score'), fmt(G.score))];
  if (G.mode === 'classic') parts.push(stat(t('level'), G.level));
  if (G.mode === 'rush') {
    const s = Math.ceil(G.timeLeft);
    parts.push(stat(t('time'), `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`, s <= 10 ? 'warn' : ''));
  }
  parts.push(stat(t('moves'), G.moves));
  if (G.mode === 'classic') parts.push(`<div class="bar"><i style="width:${Math.min(100, 100 * G.progress / need())}%"></i></div>`);
  $('#hud').innerHTML = parts.join('');
}
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal' && e.target.dataset.dismiss) e.target.classList.add('hidden'); });
function showModal(title, body, actions, left = false) {
  const m = $('#modal');
  m.querySelector('h2').textContent = title;
  const b = m.querySelector('.body'); b.innerHTML = body; b.classList.toggle('left', left);
  m.dataset.dismiss = left ? '1' : ''; // info boxes (left-aligned text) close on a tap outside them
  const a = m.querySelector('.actions'); a.innerHTML = '';
  for (const [label, fn, primary] of actions) {
    const btn = document.createElement('button');
    btn.textContent = label; if (primary) btn.className = 'primary';
    btn.onclick = () => { m.classList.add('hidden'); fn(); };
    a.appendChild(btn);
  }
  m.classList.remove('hidden');
}
const bestKey = mode => 'hexwhirl-best-' + mode;
const getBest = mode => +store.get(bestKey(mode)) || 0;

function startGame(mode) {
  Object.assign(G, {
    mode, score: 0, level: 1, progress: 0, moves: 0, ncolors: 5, bombDue: 6, pendingBomb: false,
    timeLeft: RUSH_SECONDS, over: false, busy: false, shake: 0,
  });
  sel = null; hint = null; anims.length = particles.length = popups.length = 0; lastSec = -1;
  $('#gameTitle').textContent = t(mode);
  if (location.hash !== '#' + mode) history.replaceState(null, '', '#' + mode);
  show('game');
  pickLayout();
  newBoard();
  updateHud();
}
function endGame(reason) {
  if (G.over) return;
  G.over = true;
  const prev = getBest(G.mode), isBest = G.score > prev;
  if (isBest) store.set(bestKey(G.mode), G.score);
  SFX.over();
  const title = reason === 'bomb' ? t('boom') : reason === 'time' ? t('timeUp') : t('gameOver');
  const line = G.mode === 'classic' ? t('scoreLevelLine', { s: fmt(G.score), l: G.level }) : t('scoreLine', { s: fmt(G.score) });
  const extra = isBest && G.score > 0 ? `<p>${t('newBest')}</p>` : prev ? `<p>${t('best', { n: fmt(prev) })}</p>` : '';
  setTimeout(() => showModal(title, `<p>${line}</p>${extra}`, [
    [t('menu'), toMenu], [t('playAgain'), () => startGame(G.mode), true],
  ]), reason === 'bomb' ? 300 : 0);
}
function toMenu() {
  G.over = true;
  history.replaceState(null, '', location.pathname + location.search);
  renderMenu();
  show('menu');
}
function renderMenu() {
  for (const el of document.querySelectorAll('[data-desc]')) {
    const m = el.dataset.desc, b = getBest(m);
    el.innerHTML = t(m + 'Desc') + (b ? ` · <b>${t('best', { n: fmt(b) })}</b>` : '');
  }
}
function howTo() { showModal(t('howTitle'), t('howBody'), [[t('ok'), () => {}, true]], true); }

document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  audio();
  const act = b.dataset.act;
  if (act === 'menu') toMenu();
  else if (act === 'how') howTo();
  else startGame(act);
});
$('#langBtn').onclick = () => {
  lang = lang === 'en' ? 'zh-Hant' : 'en';
  try { localStorage.setItem('games-lang', lang); } catch {};
  applyStaticText(); renderMenu();
};
$('#muteBtn').onclick = () => {
  muted = !muted; store.set('hexwhirl-muted', muted ? '1' : '0');
  $('#muteBtn').classList.toggle('off', muted);
};
$('#hintBtn').onclick = () => {
  if (G.busy || G.over) return;
  const m = findMove();
  if (m) { hint = { ...m, t0: now() }; sel = null; }
};
$('#dirBtn').onclick = () => { dir = -dir; $('#dirBtn').textContent = dir > 0 ? '↻' : '↺'; };
window.addEventListener('keydown', e => {
  if (!onGameScreen() || !$('#modal').classList.contains('hidden')) return;
  if (e.key === 'h' || e.key === 'H') $('#hintBtn').click();
  if (e.key === 'r' || e.key === 'R') $('#dirBtn').click();
  if (e.key === 'Escape') toMenu();
});
new ResizeObserver(() => { if (onGameScreen()) layout(); }).observe($('#boardWrap'));

// ---------- boot ----------
applyStaticText();
$('#muteBtn').classList.toggle('off', muted);
renderMenu();
const deep = location.hash.slice(1);
if (['classic', 'zen', 'rush'].includes(deep)) startGame(deep);
if (new URLSearchParams(location.search).has('debug')) window.HW = { G, findMove, hasMatch, findMatches, turn, TRIPLES, RING, mk, tripleTarget, ringTarget, resolve };
requestAnimationFrame(frame);
// Another page may have changed the language while this one sat in the back/forward cache.
window.addEventListener('pageshow', e => { try { if (e.persisted && localStorage.getItem('games-lang') && localStorage.getItem('games-lang') !== lang) location.reload(); } catch {} });
