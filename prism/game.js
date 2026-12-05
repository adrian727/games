'use strict';
// Prism Drop: a dependency-free HTML5 canvas match-three game.
// Two modes: Classic (endless, ends when no moves remain) and Puzzle
// (hand-built levels with a move limit and goals).

const COLS = 8, ROWS = 8, NCOLORS = 6;
const PTS_PER_GEM = 20, BONUS_PER_MOVE = 250;

const PALETTE = [
  { shape: 'circle',  light: '#ffc2c8', base: '#f0334a', dark: '#7d0c1e' },
  { shape: 'square',  light: '#ffe0b8', base: '#ff8a1f', dark: '#8f4300' },
  { shape: 'tri',     light: '#fff8c4', base: '#f5cf22', dark: '#8a6c00' },
  { shape: 'diamond', light: '#ccffd6', base: '#2fcf5a', dark: '#0b5e24' },
  { shape: 'hex',     light: '#c8e6ff', base: '#2f8cff', dark: '#0a3a80' },
  { shape: 'star',    light: '#f2d0ff', base: '#b44dff', dark: '#521380' },
];
const RAINBOW = ['#ff4d6d', '#ffb347', '#fff35c', '#4dff88', '#4dc3ff', '#b84dff', '#ff4d6d'];

// Map legend: '.' gem  '#' hole  'j' jelly  'J' double jelly  'c' crate  'C' strong crate
const PLAIN = Array(8).fill('........');
const LEVELS = [
  { name: 'First Light', moves: 20, map: PLAIN, goals: [{ type: 'score', n: 2000 }] },
  { name: 'Red & Blue', moves: 18, map: PLAIN, goals: [{ type: 'collect', color: 0, n: 18 }, { type: 'collect', color: 4, n: 18 }] },
  { name: 'Jelly Square', moves: 22, goals: [{ type: 'jelly' }],
    map: ['........', '........', '..jjjj..', '..jjjj..', '..jjjj..', '..jjjj..', '........', '........'] },
  { name: 'Crate Wall', moves: 24, goals: [{ type: 'crates' }],
    map: ['........', '........', '........', '.cccccc.', '.cccccc.', '........', '........', '........'] },
  { name: 'Rounded', moves: 20, goals: [{ type: 'score', n: 3000 }, { type: 'collect', color: 3, n: 18 }],
    map: ['##....##', '#......#', '........', '........', '........', '........', '#......#', '##....##'] },
  { name: 'Diamond Glaze', moves: 32, goals: [{ type: 'jelly' }],
    map: ['...JJ...', '..JjjJ..', '.JjjjjJ.', 'JjjjjjjJ', 'JjjjjjjJ', '.JjjjjJ.', '..JjjJ..', '...JJ...'] },
  { name: 'Four Corners', moves: 24, goals: [{ type: 'crates' }, { type: 'collect', color: 5, n: 22 }],
    map: ['........', '.C....C.', '........', '...CC...', '...CC...', '........', '.C....C.', '........'] },
  { name: 'Picture Frame', moves: 28, goals: [{ type: 'jelly' }],
    map: ['jjjjjjjj', 'j......j', 'j.#..#.j', 'j......j', 'j......j', 'j.#..#.j', 'j......j', 'jjjjjjjj'] },
  { name: 'Hourglass', moves: 20, goals: [{ type: 'collect', color: 2, n: 26 }],
    map: ['........', '#......#', '##....##', '###..###', '###..###', '##....##', '#......#', '........'] },
  { name: 'Sandwich', moves: 30, goals: [{ type: 'jelly' }, { type: 'crates' }],
    map: ['CCCCCCCC', '........', '........', 'jjjjjjjj', 'jjjjjjjj', '........', '........', 'CCCCCCCC'] },
  { name: 'Sprint', moves: 10, map: PLAIN, goals: [{ type: 'score', n: 2500 }] },
  { name: 'Grand Finale', moves: 36, goals: [{ type: 'jelly' }, { type: 'crates' }],
    map: ['#jjjjjj#', 'jjCjjCjj', 'jJJjjJJj', 'jjjCCjjj', 'jjjCCjjj', 'jJJjjJJj', 'jjCjjCjj', '#jjjjjj#'] },
];
for (const L of LEVELS) {
  const sg = L.goals.find(g => g.type === 'score');
  const base = sg ? sg.n : L.moves * 90;
  L.stars = [base, Math.round(base * 1.5 / 100) * 100, Math.round(base * 2.1 / 100) * 100];
}

// ---------- i18n ----------
// Keys used by data-i18n attributes in index.html and by t() below.
// zh-Hant reuses the original SWF's wording (bejeweled.xml) where it overlaps.
const STRINGS = {
  en: {
    tagline: 'a match-three puzzle', classic: 'Classic', puzzle: 'Puzzle', puzzleDesc: 'Levels with goals and a move limit.',
    powerGems: 'Power gems', levelBonus: 'Level-up bonus', timer: 'Timer', on: 'On', off: 'Off', min: '{n} min',
    puzzleLevels: 'Puzzle levels', hint: 'Hint', lang: '中文', allGames: 'All games', look: 'Look', ok2: 'OK',
    descEndless: 'Endless. Play until no moves are left.', descTimed: 'Score as much as you can in {n} min.',
    descNoPower: ' No power gems.', descBonus: ' Full bar sets off a bonus.',
    bestFor: 'Best ({v}): {n}', vClassic: 'Classic', vOriginal: 'Original', vBonus: 'Bonus',
    score: 'Score', level: 'Level', time: 'Time', moves: 'Moves',
    puzzleTitle: 'Level {n} · {name}', levelUp: 'Level {n}', bonus: 'Bonus!',
    nice: 'Nice!', great: 'Great!', amazing: 'Amazing!', incredible: 'Incredible!', shuffling: 'Shuffling…',
    levelComplete: 'Level complete!', levelNComplete: 'Level {n} complete', outOfMoves: 'Out of moves',
    noMoreMoves: 'No more moves', timeUp: "Time's up!", timeUpTitle: "Time's up", gameOver: 'Game over',
    scoreLine: 'Score <b>{s}</b>', scoreLevelLine: 'Score <b>{s}</b> · level {l}', newBest: 'New best score!', best: 'Best: {n}',
    stillNeeded: 'Still needed: {list}', levels: 'Levels', replay: 'Replay', next: 'Next ›', tryAgain: 'Try again',
    menu: 'Menu', playAgain: 'Play again', listSep: ', ',
    goalPoints: '{n} points', goalJelly: '{n} jelly', goalCrates: '{n} crates', goalCollect: '{n} {gem}',
    gems: ['red circles', 'orange squares', 'yellow triangles', 'green diamonds', 'blue hexagons', 'purple stars'],
    levelNames: ['First Light', 'Red & Blue', 'Jelly Square', 'Crate Wall', 'Rounded', 'Diamond Glaze',
      'Four Corners', 'Picture Frame', 'Hourglass', 'Sandwich', 'Sprint', 'Grand Finale'],
  },
  'zh-Hant': {
    tagline: '三消益智遊戲', classic: '經典模式', puzzle: '關卡模式', puzzleDesc: '有目標和步數限制的關卡。',
    powerGems: '特殊寶石', levelBonus: '升級紅利', timer: '計時', on: '開', off: '關', min: '{n} 分鐘',
    puzzleLevels: '關卡', hint: '提示', lang: 'EN', allGames: '所有遊戲', look: '外觀', ok2: '好',
    descEndless: '無限模式，直到無法再移動為止。', descTimed: '在 {n} 分鐘內盡量拿高分。',
    descNoPower: '沒有特殊寶石。', descBonus: '填滿寶石計量器可獲得紅利！',
    bestFor: '最高分（{v}）：{n}', vClassic: '經典', vOriginal: '原版', vBonus: '紅利',
    score: '得分', level: '等級', time: '時間', moves: '步數',
    puzzleTitle: '第 {n} 關 · {name}', levelUp: '第 {n} 級', bonus: '紅利!',
    nice: '不錯！', great: '太棒了！', amazing: '厲害！', incredible: '難以置信！', shuffling: '重新洗牌…',
    levelComplete: '過關！', levelNComplete: '第 {n} 關完成', outOfMoves: '步數用完了',
    noMoreMoves: '無法再移動', timeUp: '時間結束!', timeUpTitle: '時間結束', gameOver: '遊戲結束',
    scoreLine: '得分 <b>{s}</b>', scoreLevelLine: '得分 <b>{s}</b> · 第 {l} 級', newBest: '新紀錄！', best: '最高分：{n}',
    stillNeeded: '還需要：{list}', levels: '關卡列表', replay: '重玩', next: '下一關 ›', tryAgain: '再試一次',
    menu: '主選單', playAgain: '再起新局', listSep: '、',
    goalPoints: '{n} 分', goalJelly: '{n} 層果凍', goalCrates: '{n} 個木箱', goalCollect: '{n} 個{gem}',
    gems: ['紅色圓形', '橙色方形', '黃色三角形', '綠色菱形', '藍色六邊形', '紫色星形'],
    levelNames: ['曙光', '紅與藍', '果凍方塊', '木箱牆', '圓角', '菱形糖霜',
      '四個角落', '相框', '沙漏', '三明治', '衝刺', '壓軸大戲'],
  },
};
function detectLang() {
  try { const q = new URLSearchParams(location.search).get('lang'); if (STRINGS[q]) return q; } catch {}
  // One language for the whole site (games-lang); older versions kept their own choice (prismdrop-lang).
  try { const s = localStorage.getItem('games-lang') || localStorage.getItem('prismdrop-lang'); if (STRINGS[s]) return s; } catch {}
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
}

// ---------- utilities ----------
const $ = s => document.querySelector(s);
const rnd = n => Math.floor(Math.random() * n);
const key = (r, c) => r * COLS + c;
const rc = k => [Math.floor(k / COLS), k % COLS];
const inb = (r, c) => r >= 0 && r < ROWS && c >= 0 && c < COLS;
const now = () => performance.now();
const sleep = ms => new Promise(res => setTimeout(res, ms));
const EASE = {
  linear: p => p,
  outQuad: p => 1 - (1 - p) * (1 - p),
  inQuad: p => p * p,
  outBack: p => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2); },
};

const store = (() => {
  let d; try { d = JSON.parse(localStorage.getItem('prismdrop') || '{}'); } catch { d = {}; }
  d.stars ||= {}; d.bests ||= {};
  d.opts ||= { power: 1, timer: 0 };
  d.opts.bonus ??= 0;
  if (d.best && d.bests.p0 == null) d.bests.p0 = d.best; // migrate pre-options best score
  delete d.best;
  return { d, save() { try { localStorage.setItem('prismdrop', JSON.stringify(d)); } catch {} } };
})();

// ---------- sound (synthesized, no assets) ----------
const sfx = (() => {
  let ac = null, muted = localStorage.getItem('prismdrop-mute') === '1';
  function audio() {
    if (muted) return null;
    try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; }
    if (ac.state !== 'running') ac.resume().catch(() => {});
    return ac;
  }
  // iPhone/iPad leave the context 'interrupted', or silently dead, after an app switch: drop it when the
  // page hides and start (or resume) one on the next tap, since iOS only lets a tap start sound.
  document.addEventListener('visibilitychange', () => { if (document.hidden && ac) { ac.close().catch(() => {}); ac = null; } });
  // Music started or stopped from Control Center or the lock screen interrupts it without the page hiding,
  // and resume() often can't bring an 'interrupted' context back: a tap swaps it for a fresh one.
  ['pointerup', 'touchend', 'keydown'].forEach(t => addEventListener(t, () => {
    if (ac && ac.state === 'interrupted') { ac.close().catch(() => {}); ac = null; }
    audio();
  }, true));
  function tone(f, d, type = 'sine', vol = 0.12, slide = 0, delay = 0) {
    if (!audio()) return;
    const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(f * slide, t + d);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d + 0.02);
  }
  return {
    get muted() { return muted; },
    toggle() { muted = !muted; localStorage.setItem('prismdrop-mute', muted ? '1' : '0'); },
    swap: () => tone(620, 0.07, 'triangle', 0.07),
    bad: () => tone(170, 0.18, 'square', 0.05, 0.7),
    match: n => { const f = 392 * Math.pow(2, Math.min(n - 1, 9) * 2 / 12); tone(f, 0.2, 'sine', 0.13); tone(f * 1.5, 0.2, 'sine', 0.05); },
    special: () => tone(260, 0.35, 'sawtooth', 0.05, 3),
    boom: () => tone(110, 0.45, 'sine', 0.25, 0.35),
    create: () => { tone(880, 0.12, 'triangle', 0.08); tone(1320, 0.18, 'triangle', 0.06, 0, 0.06); },
    pop: () => { tone(700 + Math.random() * 500, 0.12, 'triangle', 0.07, 0.5); tone(90, 0.2, 'sine', 0.12, 0.5); },
    tick: () => tone(1046, 0.06, 'triangle', 0.06),
    win: () => [0, 4, 7, 12].forEach((s, i) => tone(523 * Math.pow(2, s / 12), 0.3, 'triangle', 0.11, 0, i * 0.11)),
    lose: () => [7, 4, 0].forEach((s, i) => tone(330 * Math.pow(2, s / 12), 0.3, 'triangle', 0.1, 0, i * 0.15)),
  };
})();

// ---------- tweening ----------
const tweens = [];
function tween(obj, to, dur, ease = EASE.outQuad, delay = 0) {
  return new Promise(res => {
    const from = {}; for (const k in to) from[k] = obj[k];
    tweens.push({ obj, from, to, t0: now() + delay, dur, ease, res });
  });
}
function updateTweens(t) {
  for (let i = tweens.length - 1; i >= 0; i--) {
    const tw = tweens[i];
    if (t < tw.t0) continue;
    const p = Math.min(1, (t - tw.t0) / tw.dur), e = tw.ease(p);
    for (const k in tw.to) tw.obj[k] = tw.from[k] + (tw.to[k] - tw.from[k]) * e;
    if (p >= 1) { tweens.splice(i, 1); tw.res(); }
  }
}

// ---------- rendering setup ----------
const canvas = $('#board'), ctx = canvas.getContext('2d');
let dpr = 1, cell = 60;
// ---------- looks (../looks.js): gem style and background ----------
// The shapes and colours stay the same in every style (puzzle goals name them); only the finish changes.
const sprites = new Map();
if (window.Looks) Looks.setup({ key: 'prismdrop-look', options: [
  { id: 'gems', name: { en: 'Gems', 'zh-Hant': '寶石' }, choices: [
      { id: 'jewel', name: { en: 'Jewels', 'zh-Hant': '寶石' }, swatch: 'radial-gradient(circle at 35% 30%, #fff 0 8%, #ff8a9a 20%, #f0334a 55%, #7d0c1e)' },
      { id: 'bold', name: { en: 'Bold', 'zh-Hant': '鮮明' }, swatch: 'radial-gradient(circle, #f0334a 0 52%, #2a0610 53% 62%, transparent 63%), #f4f4f8' },
      { id: 'candy', name: { en: 'Candy', 'zh-Hant': '糖果' }, swatch: 'radial-gradient(circle at 35% 30%, #fff 0 18%, #ffc2c8 45%, #ff7d8e)' }] },
  { id: 'bg', name: { en: 'Background', 'zh-Hant': '背景' }, choices: [
      { id: 'night', name: { en: 'Night', 'zh-Hant': '夜空' }, swatch: 'radial-gradient(circle at 50% 0%, #3a2a7a, #17123a 55%, #0b0920)' },
      { id: 'ocean', name: { en: 'Ocean', 'zh-Hant': '海洋' }, swatch: 'radial-gradient(circle at 50% 0%, #1d5a8a, #0e2d52 55%, #06162b)' },
      { id: 'sunset', name: { en: 'Sunset', 'zh-Hant': '晚霞' }, swatch: 'radial-gradient(circle at 50% 0%, #8a3a5a, #4a1a3a 55%, #200a1a)' },
      { id: 'forest', name: { en: 'Forest', 'zh-Hant': '森林' }, swatch: 'radial-gradient(circle at 50% 0%, #2f6a3e, #163a22 55%, #0a1d10)' }] },
], onChange: id => { if (id === 'gems') sprites.clear(); } });
const gemStyle = () => (window.Looks && Looks.get('gems')) || 'jewel';
document.addEventListener('click', e => { if (e.target.closest('[data-looks]')) modal(t('look'), Looks.panel(), [[t('ok2'), hideModal, true]], true); });

function rrect(x, X, Y, W, H, R) {
  x.moveTo(X + R, Y); x.arcTo(X + W, Y, X + W, Y + H, R); x.arcTo(X + W, Y + H, X, Y + H, R);
  x.arcTo(X, Y + H, X, Y, R); x.arcTo(X, Y, X + W, Y, R); x.closePath();
}
function poly(x, n, r, rot, oy = 0) {
  for (let i = 0; i < n; i++) {
    const a = rot + i * 2 * Math.PI / n, px = Math.cos(a) * r, py = Math.sin(a) * r + oy;
    i ? x.lineTo(px, py) : x.moveTo(px, py);
  }
  x.closePath();
}
function gemPath(x, shape, r) {
  x.beginPath();
  switch (shape) {
    case 'circle': x.arc(0, 0, r * 0.95, 0, Math.PI * 2); break;
    case 'square': rrect(x, -r * 0.8, -r * 0.8, r * 1.6, r * 1.6, r * 0.3); break;
    case 'tri': poly(x, 3, r * 1.12, -Math.PI / 2, r * 0.16); break;
    case 'diamond': x.moveTo(0, -r * 1.05); x.lineTo(r * 0.82, 0); x.lineTo(0, r * 1.05); x.lineTo(-r * 0.82, 0); x.closePath(); break;
    case 'hex': poly(x, 6, r * 0.98, 0); break;
    case 'star':
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * 0.52 : r * 1.05;
        i ? x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr + r * 0.05) : x.moveTo(Math.cos(a) * rr, Math.sin(a) * rr + r * 0.05);
      }
      x.closePath(); break;
  }
}
function sprite(color, special) {
  const k = special === 'p' ? 'p' : color + '|' + special;
  let s = sprites.get(k);
  if (!s) { s = makeSprite(color, special); sprites.set(k, s); }
  return s;
}
function makeSprite(color, special) {
  const px = Math.max(16, Math.round(cell * dpr));
  const cv = document.createElement('canvas'); cv.width = cv.height = px;
  const x = cv.getContext('2d'); x.translate(px / 2, px / 2);
  const r = px * 0.37;
  x.lineJoin = 'round';
  if (special === 'p') {
    x.beginPath(); x.arc(0, 0, r * 0.95, 0, Math.PI * 2);
    let g;
    if (x.createConicGradient) { g = x.createConicGradient(0, 0, 0); RAINBOW.forEach((c, i) => g.addColorStop(i / (RAINBOW.length - 1), c)); }
    else { g = x.createLinearGradient(-r, -r, r, r); RAINBOW.forEach((c, i) => g.addColorStop(i / (RAINBOW.length - 1), c)); }
    x.fillStyle = g; x.fill();
    const g2 = x.createRadialGradient(-r * 0.3, -r * 0.35, 0, 0, 0, r);
    g2.addColorStop(0, 'rgba(255,255,255,.95)'); g2.addColorStop(0.45, 'rgba(255,255,255,.15)'); g2.addColorStop(1, 'rgba(0,0,0,.3)');
    x.fillStyle = g2; x.fill();
    x.lineWidth = r * 0.08; x.strokeStyle = 'rgba(255,255,255,.85)'; x.stroke();
    return cv;
  }
  const C = PALETTE[color], style = gemStyle();
  x.save(); x.translate(0, r * 0.1); gemPath(x, C.shape, r); x.fillStyle = 'rgba(0,0,0,.35)'; x.fill(); x.restore();
  gemPath(x, C.shape, r);
  if (style === 'bold') {
    // Flat colour and a thick dark outline: the clearest shapes.
    x.fillStyle = C.base; x.fill();
    x.lineWidth = Math.max(2, r * 0.16); x.strokeStyle = C.dark; x.stroke();
  } else if (style === 'candy') {
    // Pale and glossy, with a white rim.
    const g = x.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.05, 0, 0, r * 1.2);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, C.light); g.addColorStop(1, C.base);
    x.fillStyle = g; x.fill();
    x.lineWidth = Math.max(1.5, r * 0.11); x.strokeStyle = 'rgba(255,255,255,.95)'; x.stroke();
    x.beginPath(); x.ellipse(-r * 0.25, -r * 0.45, r * 0.42, r * 0.17, -0.4, 0, Math.PI * 2);
    x.fillStyle = 'rgba(255,255,255,.75)'; x.fill();
  } else {
    const g = x.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.05, 0, 0, r * 1.25);
    g.addColorStop(0, C.light); g.addColorStop(0.45, C.base); g.addColorStop(1, C.dark);
    x.fillStyle = g; x.fill();
    x.lineWidth = Math.max(1, r * 0.07); x.strokeStyle = C.dark; x.stroke();
    x.save(); x.scale(0.55, 0.55); gemPath(x, C.shape, r); x.restore();
    x.fillStyle = 'rgba(255,255,255,.2)'; x.fill();
    x.beginPath(); x.ellipse(-r * 0.3, -r * 0.42, r * 0.28, r * 0.13, -0.5, 0, Math.PI * 2);
    x.fillStyle = 'rgba(255,255,255,.6)'; x.fill();
  }
  if (special === 'h' || special === 'v') {
    x.save(); gemPath(x, C.shape, r); x.clip();
    x.fillStyle = 'rgba(255,255,255,.6)';
    const w = r * 0.15;
    for (let i = -3; i <= 3; i++) {
      if (special === 'h') x.fillRect(-r * 1.3, i * w * 2.3 - w / 2, r * 2.6, w);
      else x.fillRect(i * w * 2.3 - w / 2, -r * 1.3, w, r * 2.6);
    }
    x.restore();
    gemPath(x, C.shape, r); x.strokeStyle = '#fff'; x.lineWidth = r * 0.09; x.stroke();
  } else if (special === 'b') {
    const g3 = x.createRadialGradient(0, 0, 0, 0, 0, r * 0.45);
    g3.addColorStop(0, '#fff'); g3.addColorStop(0.5, 'rgba(255,255,255,.7)'); g3.addColorStop(1, 'rgba(255,255,255,0)');
    x.beginPath(); x.arc(0, 0, r * 0.45, 0, Math.PI * 2); x.fillStyle = g3; x.fill();
  }
  return cv;
}
function drawCrate(x, X, Y, s, hp) {
  const p = s * 0.06;
  x.beginPath(); rrect(x, X + p, Y + p, s - 2 * p, s - 2 * p, s * 0.1);
  x.fillStyle = '#b07038'; x.fill(); x.lineWidth = s * 0.05; x.strokeStyle = '#5c3414'; x.stroke();
  x.beginPath(); x.moveTo(X + p * 2.5, Y + p * 2.5); x.lineTo(X + s - p * 2.5, Y + s - p * 2.5);
  x.moveTo(X + s - p * 2.5, Y + p * 2.5); x.lineTo(X + p * 2.5, Y + s - p * 2.5);
  x.strokeStyle = 'rgba(70,35,10,.6)'; x.lineWidth = s * 0.07; x.stroke();
  if (hp > 1) {
    x.fillStyle = '#9aa4b8';
    x.fillRect(X + p, Y + s * 0.2, s - 2 * p, s * 0.09);
    x.fillRect(X + p, Y + s * 0.71, s - 2 * p, s * 0.09);
  }
}
function drawJelly(x, X, Y, s, n) {
  const p = s * 0.05;
  x.beginPath(); rrect(x, X + p, Y + p, s - 2 * p, s - 2 * p, s * 0.18);
  x.fillStyle = n > 1 ? 'rgba(255,90,190,.55)' : 'rgba(255,120,210,.28)'; x.fill();
  if (n > 1) { x.lineWidth = s * 0.05; x.strokeStyle = 'rgba(255,170,230,.8)'; x.stroke(); }
}

// ---------- game state ----------
let G = null;
let tileId = 0;
function makeTile(color, r, c, special = null) {
  const t = { id: tileId++, color, special, x: c, y: r, scale: 1, alpha: 1 };
  G.tiles.add(t);
  return t;
}
const tileAt = k => { const [r, c] = rc(k); return G.grid[r][c]; };
function playable(r, c) {
  if (!inb(r, c)) return false;
  const k = G.cells[r][c]; return !k.hole && !k.crate;
}
function colorAt(r, c) {
  if (!inb(r, c)) return -1;
  const t = G.grid[r][c];
  return t && t.special !== 'p' ? t.color : -1;
}

function newBoard(map) {
  G.cells = []; G.grid = [];
  for (let r = 0; r < ROWS; r++) {
    const row = [], grow = [];
    for (let c = 0; c < COLS; c++) {
      const ch = map ? map[r][c] : '.';
      row.push({ hole: ch === '#', jelly: ch === 'j' ? 1 : ch === 'J' ? 2 : 0, crate: ch === 'c' ? 1 : ch === 'C' ? 2 : 0 });
      grow.push(null);
    }
    G.cells.push(row); G.grid.push(grow);
  }
  for (let tries = 0; tries < 300; tries++) {
    G.tiles.clear();
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      G.grid[r][c] = null;
      if (!playable(r, c)) continue;
      let col;
      do { col = rnd(NCOLORS); } while ((colorAt(r, c - 1) === col && colorAt(r, c - 2) === col) ||
                                       (colorAt(r - 1, c) === col && colorAt(r - 2, c) === col));
      G.grid[r][c] = makeTile(col, r, c);
    }
    if (findMove()) return;
  }
}

// ---------- match logic ----------
function findRuns() {
  const runs = [];
  for (let r = 0; r < ROWS; r++) {
    let c = 0;
    while (c < COLS) {
      const col = colorAt(r, c);
      if (col < 0) { c++; continue; }
      let e = c + 1; while (e < COLS && colorAt(r, e) === col) e++;
      if (e - c >= 3) { const cells = []; for (let i = c; i < e; i++) cells.push(key(r, i)); runs.push({ dir: 'h', cells }); }
      c = e;
    }
  }
  for (let c = 0; c < COLS; c++) {
    let r = 0;
    while (r < ROWS) {
      const col = colorAt(r, c);
      if (col < 0) { r++; continue; }
      let e = r + 1; while (e < ROWS && colorAt(e, c) === col) e++;
      if (e - r >= 3) { const cells = []; for (let i = r; i < e; i++) cells.push(key(i, c)); runs.push({ dir: 'v', cells }); }
      r = e;
    }
  }
  return runs;
}
function findGroups() {
  let groups = [];
  for (const run of findRuns()) {
    let merged = null;
    for (const g of groups) {
      if (!run.cells.some(k => g.set.has(k))) continue;
      if (!merged) { g.runs.push(run); run.cells.forEach(k => g.set.add(k)); merged = g; }
      else { g.runs.forEach(x => merged.runs.push(x)); g.set.forEach(k => merged.set.add(k)); g.dead = true; }
    }
    groups = groups.filter(g => !g.dead);
    if (!merged) groups.push({ runs: [run], set: new Set(run.cells) });
  }
  return groups;
}
function groupSpecial(g) {
  const maxLen = Math.max(...g.runs.map(r => r.cells.length));
  const hasH = g.runs.some(r => r.dir === 'h'), hasV = g.runs.some(r => r.dir === 'v');
  if (maxLen >= 5) return 'p';
  if (hasH && hasV) return 'b';
  if (maxLen === 4) return g.runs.find(r => r.cells.length === 4).dir;
  return null;
}
function spawnCell(g, kind, blocked) {
  const cand = [...g.set].filter(k => !tileAt(k).special && !blocked.has(k));
  if (!cand.length) return -1;
  if (G.lastSwap) for (const k of G.lastSwap) if (cand.includes(k)) return k;
  if (kind === 'b') {
    const hs = g.runs.filter(r => r.dir === 'h'), vs = g.runs.filter(r => r.dir === 'v');
    for (const h of hs) for (const k of h.cells) if (vs.some(v => v.cells.includes(k)) && cand.includes(k)) return k;
  }
  const longest = g.runs.reduce((a, b) => (b.cells.length > a.cells.length ? b : a));
  const mid = longest.cells[Math.floor(longest.cells.length / 2)];
  return cand.includes(mid) ? mid : cand[0];
}
function hasMatchAt(r, c) {
  const col = colorAt(r, c);
  if (col < 0) return false;
  let n = 1;
  for (let i = c - 1; colorAt(r, i) === col; i--) n++;
  for (let i = c + 1; colorAt(r, i) === col; i++) n++;
  if (n >= 3) return true;
  n = 1;
  for (let i = r - 1; colorAt(i, c) === col; i--) n++;
  for (let i = r + 1; colorAt(i, c) === col; i++) n++;
  return n >= 3;
}
function findMove() {
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const t = G.grid[r][c]; if (!t) continue;
    for (const [dr, dc] of [[0, 1], [1, 0]]) {
      const r2 = r + dr, c2 = c + dc;
      if (!inb(r2, c2)) continue;
      const u = G.grid[r2][c2]; if (!u) continue;
      if (t.special === 'p' || u.special === 'p' || (t.special && u.special)) return [key(r, c), key(r2, c2)];
      if (t.color === u.color) continue;
      G.grid[r][c] = u; G.grid[r2][c2] = t;
      const ok = hasMatchAt(r, c) || hasMatchAt(r2, c2);
      G.grid[r][c] = t; G.grid[r2][c2] = u;
      if (ok) return [key(r, c), key(r2, c2)];
    }
  }
  return null;
}
function mostCommonColor() {
  const n = Array(NCOLORS).fill(0);
  for (const row of G.grid) for (const t of row) if (t && t.special !== 'p') n[t.color]++;
  return n.indexOf(Math.max(...n));
}
function allKeys(pred) {
  const out = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (pred(r, c)) out.push(key(r, c));
  return out;
}

// Cells hit by a triggered special (adds its visual effect as a side effect).
function effectArea(t, r, c) {
  const fx = G.fx;
  switch (t.special) {
    case 'h': fx.beams.push({ dir: 'h', idx: r, t0: now(), w: 1 }); sfx.special(); return allKeys(rr => rr === r);
    case 'v': fx.beams.push({ dir: 'v', idx: c, t0: now(), w: 1 }); sfx.special(); return allKeys((rr, cc) => cc === c);
    case 'b': fx.rings.push({ x: c + 0.5, y: r + 0.5, rad: 1.6, t0: now() }); sfx.boom();
      return allKeys((rr, cc) => Math.abs(rr - r) <= 1 && Math.abs(cc - c) <= 1);
    case 'p': {
      const col = mostCommonColor();
      const ks = allKeys((rr, cc) => colorAt(rr, cc) === col);
      bolts(r, c, ks); sfx.special();
      return ks;
    }
  }
  return [];
}
function bolts(r, c, ks) {
  const t0 = now();
  for (const k of ks) { const [r2, c2] = rc(k); G.fx.bolts.push({ x1: c + 0.5, y1: r + 0.5, x2: c2 + 0.5, y2: r2 + 0.5, t0 }); }
}

// What happens when two tiles are swapped and at least one is a prism, or both are specials.
function comboPlan(A, B, ka, kb) {
  const sa = A.special, sb = B.special;
  if (!(sa === 'p' || sb === 'p' || (sa && sb))) return null;
  const [r, c] = rc(kb);
  const fx = G.fx, t0 = now();
  let area = [], triggered = new Set([ka, kb]), convert = null;
  if (sa === 'p' && sb === 'p') {
    area = allKeys(() => true);
    bolts(r, c, allKeys((rr, cc) => !!G.grid[rr][cc]));
    fx.rings.push({ x: c + 0.5, y: r + 0.5, rad: 9, t0 }); sfx.boom();
  } else if (sa === 'p' || sb === 'p') {
    const O = sa === 'p' ? B : A;
    const pk = sa === 'p' ? kb : ka;
    const [pr, pc] = rc(pk);
    area = allKeys((rr, cc) => colorAt(rr, cc) === O.color);
    bolts(pr, pc, area); sfx.special();
    if (O.special) {
      convert = { keys: area.filter(k => k !== (O === A ? kb : ka)), special: O.special };
      triggered = new Set([pk]); // converted gems and O fire their own effects
    }
  } else {
    const bombs = (sa === 'b') + (sb === 'b');
    if (bombs === 2) {
      area = allKeys((rr, cc) => Math.abs(rr - r) <= 2 && Math.abs(cc - c) <= 2);
      fx.rings.push({ x: c + 0.5, y: r + 0.5, rad: 2.8, t0 }); sfx.boom();
    } else if (bombs === 1) {
      area = allKeys((rr, cc) => Math.abs(rr - r) <= 1 || Math.abs(cc - c) <= 1);
      for (let d = -1; d <= 1; d++) { fx.beams.push({ dir: 'h', idx: r + d, t0, w: 1 }); fx.beams.push({ dir: 'v', idx: c + d, t0, w: 1 }); }
      sfx.boom(); sfx.special();
    } else {
      area = allKeys((rr, cc) => rr === r || cc === c);
      fx.beams.push({ dir: 'h', idx: r, t0, w: 1.3 }); fx.beams.push({ dir: 'v', idx: c, t0, w: 1.3 }); sfx.special();
    }
  }
  const clear = new Set(area.filter(k => tileAt(k)));
  clear.add(ka); clear.add(kb);
  return { clear, triggered, area, convert };
}

// ---------- turn resolution ----------
async function resolveStep(groups, pending, cascade) {
  const clear = new Set(pending ? pending.clear : []);
  const triggered = new Set(pending ? pending.triggered : []);
  const blocked = new Set(clear);
  const protect = new Map();
  for (const g of groups) {
    const sp = G.power ? groupSpecial(g) : null;
    let sk = -1;
    if (sp) { sk = spawnCell(g, sp, blocked); if (sk >= 0 && !protect.has(sk)) protect.set(sk, sp); else sk = -1; }
    for (const k of g.set) if (k !== sk) clear.add(k);
  }
  for (const k of protect.keys()) clear.delete(k);

  const crateHits = new Set();
  const hitArea = ek => {
    const [er, ec] = rc(ek), cl = G.cells[er][ec];
    if (cl.hole) return false;
    if (cl.crate) { crateHits.add(ek); return false; }
    return true;
  };
  if (pending) for (const ek of pending.area) hitArea(ek);

  const queue = [...clear];
  while (queue.length) {
    const k = queue.pop(), [r, c] = rc(k), t = G.grid[r][c];
    if (!t || !t.special || triggered.has(k)) continue;
    triggered.add(k);
    for (const ek of effectArea(t, r, c)) {
      if (!hitArea(ek) || clear.has(ek) || protect.has(ek) || !tileAt(ek)) continue;
      clear.add(ek); queue.push(ek);
    }
  }
  // Clearing next to a crate damages it.
  for (const k of clear) {
    const [r, c] = rc(k);
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const r2 = r + dr, c2 = c + dc;
      if (inb(r2, c2) && G.cells[r2][c2].crate) crateHits.add(key(r2, c2));
    }
  }

  // Scoring and goal tracking.
  const mult = cascade * (G.mode === 'classic' ? G.clevel : 1);
  let pts = 0, sx = 0, sy = 0;
  for (const k of clear) {
    const [r, c] = rc(k), t = G.grid[r][c], cl = G.cells[r][c];
    pts += PTS_PER_GEM; sx += c; sy += r;
    if (t.special !== 'p') G.collected[t.color]++;
    if (cl.jelly > 0) { cl.jelly--; G.jellyCleared++; }
  }
  pts += triggered.size * 60 + protect.size * 40;
  pts *= mult;
  if (clear.size) G.fx.texts.push({ x: sx / clear.size + 0.5, y: sy / clear.size + 0.5, text: '+' + pts, t0: now(), big: cascade > 1 });
  addScore(pts);

  for (const k of crateHits) {
    const [r, c] = rc(k), cl = G.cells[r][c];
    cl.crate--;
    burst(c + 0.5, r + 0.5, '#c58a4a', 8);
    if (cl.crate === 0) G.cratesBroken++;
  }

  sfx.match(cascade);
  const anims = [];
  for (const k of clear) {
    const [r, c] = rc(k), t = G.grid[r][c];
    G.grid[r][c] = null;
    burst(c + 0.5, r + 0.5, t.special === 'p' ? '#ffffff' : PALETTE[t.color].base, 7);
    anims.push(tween(t, { scale: 0, alpha: 0 }, 200, EASE.inQuad).then(() => G.tiles.delete(t)));
  }
  for (const [k, sp] of protect) {
    const t = tileAt(k);
    t.special = sp; t.scale = 1.4;
    anims.push(tween(t, { scale: 1 }, 260, EASE.outBack));
  }
  if (protect.size) sfx.create();
  updateHud();
  await Promise.all(anims);
}

async function applyGravity() {
  const anims = [];
  for (let c = 0; c < COLS; c++) {
    const P = [];
    for (let r = 0; r < ROWS; r++) if (playable(r, c)) P.push(r);
    let write = P.length - 1;
    for (let i = P.length - 1; i >= 0; i--) {
      const r = P[i], t = G.grid[r][c];
      if (!t) continue;
      G.grid[r][c] = null;
      const tr = P[write--];
      G.grid[tr][c] = t;
      if (t.y !== tr) anims.push(fall(t, tr));
    }
    let n = 0;
    for (let i = write; i >= 0; i--) {
      const tr = P[i], t = makeTile(rnd(NCOLORS), tr, c);
      t.y = -1 - n++;
      G.grid[tr][c] = t;
      anims.push(fall(t, tr));
    }
  }
  await Promise.all(anims);
}
function fall(t, tr, delay = 0) {
  const dist = Math.abs(tr - t.y);
  return tween(t, { y: tr }, 90 * Math.sqrt(dist) + 70, EASE.inQuad, delay);
}

async function settle(pending) {
  let cascade = 0;
  while (true) {
    const groups = findGroups();
    if (!pending && !groups.length) break;
    cascade++;
    await resolveStep(groups, pending, cascade);
    pending = null;
    G.lastSwap = null;
    await applyGravity();
  }
  if (cascade >= 3) banner(t(['', '', '', 'nice', 'great', 'amazing'][cascade] || 'incredible'), 700);
}

async function trySwap(ka, kb) {
  if (G.busy || G.over) return;
  const A = tileAt(ka), B = tileAt(kb);
  if (!A || !B) return;
  G.busy = true; G.selected = -1; G.hint = null; G.lastAction = now();
  const [ra, ca] = rc(ka), [rb, cb] = rc(kb);
  sfx.swap();
  await Promise.all([tween(A, { x: cb, y: rb }, 150), tween(B, { x: ca, y: ra }, 150)]);
  G.grid[rb][cb] = A; G.grid[ra][ca] = B;
  const isCombo = A.special === 'p' || B.special === 'p' || (A.special && B.special);
  if (!isCombo && !hasMatchAt(ra, ca) && !hasMatchAt(rb, cb)) {
    sfx.bad();
    await Promise.all([tween(A, { x: ca, y: ra }, 150), tween(B, { x: cb, y: rb }, 150)]);
    G.grid[ra][ca] = A; G.grid[rb][cb] = B;
    G.busy = false;
    return;
  }
  if (G.mode === 'puzzle') G.moves--;
  updateHud();
  G.lastSwap = [kb, ka];
  const combo = isCombo ? comboPlan(A, B, ka, kb) : null;
  if (combo && combo.convert) {
    for (const k of combo.convert.keys) {
      const t = tileAt(k);
      t.special = combo.convert.special === 'b' ? 'b' : (Math.random() < 0.5 ? 'h' : 'v');
      t.scale = 1.35; tween(t, { scale: 1 }, 260, EASE.outBack);
    }
    sfx.create();
    await sleep(480);
  }
  await settle(combo);
  while (G.needBonus) await levelBonus();
  await afterTurn();
  G.busy = false;
  G.lastAction = now();
}

async function afterTurn() {
  if (G.mode === 'puzzle') {
    if (goalsDone()) return win();
    if (G.moves <= 0) return lose();
  }
  if (G.mode === 'classic' && G.timeLeft === 0) return classicOver(true);
  if (!findMove()) {
    if (G.mode === 'classic' && !G.timeLimit) return classicOver();
    await shuffle();
  }
}

async function shuffle() {
  await banner(t('shuffling'), 800);
  const keys = [], tiles = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (G.grid[r][c]) { keys.push(key(r, c)); tiles.push(G.grid[r][c]); }
  for (let tries = 0; tries < 400; tries++) {
    for (let i = tiles.length - 1; i > 0; i--) { const j = rnd(i + 1); [tiles[i], tiles[j]] = [tiles[j], tiles[i]]; }
    if (tries > 150) for (const t of tiles) if (!t.special) t.color = rnd(NCOLORS);
    keys.forEach((k, i) => { const [r, c] = rc(k); G.grid[r][c] = tiles[i]; });
    if (!findGroups().length && findMove()) break;
  }
  await Promise.all(keys.map((k, i) => { const [r, c] = rc(k); return tween(tiles[i], { x: c, y: r }, 450, EASE.outQuad); }));
}

// ---------- modes ----------
// Points per gem scale with the level too, so 1500 * l alone would need the
// same ~75 gems every level. The extra factor makes each level need ~10% more.
const classicTarget = l => Math.round(1500 * l * (1 + 0.1 * (l - 1)));
function addScore(pts) {
  G.score += pts;
  if (G.mode !== 'classic') return;
  G.cprog += pts;
  if (G.bonusMode) {
    // Bar stays full until the board settles; trySwap then runs levelBonus().
    if (G.cprog >= classicTarget(G.clevel)) { G.cprog = classicTarget(G.clevel); G.needBonus = true; }
    return;
  }
  while (G.cprog >= classicTarget(G.clevel)) {
    G.cprog -= classicTarget(G.clevel);
    G.clevel++;
    banner(t('levelUp', { n: G.clevel }), 1000);
    sfx.win();
  }
}
function goalProgress(g) {
  switch (g.type) {
    case 'score': return G.score;
    case 'collect': return G.collected[g.color];
    case 'jelly': return G.jellyCleared;
    case 'crates': return G.cratesBroken;
  }
}
const goalsDone = () => G.goals.every(g => goalProgress(g) >= g.n);

async function win() {
  G.over = true;
  sfx.win();
  await banner(t('levelComplete'), 1100);
  while (G.moves > 0) {
    G.moves--;
    G.score += BONUS_PER_MOVE;
    const tiles = [...G.tiles];
    const t = tiles[rnd(tiles.length)];
    if (t) { burst(t.x + 0.5, t.y + 0.5, '#ffe45c', 10); G.fx.texts.push({ x: t.x + 0.5, y: t.y + 0.5, text: '+' + BONUS_PER_MOVE, t0: now() }); }
    sfx.tick(); updateHud();
    await sleep(110);
  }
  const L = LEVELS[G.levelIdx];
  const stars = 1 + (G.score >= L.stars[1]) + (G.score >= L.stars[2]);
  store.d.stars[G.levelIdx] = Math.max(store.d.stars[G.levelIdx] || 0, stars);
  store.save();
  const hasNext = G.levelIdx + 1 < LEVELS.length;
  const idx = G.levelIdx;
  modal(t('levelNComplete', { n: idx + 1 }), starHtml(stars) + `<p>${t('scoreLine', { s: G.score.toLocaleString() })}</p>`, [
    [t('levels'), () => showLevels()],
    [t('replay'), () => startGame('puzzle', idx)],
    ...(hasNext ? [[t('next'), () => startGame('puzzle', idx + 1), true]] : []),
  ]);
}
async function lose() {
  G.over = true;
  sfx.lose();
  await banner(t('outOfMoves'), 1000);
  const idx = G.levelIdx;
  const left = G.goals.filter(g => goalProgress(g) < g.n).map(goalLabel).join(t('listSep'));
  modal(t('outOfMoves'), `<p>${t('stillNeeded', { list: left })}</p>`, [
    [t('levels'), () => showLevels()],
    [t('tryAgain'), () => startGame('puzzle', idx), true],
  ]);
}
const variantKey = o => (o.power ? 'p' : 'o') + o.timer + (o.bonus ? 'b' : '');
function variantName(o) {
  return [t('vClassic'), o.power ? '' : t('vOriginal'), o.bonus ? t('vBonus') : '', o.timer ? t('min', { n: o.timer / 60 }) : ''].filter(Boolean).join(' · ');
}

// Level-up bonus (from the original SWF's doBonus): when the bar fills, award
// 10 + levels-completed (max 32) explosions on distinct random gems, one at a
// time, plus points up front; then advance the level and refill. The clock is
// paused while it plays.
async function levelBonus() {
  G.needBonus = false; G.paused = true;
  const n = Math.min(32, 10 + G.clevel - 1);
  const pts = n * PTS_PER_GEM * G.clevel;
  G.score += pts;
  sfx.win();
  banner(t('bonus'), 900);
  G.fx.texts.push({ x: COLS / 2, y: ROWS / 2, text: '+' + pts.toLocaleString(), t0: now(), big: true });
  updateHud();
  const keys = allKeys((r, c) => !!G.grid[r][c]);
  for (let i = keys.length - 1; i > 0; i--) { const j = rnd(i + 1); [keys[i], keys[j]] = [keys[j], keys[i]]; }
  const anims = [];
  for (const k of keys.slice(0, n)) {
    const [r, c] = rc(k), t = G.grid[r][c];
    G.grid[r][c] = null;
    burst(c + 0.5, r + 0.5, t.special === 'p' ? '#ffffff' : PALETTE[t.color].base, 10);
    G.fx.rings.push({ x: c + 0.5, y: r + 0.5, rad: 0.9, t0: now() });
    sfx.pop();
    t.scale = 1.5;
    anims.push(tween(t, { scale: 0, alpha: 0 }, 260, EASE.inQuad).then(() => G.tiles.delete(t)));
    await sleep(150);
  }
  await Promise.all(anims);
  G.clevel++; G.cprog = 0;
  banner(t('levelUp', { n: G.clevel }), 1000);
  updateHud();
  G.lastSwap = null;
  await applyGravity();
  await settle(null);
  G.paused = false;
}
async function classicOver(timeUp = false) {
  G.over = true;
  G.selected = -1; G.hint = null;
  sfx.lose();
  await banner(timeUp ? t('timeUp') : t('noMoreMoves'), 1200);
  const best = store.d.bests[G.variant] || 0;
  const isBest = G.score > best;
  if (isBest) { store.d.bests[G.variant] = G.score; store.save(); }
  modal(timeUp ? t('timeUpTitle') : t('gameOver'), `<p>${t('scoreLevelLine', { s: G.score.toLocaleString(), l: G.clevel })}</p>` +
    `<p>${isBest ? t('newBest') : t('best', { n: best.toLocaleString() })}</p>`, [
    [t('menu'), () => showMenu()],
    [t('playAgain'), () => startGame('classic'), true],
  ]);
}
function goalLabel(g) {
  const left = Math.max(0, g.n - goalProgress(g));
  switch (g.type) {
    case 'score': return t('goalPoints', { n: left.toLocaleString() });
    case 'collect': return t('goalCollect', { n: left, gem: t('gems')[g.color] });
    case 'jelly': return t('goalJelly', { n: left });
    case 'crates': return t('goalCrates', { n: left });
  }
}

function startGame(mode, levelIdx = 0) {
  tweens.length = 0;
  hideModal();
  G = {
    mode, levelIdx, score: 0, busy: true, over: false, selected: -1, drag: null, hint: null,
    lastAction: now(), lastSwap: null, clevel: 1, cprog: 0, moves: 0, goals: [],
    collected: Array(NCOLORS).fill(0), jellyCleared: 0, cratesBroken: 0,
    tiles: new Set(), fx: { beams: [], rings: [], bolts: [], parts: [], texts: [] },
    power: true, timeLimit: 0, timeLeft: null, started: false, variant: null,
    bonusMode: false, needBonus: false, paused: false,
  };
  if (mode === 'classic') {
    const o = store.d.opts;
    G.power = !!o.power; G.bonusMode = !!o.bonus; G.variant = variantKey(o);
    if (o.timer) { G.timeLimit = o.timer * 1000; G.timeLeft = G.timeLimit; }
  }
  const L = mode === 'puzzle' ? LEVELS[levelIdx] : null;
  newBoard(L ? L.map : null);
  if (L) {
    G.moves = L.moves;
    let jelly = 0, crates = 0;
    for (const row of G.cells) for (const cl of row) { jelly += cl.jelly; crates += cl.crate ? 1 : 0; }
    G.goals = L.goals.map(g => ({ ...g, n: g.type === 'jelly' ? jelly : g.type === 'crates' ? crates : g.n }));
  }
  $('#gameTitle').textContent = L ? t('puzzleTitle', { n: levelIdx + 1, name: t('levelNames')[levelIdx] }) : variantName(store.d.opts);
  showScreen('game');
  buildHud();
  resize();
  // Drop the opening board in from above.
  const drops = [];
  for (const t of G.tiles) { const tr = t.y; t.y = tr - ROWS - 1; drops.push(fall(t, tr, t.x * 35 + (ROWS - tr) * 15)); }
  Promise.all(drops).then(() => { G.busy = false; G.started = true; G.lastAction = now(); });
}

// ---------- HUD / screens ----------
function showScreen(id) {
  for (const s of document.querySelectorAll('.screen')) s.classList.toggle('hidden', s.id !== id);
}
function showMenu() {
  hideModal(); G = null; showScreen('menu');
  renderOpts();
}
function renderOpts() {
  const o = store.d.opts;
  for (const seg of document.querySelectorAll('.seg')) {
    for (const b of seg.querySelectorAll('button')) b.classList.toggle('on', Number(b.dataset.v) === o[seg.dataset.opt]);
  }
  $('#classicDesc').textContent = (o.timer ? t('descTimed', { n: o.timer / 60 }) : t('descEndless')) +
    (o.power ? '' : t('descNoPower')) + (o.bonus ? t('descBonus') : '');
  for (const b of document.querySelectorAll('.seg[data-opt="timer"] button')) if (+b.dataset.v) b.textContent = t('min', { n: b.dataset.v / 60 });
  const best = store.d.bests[variantKey(o)];
  $('#best').textContent = best ? t('bestFor', { v: variantName(o), n: best.toLocaleString() }) : '';
}
const fmtTime = ms => { const s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
function starHtml(n) {
  return `<div class="stars">${'★'.repeat(n)}<span class="e">${'★'.repeat(3 - n)}</span></div>`;
}
function showLevels() {
  hideModal(); G = null; showScreen('levels');
  const grid = $('#levelGrid'); grid.innerHTML = '';
  LEVELS.forEach((L, i) => {
    const b = document.createElement('button');
    b.className = 'lvl';
    const s = store.d.stars[i] || 0;
    b.disabled = i > 0 && !store.d.stars[i - 1];
    b.innerHTML = `${i + 1}<span class="st">${'★'.repeat(s)}<span class="e">${'★'.repeat(3 - s)}</span></span>`;
    b.title = t('levelNames')[i];
    b.onclick = () => startGame('puzzle', i);
    grid.appendChild(b);
  });
}
function buildHud() {
  const hud = $('#hud');
  if (G.mode === 'classic') {
    hud.innerHTML = `<div class="stat"><label>${t('score')}</label><b id="hScore">0</b></div>
      <div class="stat"><label>${t('level')}</label><b id="hLevel">1</b></div>
      ${G.timeLimit ? `<div class="stat"><label>${t('time')}</label><b id="hTime">${fmtTime(G.timeLeft)}</b></div>` : ''}
      <div class="bar"><i id="hBar"></i></div>`;
  } else {
    const L = LEVELS[G.levelIdx];
    hud.innerHTML = `<div class="stat"><label>${t('moves')}</label><b id="hMoves"></b></div>
      <div class="goals">${G.goals.map((g, i) => `<div class="goal" id="goal${i}"><canvas width="56" height="56"></canvas><span></span></div>`).join('')}</div>
      <div class="stat"><label>${t('score')}</label><b id="hScore">0</b></div>
      <div class="bar"><i id="hBar"></i>${L.stars.map((s, i) => `<span class="tick" id="tick${i}" style="left:${(s / L.stars[2]) * 100}%">★</span>`).join('')}</div>`;
  }
  updateHud();
}
function drawGoalIcons() {
  if (!G || G.mode !== 'puzzle') return;
  G.goals.forEach((g, i) => {
    const cv = document.querySelector(`#goal${i} canvas`); if (!cv) return;
    const x = cv.getContext('2d'); x.clearRect(0, 0, 56, 56);
    if (g.type === 'collect') x.drawImage(sprite(g.color, null), 0, 0, 56, 56);
    else if (g.type === 'jelly') drawJelly(x, 4, 4, 48, 2);
    else if (g.type === 'crates') drawCrate(x, 4, 4, 48, 1);
    else { x.font = '36px system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#ffd84d'; x.fillText('★', 28, 30); }
  });
}
function updateHud() {
  if (!G) return;
  const s = $('#hScore'); if (s) s.textContent = G.score.toLocaleString();
  if (G.mode === 'classic') {
    $('#hLevel').textContent = G.clevel;
    $('#hBar').style.width = Math.min(100, (G.cprog / classicTarget(G.clevel)) * 100) + '%';
  } else {
    const L = LEVELS[G.levelIdx];
    const m = $('#hMoves'); m.textContent = G.moves; m.classList.toggle('low', G.moves <= 5);
    G.goals.forEach((g, i) => {
      const el = $('#goal' + i); if (!el) return;
      const left = Math.max(0, g.n - goalProgress(g));
      el.classList.toggle('done', left === 0);
      el.querySelector('span').textContent = left === 0 ? '✓' : g.type === 'score' ? left.toLocaleString() : left;
    });
    $('#hBar').style.width = Math.min(100, (G.score / L.stars[2]) * 100) + '%';
    L.stars.forEach((st, i) => $('#tick' + i).classList.toggle('on', G.score >= st));
  }
}
let bannerTimer = 0;
function banner(text, ms = 900) {
  const el = $('#banner');
  el.textContent = text; el.classList.add('show');
  clearTimeout(bannerTimer);
  return new Promise(res => { bannerTimer = setTimeout(() => { el.classList.remove('show'); res(); }, ms); });
}
// dismiss: a tap outside the box closes it (info boxes).
function modal(title, html, actions, dismiss = false) {
  const m = $('#modal');
  m.dataset.dismiss = dismiss ? '1' : '';
  m.querySelector('h2').textContent = title;
  m.querySelector('.body').innerHTML = html;
  const box = m.querySelector('.actions'); box.innerHTML = '';
  for (const [label, fn, primary] of actions) {
    const b = document.createElement('button'); b.textContent = label;
    if (primary) b.className = 'primary';
    b.onclick = fn; box.appendChild(b);
  }
  m.classList.remove('hidden');
}
function hideModal() { $('#modal').classList.add('hidden'); }
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal' && e.target.dataset.dismiss) hideModal(); });

// Size the board canvas to fill #boardWrap (the space the layout leaves it). Returns its size.
let boardSize = 0;
function fitBoard() {
  const wrap = $('#boardWrap');
  const S = Math.floor(Math.max(120, Math.min(wrap.clientWidth, wrap.clientHeight)) / COLS) * COLS;
  const d = Math.min(2, window.devicePixelRatio || 1); // 3x phones gain little and cost fill rate
  if (S !== boardSize || d !== dpr) {
    boardSize = S; dpr = d;
    canvas.style.width = canvas.style.height = S + 'px';
    canvas.width = canvas.height = Math.round(S * dpr);
    cell = S / COLS;
    sprites.clear();
  }
  return S;
}
const onGameScreen = () => !!G && !$('#game').classList.contains('hidden');
// Stack the top bar and HUD above the board, or put them in a column beside it (#game.side),
// whichever gives the bigger board.
function pickLayout() {
  if (!onGameScreen()) return;
  const g = $('#game');
  g.classList.remove('side'); const stacked = fitBoard();
  g.classList.add('side'); const beside = fitBoard();
  if (beside <= stacked * 1.03) { g.classList.remove('side'); fitBoard(); }
}
function resize() {
  pickLayout();
  drawGoalIcons();
}
new ResizeObserver(() => { if (onGameScreen()) fitBoard(); }).observe($('#boardWrap'));

// ---------- effects ----------
function burst(x, y, color, n) {
  const t0 = now();
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = 1.5 + Math.random() * 3;
    G.fx.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.5, t0, life: 450 + Math.random() * 300, color, size: 0.05 + Math.random() * 0.07 });
  }
}

// ---------- draw loop ----------
function draw(t) {
  if (!G) return;
  const S = cell * COLS;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, S, S);

  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const cl = G.cells[r][c];
    if (cl.hole) continue;
    ctx.beginPath(); rrect(ctx, c * cell + 1, r * cell + 1, cell - 2, cell - 2, cell * 0.14);
    ctx.fillStyle = (r + c) % 2 ? 'rgba(255,255,255,.07)' : 'rgba(255,255,255,.035)'; ctx.fill();
    if (cl.jelly) drawJelly(ctx, c * cell, r * cell, cell, cl.jelly);
  }

  // hint glow
  if (G.hint) {
    const p = (t - G.hint.t0) / 1000;
    if (p > 3) { G.hint = null; G.lastAction = t; }
    else for (const k of G.hint.keys) {
      const [r, c] = rc(k);
      ctx.beginPath(); rrect(ctx, c * cell + 2, r * cell + 2, cell - 4, cell - 4, cell * 0.16);
      ctx.strokeStyle = `rgba(255,255,255,${0.35 + 0.35 * Math.sin(p * 8)})`; ctx.lineWidth = 3; ctx.stroke();
    }
  }
  if (G.selected >= 0) {
    const [r, c] = rc(G.selected);
    ctx.beginPath(); rrect(ctx, c * cell + 2, r * cell + 2, cell - 4, cell - 4, cell * 0.16);
    ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 2.5; ctx.stroke();
  }

  for (const tile of G.tiles) {
    const bob = G.selected >= 0 && tileAt(G.selected) === tile ? 1 + 0.06 * Math.sin(t / 110) : 1;
    const sz = cell * tile.scale * bob;
    const cx = (tile.x + 0.5) * cell, cy = (tile.y + 0.5) * cell;
    if (cy < -cell) continue;
    ctx.globalAlpha = Math.max(0, tile.alpha);
    if (tile.special === 'b') {
      ctx.beginPath(); ctx.arc(cx, cy, cell * 0.44 * tile.scale, 0, Math.PI * 2);
      ctx.strokeStyle = PALETTE[tile.color].light; ctx.globalAlpha *= 0.45 + 0.35 * Math.sin(t / 180);
      ctx.lineWidth = cell * 0.06; ctx.stroke();
      ctx.globalAlpha = Math.max(0, tile.alpha);
    }
    if (tile.special === 'p') {
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(t / 900);
      ctx.drawImage(sprite(0, 'p'), -sz / 2, -sz / 2, sz, sz); ctx.restore();
    } else {
      ctx.drawImage(sprite(tile.color, tile.special), cx - sz / 2, cy - sz / 2, sz, sz);
    }
  }
  ctx.globalAlpha = 1;

  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const cl = G.cells[r][c];
    if (cl.crate) drawCrate(ctx, c * cell, r * cell, cell, cl.crate);
  }

  drawFx(t);
}
function drawFx(t) {
  const fx = G.fx, S = cell * COLS;
  fx.beams = fx.beams.filter(b => {
    const p = (t - b.t0) / 380; if (p >= 1) return false;
    const w = cell * 0.7 * b.w * (1 - p);
    ctx.globalAlpha = 1 - p; ctx.fillStyle = '#fff';
    if (b.dir === 'h') ctx.fillRect(0, (b.idx + 0.5) * cell - w / 2, S, w);
    else ctx.fillRect((b.idx + 0.5) * cell - w / 2, 0, w, S);
    return true;
  });
  fx.rings = fx.rings.filter(g => {
    const p = (t - g.t0) / 450; if (p >= 1) return false;
    ctx.globalAlpha = 1 - p; ctx.beginPath();
    ctx.arc(g.x * cell, g.y * cell, cell * (0.4 + g.rad * p), 0, Math.PI * 2);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = cell * 0.25 * (1 - p); ctx.stroke();
    return true;
  });
  fx.bolts = fx.bolts.filter(b => {
    const p = (t - b.t0) / 500; if (p >= 1) return false;
    ctx.globalAlpha = 1 - p; ctx.beginPath();
    const steps = 6;
    for (let i = 0; i <= steps; i++) {
      const f = i / steps, j = i === 0 || i === steps ? 0 : (Math.random() - 0.5) * 0.35;
      const x = (b.x1 + (b.x2 - b.x1) * f + j) * cell, y = (b.y1 + (b.y2 - b.y1) * f + j) * cell;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.strokeStyle = '#e8f4ff'; ctx.lineWidth = 2; ctx.stroke();
    return true;
  });
  fx.parts = fx.parts.filter(q => {
    const age = t - q.t0, p = age / q.life; if (p >= 1) return false;
    const s = age / 1000;
    const x = q.x + q.vx * s, y = q.y + q.vy * s + 4 * s * s;
    ctx.globalAlpha = 1 - p; ctx.fillStyle = q.color;
    ctx.beginPath(); ctx.arc(x * cell, y * cell, q.size * cell * (1 - p * 0.5), 0, Math.PI * 2); ctx.fill();
    return true;
  });
  fx.texts = fx.texts.filter(q => {
    const p = (t - q.t0) / 900; if (p >= 1) return false;
    ctx.globalAlpha = p < 0.7 ? 1 : (1 - p) / 0.3;
    ctx.font = `800 ${cell * (q.big ? 0.48 : 0.36)}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(20,10,50,.8)';
    const y = (q.y - p * 0.8) * cell;
    ctx.strokeText(q.text, q.x * cell, y); ctx.fillStyle = q.big ? '#ffe45c' : '#fff'; ctx.fillText(q.text, q.x * cell, y);
    return true;
  });
  ctx.globalAlpha = 1;
}
let lastFrame = now();
function frame() {
  const t = now(); // same clock tweens are scheduled on (rAF's timestamp can lag it)
  const dt = Math.min(100, t - lastFrame); // clamp so a backgrounded tab doesn't eat the clock
  lastFrame = t;
  updateTweens(t);
  if (G && G.timeLimit && G.started && !G.over && !G.paused && G.timeLeft > 0) {
    G.timeLeft = Math.max(0, G.timeLeft - dt);
    const el = $('#hTime'), txt = fmtTime(G.timeLeft);
    if (el && el.textContent !== txt) {
      el.textContent = txt; el.classList.toggle('low', G.timeLeft <= 10000);
      if (G.timeLeft <= 5000 && G.timeLeft > 0) sfx.tick();
    }
    // Mid-cascade expiry is handled by afterTurn once the board settles.
    if (G.timeLeft === 0 && !G.busy) classicOver(true);
  }
  if (G && !G.busy && !G.over && !G.hint && t - G.lastAction > 9000) {
    const m = findMove(); if (m) G.hint = { keys: m, t0: t };
  }
  draw(t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ---------- input ----------
function cellFromEvent(e) {
  const b = canvas.getBoundingClientRect();
  const c = Math.floor((e.clientX - b.left) / (b.width / COLS)), r = Math.floor((e.clientY - b.top) / (b.height / ROWS));
  return inb(r, c) ? key(r, c) : -1;
}
const adjacent = (a, b) => { const [r1, c1] = rc(a), [r2, c2] = rc(b); return Math.abs(r1 - r2) + Math.abs(c1 - c2) === 1; };
canvas.addEventListener('pointerdown', e => {
  if (!G || G.busy || G.over) return;
  const k = cellFromEvent(e);
  if (k < 0 || !tileAt(k)) return;
  canvas.setPointerCapture(e.pointerId);
  G.lastAction = now();
  if (G.selected >= 0 && adjacent(G.selected, k)) { const s = G.selected; G.selected = -1; trySwap(s, k); return; }
  G.selected = G.selected === k ? -1 : k;
  G.drag = { k, x: e.clientX, y: e.clientY };
});
canvas.addEventListener('pointermove', e => {
  if (!G || !G.drag || G.busy) return;
  const dx = e.clientX - G.drag.x, dy = e.clientY - G.drag.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < cell * 0.4) return;
  const [r, c] = rc(G.drag.k);
  const [r2, c2] = Math.abs(dx) > Math.abs(dy) ? [r, c + Math.sign(dx)] : [r + Math.sign(dy), c];
  const from = G.drag.k; G.drag = null;
  if (inb(r2, c2) && G.grid[r2][c2]) { G.selected = -1; trySwap(from, key(r2, c2)); }
});
const endDrag = () => { if (G) G.drag = null; };
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);

document.addEventListener('click', e => {
  const optBtn = e.target.closest('.seg button');
  if (optBtn) {
    store.d.opts[optBtn.parentElement.dataset.opt] = Number(optBtn.dataset.v);
    store.save(); renderOpts();
    return;
  }
  const act = e.target.closest('[data-act]')?.dataset.act;
  if (act === 'classic') startGame('classic');
  else if (act === 'puzzle') showLevels();
  else if (act === 'menu') showMenu();
});
$('#backBtn').onclick = () => {
  if (!G || G.busy) return;
  G.mode === 'puzzle' ? showLevels() : showMenu();
};
$('#hintBtn').onclick = () => {
  if (!G || G.busy || G.over) return;
  const m = findMove(); if (m) G.hint = { keys: m, t0: now() };
};
const muteBtn = $('#muteBtn');
muteBtn.classList.toggle('off', sfx.muted);
muteBtn.onclick = () => { sfx.toggle(); muteBtn.classList.toggle('off', sfx.muted); };
window.addEventListener('resize', resize);
window.visualViewport?.addEventListener('resize', resize);
$('#langBtn').onclick = () => {
  lang = lang === 'en' ? 'zh-Hant' : 'en';
  try { localStorage.setItem('games-lang', lang); } catch {}
  applyStaticText(); renderOpts();
};
applyStaticText();

// Deep links: #classic, #levels, #level-N
const hash = location.hash.slice(1), lm = /^level-(\d+)$/.exec(hash);
if (hash === 'classic') startGame('classic');
else if (hash === 'levels') showLevels();
else if (lm && LEVELS[lm[1] - 1]) startGame('puzzle', lm[1] - 1);
else showMenu();
// Another page may have changed the language while this one sat in the back/forward cache.
window.addEventListener('pageshow', e => { try { if (e.persisted && localStorage.getItem('games-lang') && localStorage.getItem('games-lang') !== lang) location.reload(); } catch {} });
