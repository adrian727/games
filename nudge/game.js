'use strict';
// Nudge: the page. Rules live in logic.js (NudgeLogic); this file draws the board with DOM tiles,
// animates moves, reads swipes and keys, and keeps a game in progress per mode in localStorage.
const L = window.NudgeLogic;
const MOVE_MS = 110;

// Tile colours by tier. Glide: 2 is tier 0, 4 tier 1... Step: 3 is tier 0, 6 tier 1...; 1 and 2 have their own.
// Tile colours by size, in each of the Looks' tile sets (the first three are light, with dark numbers).
const TIER_SETS = {
  sunset: ['#fff4d6', '#ffe08a', '#ffc163', '#ff9f5a', '#ff7b6b', '#f45d8a', '#d95bb5', '#a66be0', '#7a7cf0', '#4f95f2', '#36b5d9', '#2fc7a6', '#59d36b'],
  ocean: ['#eaf6ff', '#cdeaff', '#a9dcff', '#5fb4f0', '#3a97e0', '#2a78cc', '#2f5fbf', '#4a4fb8', '#6543a8', '#2f8fa0', '#22a08a', '#1f8a5a', '#d9a441'],
  garden: ['#f6f8dc', '#e6f0a8', '#cfe47c', '#9fcf55', '#6fb84a', '#3f9e4a', '#2f8a5e', '#2a7a7e', '#c98a2e', '#d9663a', '#c84a4a', '#a8406e', '#7a4aa8'],
  bold: ['#ffffff', '#fff27a', '#ffd23f', '#ff8c1a', '#e8402a', '#c2185b', '#7b1fa2', '#3949ab', '#1e88e5', '#00897b', '#43a047', '#6d4c41', '#37474f'],
};
const TIER_NAMES = { sunset: ['Sunset', '日落'], ocean: ['Ocean', '海洋'], garden: ['Garden', '花園'], bold: ['Bold', '鮮明'] };
// ---------- looks (../looks.js): tile colours and background ----------
if (window.Looks) Looks.setup({ key: 'nudge-look', options: [
  { id: 'tiles', name: { en: 'Tiles', 'zh-Hant': '方塊' }, choices: Object.keys(TIER_SETS).map(id => ({ id,
    name: { en: TIER_NAMES[id][0], 'zh-Hant': TIER_NAMES[id][1] },
    swatch: `linear-gradient(90deg, ${TIER_SETS[id].slice(1, 9).join(', ')})` })) },
  { id: 'bg', name: { en: 'Background', 'zh-Hant': '背景' }, choices: [
      { id: 'plum', name: { en: 'Plum', 'zh-Hant': '梅紫' }, swatch: 'radial-gradient(circle at 50% 0%, #5a2c5e, #2a1534 55%, #140a1c)' },
      { id: 'navy', name: { en: 'Navy', 'zh-Hant': '深藍' }, swatch: 'radial-gradient(circle at 50% 0%, #22407a, #101f40 55%, #070f22)' },
      { id: 'charcoal', name: { en: 'Charcoal', 'zh-Hant': '炭灰' }, swatch: 'radial-gradient(circle at 50% 0%, #4a4f57, #26292d 55%, #121315)' },
      { id: 'forest', name: { en: 'Forest', 'zh-Hant': '森林' }, swatch: 'radial-gradient(circle at 50% 0%, #2f6a3e, #163a22 55%, #0a1d10)' }] },
], onChange: id => { if (id === 'tiles' && G) { drawBoard(); drawNext(); } } });
const tiers = () => TIER_SETS[window.Looks && Looks.get('tiles')] || TIER_SETS.sunset;
document.addEventListener('click', e => { if (e.target.closest('[data-looks]')) showModal(t('look'), Looks.panel(), [[t('ok'), () => {}, true]], true); });
const STEP_ONE = '#5fd3b4', STEP_TWO = '#b48cf2', TOP = '#20162e';
function tileColors(v, mode) {
  if (mode === 'step' && v === 1) return [STEP_ONE, '#0f3d33'];
  if (mode === 'step' && v === 2) return [STEP_TWO, '#2c1650'];
  const tier = mode === 'step' ? Math.log2(v / 3) : Math.log2(v) - 1;
  if (tier >= tiers().length) return [TOP, '#ffd75e'];
  return [tiers()[tier], tier <= 2 ? '#4a2440' : '#ffffff'];
}

// ---------- i18n ----------
const STRINGS = {
  en: {
    tagline: 'swipe, merge, grow', lang: '中文', allGames: 'All games', look: 'Look', howTo: 'How to play', howTitle: 'How to play', ok: 'Got it',
    step: 'Step', glide: 'Glide',
    stepDesc: 'Every tile moves one cell. 1 + 2 make 3; then match equals.',
    glideDesc: 'Tiles slide all the way. Match equals to double them.',
    best: 'Best', score: 'Score', next: 'Next', bestN: 'Best {n}', inProgress: 'game in progress',
    controls: 'Swipe, or use the arrow keys',
    noMoves: 'No more moves', scoreLine: 'Score <b>{s}</b>', bestLine: 'Best: {n}', newBest: 'New best score!',
    topLine: 'Biggest tile: <b>{t}</b>',
    playAgain: 'Play again', menu: 'Menu', newGame: 'New game?', newGameBody: 'The game in progress will be lost.',
    startNew: 'Start over', cancel: 'Cancel', reached: 'You made {t}!', reachedBody: 'Keep going for a bigger tile.',
    keepGoing: 'Keep going',
    howBody: `<p><b>Both modes:</b> swipe (or press an arrow key) to move every tile on the board. Matching tiles that meet merge into one. The game ends when no swipe can move anything.</p>
<p><b>Step:</b> each swipe moves every tile just <b>one cell</b>, if it can. A 1 and a 2 make 3; from 3 up, equal tiles merge (3+3=6, 6+6=12…). The new tile slides in from the edge you swiped away from, in a row that moved, and the box at the top shows what it will be. Bigger tiles are worth far more: your score is counted from the tiles on the board.</p>
<p><b>Glide:</b> tiles slide <b>as far as they can</b>. Equal tiles merge (2+2=4, 4+4=8…), and each merge adds to your score. A new 2 (sometimes a 4) appears in an empty cell after every move. Aim for 2048, then beyond.</p>
<p>Your game is saved as you play: leave and come back to it any time.</p>`,
  },
  'zh-Hant': {
    tagline: '滑動・合併・長大', lang: 'EN', allGames: '所有遊戲', look: '外觀', howTo: '玩法', howTitle: '玩法', ok: '知道了',
    step: '一步模式', glide: '滑行模式',
    stepDesc: '每次所有方塊只移動一格。1 + 2 = 3，之後相同的合併。',
    glideDesc: '方塊一直滑到盡頭，相同的合併翻倍。',
    best: '最高分', score: '得分', next: '下一個', bestN: '最高分 {n}', inProgress: '遊戲進行中',
    controls: '滑動或用方向鍵',
    noMoves: '無法再移動', scoreLine: '得分 <b>{s}</b>', bestLine: '最高分：{n}', newBest: '新紀錄！',
    topLine: '最大方塊：<b>{t}</b>',
    playAgain: '再玩一次', menu: '主選單', newGame: '開新遊戲？', newGameBody: '目前的遊戲會被放棄。',
    startNew: '重新開始', cancel: '取消', reached: '你砌出了 {t}！', reachedBody: '繼續挑戰更大的方塊吧。',
    keepGoing: '繼續',
    howBody: `<p><b>兩個模式：</b>滑動（或按方向鍵）移動整個棋盤上的方塊。相同的方塊相遇就會合併。沒有任何方向可以移動時遊戲結束。</p>
<p><b>一步模式：</b>每次滑動，每個方塊最多只移動<b>一格</b>。1 和 2 合成 3；3 或以上，相同的方塊才會合併（3+3=6、6+6=12…）。新方塊會從你滑走的另一邊、在有移動過的一行進場，上方的方格會預告下一個是甚麼。方塊越大分數越高：分數按棋盤上的方塊計算。</p>
<p><b>滑行模式：</b>方塊會<b>一直滑到盡頭</b>。相同的方塊合併（2+2=4、4+4=8…），每次合併都會加分。每次移動後會在空格出現一個新的 2（有時是 4）。目標是 2048，然後挑戰更高。</p>
<p>遊戲會自動儲存：隨時離開，回來再繼續。</p>`,
  },
};
function detectLang() {
  try { const q = new URLSearchParams(location.search).get('lang'); if (STRINGS[q]) return q; } catch {}
  // One language for the whole site (games-lang); older versions kept their own choice (nudge-lang).
  try { const s = localStorage.getItem('games-lang') || localStorage.getItem('nudge-lang'); if (STRINGS[s]) return s; } catch {}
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
const sleep = ms => new Promise(res => setTimeout(res, ms));
const fmt = n => n.toLocaleString('en-US');
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} },
};

// ---------- sound (WebAudio synth, no files) ----------
let actx = null, muted = store.get('nudge-muted') === '1';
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
function tone(freq, dur, type = 'sine', vol = .1, when = 0) {
  const a = audio(); if (!a) return;
  const t0 = a.currentTime + when, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
  o.connect(g).connect(a.destination); o.start(t0); o.stop(t0 + dur + .02);
}
const SFX = {
  move: () => tone(240, .05, 'triangle', .04),
  merge: tier => tone(330 * Math.pow(2, Math.min(tier, 14) * 2 / 12), .16, 'sine', .09),
  bump: () => tone(110, .07, 'square', .03),
  big: () => [0, 4, 7, 12].forEach((s, i) => tone(523 * Math.pow(2, s / 12), .25, 'triangle', .07, i * .07)),
  over: () => [7, 4, 0, -5].forEach((s, i) => tone(392 * Math.pow(2, s / 12), .3, 'triangle', .06, i * .13)),
};

// ---------- state ----------
const G = { mode: 'step', board: [], score: 0, next: null, deck: [], won: false, over: true, busy: false, moves: 0 };
let pid = 0, queued = []; // moves pressed during an animation, played in order (up to 3)
const mk = v => ({ id: ++pid, v });
const els = new Map(); // tile id -> element
const boardEl = $('#board');

const tier = (v, mode) => (mode === 'step' ? (v < 3 ? -1 : Math.log2(v / 3)) : Math.log2(v) - 1);
const shownScore = () => (G.mode === 'step' ? L.stepScore(G.board) : G.score);
const saveKey = mode => 'nudge-save-' + mode;
const bestKey = mode => 'nudge-best-' + mode;
const getBest = mode => +store.get(bestKey(mode)) || 0;

function save() {
  if (G.over) { store.del(saveKey(G.mode)); return; }
  store.set(saveKey(G.mode), JSON.stringify({
    board: G.board.map(x => (x ? x.v : 0)), score: G.score, next: G.next, deck: G.deck, won: G.won, moves: G.moves,
  }));
}
function load(mode) {
  try {
    const s = JSON.parse(store.get(saveKey(mode)));
    if (!s || !Array.isArray(s.board) || s.board.length !== 16) return null;
    return s;
  } catch { return null; }
}

// ---------- drawing ----------
const STEP_PCT = (21.25 + 3) / 21.25 * 100; // one cell, in % of a tile's own width
function place(el, r, c) { el.style.transform = `translate(${c * STEP_PCT}%, ${r * STEP_PCT}%)`; }
const placeCell = (el, k) => place(el, Math.floor(k / 4), k % 4);
function paint(face, v) {
  const [bg, fg] = tileColors(v, G.mode);
  face.style.background = bg; face.style.color = fg;
  const d = String(v).length;
  face.className = 'face' + (d >= 5 ? ' d5' : d === 4 ? ' d4' : d === 3 ? ' d3' : '');
  face.textContent = v;
}
function addTile(tile, k, anim) {
  const el = document.createElement('div'), face = document.createElement('div');
  el.className = 'tile'; el.appendChild(face);
  paint(face, tile.v);
  if (anim) face.classList.add(anim);
  el.style.transition = 'none';
  if (Array.isArray(k)) place(el, k[0], k[1]); else placeCell(el, k);
  boardEl.appendChild(el);
  els.set(tile.id, el);
  return el;
}
function removeTile(id) { const el = els.get(id); if (el) el.remove(); els.delete(id); }
function drawBoard() {
  for (const el of els.values()) el.remove();
  els.clear();
  G.board.forEach((x, k) => { if (x) addTile(x, k, 'appear'); });
}
function drawNext() {
  const box = $('#nextBox'), el = $('#next');
  box.classList.toggle('hidden', G.mode !== 'step');
  if (G.mode !== 'step' || !G.next) return;
  if (G.next.bonus) { el.style.background = tiers()[5]; el.style.color = '#fff'; el.textContent = '+'; return; }
  const [bg, fg] = tileColors(G.next.v, 'step');
  el.style.background = bg; el.style.color = fg; el.textContent = G.next.v;
}
function updateHud() {
  const s = shownScore();
  $('#score').textContent = fmt(s);
  $('#best').textContent = fmt(Math.max(getBest(G.mode), s));
  drawNext();
}
function fitBoard() {
  const w = $('#boardWrap');
  const side = Math.floor(Math.min(w.clientWidth, w.clientHeight));
  if (side > 0) boardEl.style.width = side + 'px';
  return side;
}
// Stack the top bar and HUD above the board, or put them in a column beside it (#game.side),
// whichever gives the bigger board.
function pickLayout() {
  if (!onGameScreen()) return;
  const g = $('#game');
  g.classList.remove('side'); const stacked = fitBoard();
  g.classList.add('side'); const beside = fitBoard();
  if (beside <= stacked * 1.03) { g.classList.remove('side'); fitBoard(); }
}
window.addEventListener('resize', pickLayout);

// ---------- game flow ----------
function newGame(mode) {
  Object.assign(G, { mode, board: new Array(16).fill(null), score: 0, next: null, deck: [], won: false, over: false, busy: false, moves: 0 });
  if (mode === 'step') {
    G.deck = L.newDeck(Math.random);
    const cells = L.shuffle([...Array(16).keys()], Math.random).slice(0, 9);
    for (const k of cells) G.board[k] = mk(L.drawNext(G, Math.random).v);
    G.next = L.drawNext(G, Math.random);
  } else {
    spawnGlide(); spawnGlide();
  }
}
function resume(mode) {
  const s = load(mode);
  if (!s) return false;
  Object.assign(G, { mode, board: s.board.map(v => (v ? mk(v) : null)), score: s.score || 0, next: s.next,
    deck: s.deck || [], won: !!s.won, over: false, busy: false, moves: s.moves || 0 });
  if (mode === 'step' && !G.next) G.next = L.drawNext(G, Math.random);
  if (!L.canMove(G.board, mode)) return false;
  return true;
}
function spawnGlide() {
  const empty = L.emptyCells(G.board);
  if (!empty.length) return null;
  const k = empty[rnd(empty.length)], tile = mk(Math.random() < .9 ? 2 : 4);
  G.board[k] = tile;
  return [k, tile];
}

async function doMove(dir) {
  if (G.over || !onGameScreen() || !$('#modal').classList.contains('hidden')) return;
  if (G.busy) { if (queued.length < 3) queued.push(dir); return; }
  const res = L.move(G.board, dir, G.mode, mk);
  if (!res.moved) {
    SFX.bump();
    boardEl.classList.remove('shake'); void boardEl.offsetWidth; boardEl.classList.add('shake');
    return;
  }
  G.busy = true;
  for (const el of els.values()) el.style.transition = '';
  for (const a of res.anims) { const el = els.get(a.id); if (el) placeCell(el, a.to); }

  // Step: the new tile slides in from outside the back edge of one of the lines that moved.
  if (G.mode === 'step') {
    const line = res.movedLines[rnd(res.movedLines.length)], k = L.backCell(dir, line);
    const tile = mk(G.next.v), r = Math.floor(k / 4), c = k % 4;
    const from = { left: [r, 4], right: [r, -1], up: [4, c], down: [-1, c] }[dir];
    const el = addTile(tile, from);
    void el.offsetWidth;
    el.style.transition = ''; placeCell(el, k);
    res.board[k] = tile;
  }
  SFX.move();
  await sleep(MOVE_MS);

  let top = -1;
  for (const m of res.merges) {
    for (const id of m.ids) removeTile(id);
    addTile(m.tile, m.cell, 'pop');
    top = Math.max(top, tier(m.tile.v, G.mode));
  }
  if (top >= 0) SFX.merge(top);
  G.board = res.board;
  G.moves++;
  if (G.mode === 'glide') {
    G.score += res.gained;
    const sp = spawnGlide();
    if (sp) addTile(sp[1], sp[0], 'appear');
  } else {
    G.next = L.drawNext(G, Math.random);
  }

  const max = L.maxTile(G.board);
  const s = shownScore();
  if (s > getBest(G.mode)) store.set(bestKey(G.mode), s);
  updateHud();
  if (!L.canMove(G.board, G.mode)) {
    G.busy = false; G.over = true; queued = []; save();
    await sleep(350);
    gameOver(max);
    return;
  }
  save();
  G.busy = false;
  if (G.mode === 'glide' && !G.won && max >= 2048) {
    G.won = true; save(); SFX.big(); queued = [];
    showModal(t('reached', { t: max }), `<p>${t('reachedBody')}</p>`, [[t('keepGoing'), () => {}, true]]);
    return;
  }
  if (queued.length) doMove(queued.shift());
}

function gameOver(max) {
  SFX.over();
  const s = shownScore(), best = getBest(G.mode);
  const body = `<p>${t('scoreLine', { s: fmt(s) })}</p><p>${t('topLine', { t: max })}</p>` +
    (s >= best && s > 0 ? `<p>${t('newBest')}</p>` : `<p>${t('bestLine', { n: fmt(best) })}</p>`);
  showModal(t('noMoves'), body, [[t('menu'), toMenu], [t('playAgain'), () => start(G.mode, true), true]]);
}

// ---------- screens ----------
const onGameScreen = () => !$('#game').classList.contains('hidden');
function show(id) {
  for (const s of document.querySelectorAll('.screen')) s.classList.toggle('hidden', s.id !== id);
}
function start(mode, fresh = false) {
  queued = [];
  hideModal();
  if (fresh || !resume(mode)) newGame(mode);
  save();
  $('#gameTitle').textContent = t(mode);
  if (location.hash !== '#' + mode) history.replaceState(null, '', '#' + mode);
  show('game');
  pickLayout();
  drawBoard();
  updateHud();
}
function toMenu() {
  if (!G.over) save();
  history.replaceState(null, '', location.pathname + location.search);
  renderMenu();
  show('menu');
}
function renderMenu() {
  for (const el of document.querySelectorAll('[data-desc]')) {
    const m = el.dataset.desc, b = getBest(m), extra = [];
    if (b) extra.push(`<b>${t('bestN', { n: fmt(b) })}</b>`);
    if (load(m)) extra.push(t('inProgress'));
    el.innerHTML = t(m + 'Desc') + (extra.length ? '<br>' + extra.join(' · ') : '');
  }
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
const hideModal = () => $('#modal').classList.add('hidden');

// ---------- input ----------
const KEYS = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  w: 'up', s: 'down', a: 'left', d: 'right', W: 'up', S: 'down', A: 'left', D: 'right' };
window.addEventListener('keydown', e => {
  if (!onGameScreen()) return;
  if (!$('#modal').classList.contains('hidden')) { if (e.key === 'Escape') hideModal(); return; }
  if (KEYS[e.key]) { e.preventDefault(); audio(); doMove(KEYS[e.key]); }
  else if (e.key === 'Escape') toMenu();
});
// Swipes (touch, pen or mouse drag) anywhere on the board area; fires once the finger has travelled far enough.
let swipe = null;
const wrap = $('#boardWrap');
wrap.addEventListener('pointerdown', e => { swipe = { x: e.clientX, y: e.clientY, id: e.pointerId, done: false }; audio(); });
wrap.addEventListener('pointermove', e => {
  if (!swipe || swipe.done || e.pointerId !== swipe.id) return;
  const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 28) return;
  swipe.done = true;
  doMove(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
});
const endSwipe = () => { swipe = null; };
wrap.addEventListener('pointerup', endSwipe);
wrap.addEventListener('pointercancel', endSwipe);

document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  audio();
  const act = b.dataset.act;
  if (act === 'menu') toMenu();
  else if (act === 'how') showModal(t('howTitle'), t('howBody'), [[t('ok'), () => {}, true]], true);
  else start(act);
});
$('#newBtn').onclick = () => {
  if (G.over || G.moves === 0) { start(G.mode, true); return; }
  showModal(t('newGame'), `<p>${t('newGameBody')}</p>`, [[t('cancel'), () => {}], [t('startNew'), () => start(G.mode, true), true]]);
};
$('#langBtn').onclick = () => {
  lang = lang === 'en' ? 'zh-Hant' : 'en';
  try { localStorage.setItem('games-lang', lang); } catch {};
  applyStaticText(); renderMenu();
};
$('#muteBtn').onclick = () => {
  muted = !muted; store.set('nudge-muted', muted ? '1' : '0');
  $('#muteBtn').classList.toggle('off', muted);
};
new ResizeObserver(() => { if (onGameScreen()) fitBoard(); }).observe(wrap);

// ---------- boot ----------
for (let k = 0; k < 16; k++) { const c = document.createElement('div'); c.className = 'cell'; placeCell(c, k); boardEl.appendChild(c); }
applyStaticText();
$('#muteBtn').classList.toggle('off', muted);
renderMenu();
const deep = location.hash.slice(1);
if (deep === 'step' || deep === 'glide') start(deep);
if (new URLSearchParams(location.search).has('debug')) window.NG = { G, doMove, start, L };
// Another page may have changed the language while this one sat in the back/forward cache.
window.addEventListener('pageshow', e => { try { if (e.persisted && localStorage.getItem('games-lang') && localStorage.getItem('games-lang') !== lang) location.reload(); } catch {} });
