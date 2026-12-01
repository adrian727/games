'use strict';
// Solitaire (Klondike): the page. Rules live in logic.js (Solitaire); card faces, text, sound and the
// modal in ../common/ui.js (CardUI). Tap a card to send it where it fits best, or drag it.
const K = window.Solitaire, U = window.CardUI, D = window.Deck;
const { $, t, store, SFX } = U;

U.i18n({
  en: {
    title: 'Solitaire', tagline: 'Klondike patience', continue: 'Continue', undo: 'Undo',
    drawLabel: 'Turn over', draw1: '1 card', draw3: '3 cards', passLabel: 'Times through the deck', passAny: 'No limit',
    optDesc: 'Turn {d} · {p}', optDraw1: '1 card', optDraw3: '3 cards', optAny: 'no limit through the deck', optN: '{n} times through the deck', optOne: 'once through the deck',
    stats: 'Games: {n} · won: {w}', moves: 'Moves {n}', pass: 'Deck {p}/{n}', moveN: '{n} moves',
    winTitle: 'You won!', winBody: '{m} moves in {time}.', stuckTitle: 'No more moves', stuckBody: 'Nothing else can be moved. Undo a few moves, or start a new game.',
    newQ: 'Start a new game?', newBody: 'The game in progress will count as lost.', startNew: 'Start over', menu: 'Menu',
    rulesBody: `<p><b>Goal:</b> move all 52 cards up to the four piles at the top right, one pile per suit, from A up to K.</p>
<p><b>Columns:</b> put a card on one that is <b>one higher and the other colour</b> (a red 7 on a black 8). You can move a whole run of face-up cards together. Only a <b>K</b> can go into an empty column. When you uncover a face-down card, it turns over.</p>
<p><b>Moving cards:</b> <b>tap</b> a card and it goes where it fits (to the top piles first), or <b>drag</b> it where you want it.</p>
<p><b>The deck</b> (top left): tap it to turn over 1 or 3 cards. When it’s empty, tap it to start again from the beginning, if the game’s limit allows. ↶ takes back a move.</p>
<p>When every card is face up, the rest is played for you. The game is saved as you play.</p>`,
  },
  'zh-Hant': {
    title: '接龍', tagline: '經典紙牌接龍', continue: '繼續遊戲', undo: '還原',
    drawLabel: '每次翻', draw1: '1 張', draw3: '3 張', passLabel: '牌堆可翻', passAny: '無限次',
    optDesc: '每次翻 {d}・{p}', optDraw1: '1 張', optDraw3: '3 張', optAny: '牌堆無限次', optN: '牌堆可翻 {n} 次', optOne: '牌堆只翻 1 次',
    stats: '已玩 {n} 局・勝 {w} 局', moves: '{n} 步', pass: '第 {p}/{n} 輪', moveN: '{n} 步',
    winTitle: '你贏了！', winBody: '用了 {m} 步，{time}。', stuckTitle: '沒有可走的牌', stuckBody: '已經沒有牌可以移動。可以還原幾步，或者開新一局。',
    newQ: '開新一局？', newBody: '目前這局會當作輸了。', startNew: '重新開始', menu: '主選單',
    rulesBody: `<p><b>目標：</b>把 52 張牌全部移到右上角的四疊，每種花色一疊，由 A 排到 K。</p>
<p><b>下面的牌列：</b>每張牌可以放在<b>大一點、顏色不同</b>的牌上（紅 7 放在黑 8 上）。一串翻開了的牌可以一起移動。空的牌列只可以放 <b>K</b>。蓋着的牌露出來時會自動翻開。</p>
<p><b>移動：</b><b>點一下</b>牌，它會自動移到合適的位置（先放上面的牌疊），或者把它<b>拖</b>到你想放的地方。</p>
<p><b>牌堆</b>（左上角）：點一下翻 1 張或 3 張。翻完後再點一下由頭再翻（如果次數未用完）。↶ 可以還原上一步。</p>
<p>所有牌都翻開後，餘下的會自動完成。遊戲會自動儲存。</p>`,
  },
});

// ---------- state ----------
let S = null;          // the game (see logic.js), plus S.time: seconds played
let opts = store.json('solitaire-opts') || { draw: 1, passes: 0 };
let finishing = false;
const SAVE = 'solitaire-save';
const stats = () => store.json('solitaire-stats') || { n: 0, w: 0 };
function save() {
  if (!S || K.won(S)) { store.del(SAVE); return; }
  store.setJson(SAVE, { ...S, undo: S.undo.slice(-40) });
}
function loadSave() { const s = store.json(SAVE); return s && s.cols && s.opts ? s : null; }
const fmtTime = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const optDesc = o => t('optDesc', { d: t(o.draw === 3 ? 'optDraw3' : 'optDraw1'), p: o.passes ? (o.passes === 1 ? t('optOne') : t('optN', { n: o.passes })) : t('optAny') });

// ---------- layout ----------
const board = $('#board');
let geo = null;
function fit() {
  const wrap = $('#boardWrap'), W = wrap.clientWidth, H = wrap.clientHeight;
  if (!W || !H) return 0;
  const cw = Math.max(20, Math.min(W / 7.84, H / 4.69)), ch = cw * 1.4, g = cw * 0.14;
  geo = { W, H, cw, ch, g, x0: (W - 7 * cw - 6 * g) / 2, ty: ch + g * 1.3 };
  board.style.setProperty('--cw', cw.toFixed(1) + 'px');
  if (S) render();
  return cw;
}
const colX = i => geo.x0 + i * (geo.cw + geo.g);

// ---------- drawing ----------
const els = [];       // one element per card, kept for the whole game so moves can slide
const slots = {};
function buildBoard() {
  board.innerHTML = '';
  const mk = (cls, key) => { const s = document.createElement('div'); s.className = 'slot ' + cls; s.dataset.slot = key; board.appendChild(s); slots[key] = s; };
  mk('stock', 'stock');
  for (let i = 0; i < 4; i++) mk('s' + i, 'f' + i);
  for (let i = 0; i < 7; i++) mk('', 'c' + i);
  for (let c = 0; c < 52; c++) { const e = document.createElement('i'); e.dataset.c = c; board.appendChild(e); els[c] = e; }
}
const place = (e, x, y) => { e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; };
const pos = [];       // where each card was last drawn: {x, y}
function render() {
  if (!geo || !S) return;
  const { cw, ch, g, ty, H } = geo;
  place(slots.stock, colX(0), 0);
  slots.stock.textContent = S.stock.length ? '' : K.canRecycle(S) ? '↻' : '✕';
  for (let i = 0; i < 4; i++) place(slots['f' + i], colX(3 + i), 0);
  for (let i = 0; i < 7; i++) place(slots['c' + i], colX(i), ty);
  const put = (c, x, y, z, up) => {
    const e = els[c];
    e.className = up ? `pc c${c}` : 'pc back';
    e.style.zIndex = z; place(e, x, y); pos[c] = { x, y };
  };
  S.stock.forEach((c, k) => put(c, colX(0), 0, k + 1, false));
  const fan = S.opts.draw === 3 ? Math.min(3, S.waste.length) : 1;
  S.waste.forEach((c, k) => {
    const j = k - (S.waste.length - fan);
    put(c, colX(1) + Math.max(0, j) * cw * 0.3, 0, 100 + k, true);
  });
  S.found.forEach((f, i) => f.forEach((c, k) => put(c, colX(3 + D.suit(c)), 0, 200 + k, true)));
  S.cols.forEach((col, i) => {
    const nd = col.filter(x => !x.up).length, nu = col.length - nd;
    let fd = ch * 0.13, fu = ch * 0.27;
    const room = H - ty - ch;
    if (nd * fd + Math.max(0, nu - 1) * fu > room) {
      fu = nu > 1 ? Math.max(ch * 0.13, (room - nd * fd) / (nu - 1)) : fu;
      if (nd * fd + Math.max(0, nu - 1) * fu > room) fd = Math.max(ch * 0.04, (room - Math.max(0, nu - 1) * fu) / Math.max(1, nd));
    }
    let y = ty;
    col.forEach((x, k) => { put(x.c, colX(i), y, 300 + k, x.up); y += x.up ? fu : fd; });
  });
  hud();
}
function hud() {
  const p = S.opts.passes ? `<span>${t('pass', { p: S.pass, n: S.opts.passes })}</span>` : '';
  $('#hud').innerHTML = `<span>${t('moves', { n: S.moves })}</span><span>${fmtTime(S.time || 0)}</span>${p}`;
  $('#title').textContent = optDesc(S.opts);
  $('#undoBtn').disabled = !S.undo.length || finishing;
}

// ---------- moves ----------
// Where card c is, as a "from" for logic.js, or null if it can't be picked up.
function fromFor(c) {
  if (S.waste.includes(c)) return { pile: 'waste' };
  for (let i = 0; i < 4; i++) if (S.found[i].at(-1) === c) return { pile: 'found', i };
  for (let i = 0; i < 7; i++) {
    const at = S.cols[i].findIndex(x => x.c === c);
    if (at >= 0) return S.cols[i][at].up ? { pile: 'col', i, at } : null;
  }
  return null;
}
function afterMove(sound = SFX.card) {
  sound();
  if (S.moves === 1 && !S.counted) { S.counted = true; const st = stats(); st.n++; store.setJson('solitaire-stats', st); }
  render(); save();
  if (K.won(S)) return won();
  if (K.canFinish(S)) return autoFinish();
  if (!K.anyMove(S)) U.showModal(t('stuckTitle'), `<p>${t('stuckBody')}</p>`, [[t('undo'), undo], [t('newGame'), () => newGame(), true]]);
}
function tryMove(from, to) {
  if (!K.move(S, from, to)) return false;
  afterMove();
  return true;
}
function shake(cs) {
  SFX.bad();
  for (const c of cs) { const e = els[c]; e.classList.remove('shake'); void e.offsetWidth; e.classList.add('shake'); }
}
function tapStock() {
  const r = K.stockTap(S);
  if (r) afterMove(r === 'draw' ? SFX.card : SFX.deal);
  else SFX.bad();
}
function tapCard(c) {
  if (S.stock.includes(c)) return tapStock();
  const from = fromFor(c);
  if (!from) return;
  const to = K.bestTarget(S, from);
  if (!to || !tryMove(from, to)) shake(K.cardsAt(S, from));
}
function undo() {
  if (finishing || !K.undo(S)) return;
  SFX.tap(); render(); save();
}
async function autoFinish() {
  finishing = true; hud();
  const my = S;
  while (S === my && K.canFinish(S)) {
    await U.wait(130);
    if (S !== my) break;
    K.finishStep(S); SFX.card(); render();
  }
  finishing = false;
  if (S === my) { save(); if (K.won(S)) won(); else hud(); }
}
function won() {
  const st = stats(); st.w++; store.setJson('solitaire-stats', st);
  store.del(SAVE);
  SFX.win();
  setTimeout(() => U.showModal(t('winTitle'), `<p>${t('winBody', { m: S.moves, time: fmtTime(S.time || 0) })}</p>`,
    [[t('menu'), toMenu], [t('newGame'), () => newGame(), true]]), 600);
}

// ---------- tapping and dragging ----------
let press = null; // { c | slot, x, y, from, cards, dragging }
board.addEventListener('pointerdown', e => {
  if (!S || finishing || press) return;
  const card = e.target.closest('.pc'), slot = e.target.closest('.slot');
  press = { x: e.clientX, y: e.clientY, id: e.pointerId };
  if (card) press.c = +card.dataset.c; else if (slot) press.slot = slot.dataset.slot; else { press = null; return; }
  U.audio();
  try { board.setPointerCapture(e.pointerId); } catch {}
});
board.addEventListener('pointermove', e => {
  if (!press || e.pointerId !== press.id || press.c == null) return;
  const dx = e.clientX - press.x, dy = e.clientY - press.y;
  if (!press.dragging) {
    if (Math.hypot(dx, dy) < 8) return;
    const from = fromFor(press.c);
    if (!from) return;
    press.from = from; press.cards = K.cardsAt(S, from); press.dragging = true;
    if (from.pile === 'waste' && press.c !== S.waste.at(-1)) press.c = S.waste.at(-1);
    press.cards.forEach((c, k) => { els[c].classList.add('drag'); els[c].style.zIndex = 1000 + k; });
  }
  for (const c of press.cards) place(els[c], pos[c].x + dx, pos[c].y + dy);
  const tgt = dropTarget(press, dx, dy);
  for (const k in slots) slots[k].classList.remove('drop');
  if (tgt && K.canMove(S, press.from, tgt)) {
    const k = tgt.pile === 'found' ? 'f' + D.suit(press.cards[0]) : 'c' + tgt.i;
    if (tgt.pile === 'found' || !S.cols[tgt.i].length) slots[k].classList.add('drop');
  }
});
function dropTarget(p, dx, dy) {
  const c = p.cards[0], x = pos[c].x + dx + geo.cw / 2, y = pos[c].y + dy + geo.ch / 2;
  if (y < geo.ty - geo.g * 0.3 && x > colX(3) - geo.g) return { pile: 'found' };
  const i = Math.floor((x - geo.x0 + geo.g / 2) / (geo.cw + geo.g));
  return i >= 0 && i < 7 ? { pile: 'col', i } : null;
}
function endPress(e, cancel) {
  if (!press || e.pointerId !== press.id) return;
  const p = press; press = null;
  for (const k in slots) slots[k].classList.remove('drop');
  if (p.dragging) {
    for (const c of p.cards) els[c].classList.remove('drag');
    const tgt = !cancel && dropTarget(p, e.clientX - p.x, e.clientY - p.y);
    if (!(tgt && tryMove(p.from, tgt))) render();
    return;
  }
  if (cancel) return;
  if (p.slot === 'stock') tapStock();
  else if (p.c != null) tapCard(p.c);
}
board.addEventListener('pointerup', e => endPress(e, false));
board.addEventListener('pointercancel', e => endPress(e, true));

// ---------- screens ----------
const pickLayout = U.layout(fit);
function show(id) {
  for (const s of document.querySelectorAll('.screen')) s.classList.toggle('hidden', s.id !== id);
  if (id === 'game') pickLayout();
}
function start(state) {
  S = state; finishing = false;
  U.hideModal();
  if (location.hash !== '#play') history.replaceState(null, '', '#play');
  show('game');
  render();
  if (K.canFinish(S)) autoFinish();
}
function newGame() {
  // A game you had started and leave unfinished counts as played (it was counted at its first move).
  start(K.newGame(opts));
  save();
  SFX.deal();
}
function toMenu() {
  if (S) save();
  S = null;
  U.hideModal();
  history.replaceState(null, '', location.pathname + location.search);
  renderMenu();
  show('menu');
}
function renderMenu() {
  const g = loadSave();
  $('#continueBtn').classList.toggle('hidden', !g);
  if (g) $('#continueDesc').textContent = `${optDesc(g.opts)} · ${t('moveN', { n: g.moves })}`;
  for (const b of document.querySelectorAll('[data-draw]')) b.classList.toggle('on', +b.dataset.draw === opts.draw);
  for (const b of document.querySelectorAll('[data-passes]')) b.classList.toggle('on', +b.dataset.passes === opts.passes);
  $('#newDesc').textContent = optDesc(opts);
  const st = stats();
  $('#stats').textContent = st.n ? t('stats', st) : '';
}
setInterval(() => {
  if (S && !finishing && S.moves > 0 && !K.won(S) && !document.hidden && !$('#game').classList.contains('hidden') && !U.modalOpen()) {
    S.time = (S.time || 0) + 1; hud();
    if (S.time % 10 === 0) save();
  }
}, 1000);

// ---------- input ----------
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  U.audio();
  const act = b.dataset.act;
  if (act === 'menu') toMenu();
  else if (act === 'rules') U.info(t('rules'), t('rulesBody'));
  else if (act === 'undo') undo();
  else if (act === 'continue') { const g = loadSave(); if (g) start(g); }
  else if (act === 'new') {
    const g = loadSave();
    if (g && g.moves > 0) U.confirm(t('newQ'), t('newBody'), t('startNew'), newGame);
    else newGame();
  }
});
for (const b of document.querySelectorAll('[data-draw]')) b.onclick = () => { opts.draw = +b.dataset.draw; store.setJson('solitaire-opts', opts); SFX.tap(); renderMenu(); };
for (const b of document.querySelectorAll('[data-passes]')) b.onclick = () => { opts.passes = +b.dataset.passes; store.setJson('solitaire-opts', opts); SFX.tap(); renderMenu(); };
$('#langBtn').onclick = () => { U.toggleLang(); renderMenu(); };
U.setupMute($('#muteBtn'));
window.addEventListener('keydown', e => {
  if (U.modalOpen()) return;
  if (e.key === 'Escape' && S) toMenu();
  if ((e.ctrlKey || e.metaKey) && e.key === 'z' && S) { e.preventDefault(); undo(); }
});
window.addEventListener('pagehide', () => { if (S) save(); });

// ---------- boot ----------
buildBoard();
U.applyText();
renderMenu();
if (location.hash === '#play') { const g = loadSave(); if (g) start(g); else history.replaceState(null, '', location.pathname + location.search); }
// ?debug exposes window.SOL; &deal=N starts a seeded game (for screenshots).
const Q = new URLSearchParams(location.search);
if (Q.has('debug')) {
  window.SOL = { get S() { return S; }, K, render };
  if (Q.get('deal')) { start(K.newGame(opts, D.rng(+Q.get('deal')))); for (let i = 0; i < (+Q.get('taps') || 0); i++) K.stockTap(S); render(); }
}
