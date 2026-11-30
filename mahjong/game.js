'use strict';
// Mahjong (Hong Kong rules): the page. Rules, the flow of a hand and the computer players live in
// logic.js (MahjongLogic); this file draws the table, asks you what to do, and saves the game.
const L = window.MahjongLogic;
const CPU_MS = 750;   // a computer player's turn
const CALL_MS = 1000; // after a pung / kong / chow call

// ---------- i18n ----------
const STRINGS = {
  en: {
    title: 'Mahjong', tagline: 'Hong Kong rules · you and 3 computer players', lang: '中文',
    continue: 'Continue', east: 'One round', eastDesc: 'East round only: four hands or more',
    full: 'Full game', fullDesc: 'Four rounds: East, South, West, North',
    level: 'Computer players:', easy: 'Easy', normal: 'Normal', howTo: 'How to play', faanTable: 'Faan table', ok: 'Got it',
    stats: 'Games played: {n} · finished first: {w}',
    // Opponents' names: each new game picks three of these (same index in each language).
    you: 'You', pool: ['Ming', 'Fong', 'Keung', 'Chun', 'Wah', 'Ling', 'Kit', 'Mei', 'Fai', 'Sze', 'Wai', 'Yan', 'Ho', 'Kei', 'Shan', 'Lun'],
    winds: ['East', 'South', 'West', 'North'],
    roundTitle: '{w} round · hand {n}', roundOnly: '{w} round', handN: 'Hand {n}', left: '{n} tiles left', dealer: 'Dealer',
    yourTurn: 'Your turn: tap a tile twice to discard it', discardNow: 'Now discard a tile',
    tapAgain: 'Tap the tile again, or press Discard', waiting: '{name} is playing…',
    claimQ: '{name} discarded', robQ: '{name} is adding to a kong:',
    win: 'Win', selfWin: 'Win (self-drawn)', pung: 'Pung', kong: 'Kong', chow: 'Chow', pass: 'Pass', discard: 'Discard',
    call_pung: 'Pung!', call_kong: 'Kong!', call_chow: 'Chow!', call_win: 'Win!', call_self: 'Self-drawn!', call_flower: 'Flower',
    youWin: 'You win!', winsTitle: '{name} wins', selfDrawn: 'Self-drawn', fromLine: '{name} discarded the winning tile',
    robLine: 'Robbed {name}’s kong', drawTitle: 'Draw', drawBody: 'The tiles ran out with no winner. The dealer deals again.',
    faanN: '{n} faan', limitN: 'Limit hand: {n} faan', next: 'Next hand',
    gameOver: 'Game over', place: 'You came {p}.', places: ['first', 'second', 'third', 'fourth'], playAgain: 'Play again', menu: 'Menu',
    newGameQ: 'Start a new game?', newGameBody: 'The game in progress will be lost.', startNew: 'Start over', cancel: 'Cancel',
    limit: 'Limit', faanCol: 'Faan', payTitle: 'Points paid', payDiscard: 'By the discarder', paySelf: 'Each, if self-drawn',
    limitHands: 'Limit hands (10 faan)',
    howBody: `<p><b>Goal:</b> be first to make a complete hand of 14 tiles: <b>four sets and a pair</b>. A set is a <b>pung</b> (three alike), a <b>kong</b> (four alike) or a <b>chow</b> (three in a row in one suit). A winning hand must be worth at least <b>3 faan</b> (see the faan table): the Win button only appears when it is.</p>
<p><b>Your turn:</b> your new tile appears on the right of your hand. Tap a tile to pick it up, then tap it again (or press Discard) to throw it out.</p>
<p><b>Claiming:</b> when someone throws out a tile you can use, the game <b>stops and waits</b> for you. <b>Pung</b> and <b>Kong</b> work on anyone’s tile; <b>Chow</b> only on the tile of the player on your left. <b>Win</b> beats them all. Press <b>Pass</b> to let it go.</p>
<p><b>Flowers</b> are put aside and replaced for you. Your own flower and season (East 1, South 2, West 3, North 4) are 1 faan each; no flowers at all is also 1 faan.</p>
<p><b>Points:</b> whoever discards your winning tile pays the full amount; if you draw it yourself, each of the others pays half. 3 faan is 8 points; 10 faan is 128.</p>
<p>The dealer (gold circle) deals again after winning or a drawn hand. Press 💡 for suggestions. The game is saved as you play.</p>`,
    faan: {
      thirteenOrphans: 'Thirteen Orphans', nineGates: 'Nine Gates', allHonors: 'All Honours', allTerminals: 'All Terminals',
      greatWinds: 'Great Four Winds', fourConcealed: 'Four Concealed Pungs', fourKongs: 'Four Kongs',
      heavenly: 'Heavenly Hand (dealer wins on the deal)', earthly: 'Earthly Hand (win on the dealer’s first discard)',
      greatDragons: 'Great Three Dragons', pureFlush: 'Pure One Suit', smallWinds: 'Small Four Winds', smallDragons: 'Small Three Dragons',
      allPungs: 'All Pungs', halfFlush: 'Mixed One Suit', kongBloom: 'Win on a kong’s replacement tile',
      flowerSet: 'All four flowers', seasonSet: 'All four seasons', red: 'Red dragon pung', green: 'Green dragon pung', white: 'White dragon pung',
      dragon: 'Dragon pung (each)', seatWind: 'Your seat wind pung', roundWind: 'Round wind pung', concealed: 'Concealed hand (nothing claimed)',
      selfDrawn: 'Self-drawn', noFlowers: 'No flowers', ownFlower: 'Own flower or season', ownFlowerEach: 'Own flower or season (each)',
      allChows: 'All chows', mixedTerminals: 'Only 1s, 9s and honours', lastTile: 'Win on the last tile', robKong: 'Robbing a kong', chicken: 'Chicken hand',
    },
  },
  'zh-Hant': {
    title: '香港麻雀', tagline: '港式規則・你對三位電腦玩家', lang: 'EN',
    continue: '繼續遊戲', east: '一圈', eastDesc: '只打東風圈，最少四局',
    full: '四圈', fullDesc: '東南西北，打足四圈',
    level: '電腦玩家：', easy: '容易', normal: '普通', howTo: '玩法', faanTable: '番數表', ok: '知道了',
    stats: '已玩 {n} 場・第一名 {w} 次',
    you: '你', pool: ['阿明', '阿芳', '阿強', '阿珍', '阿華', '阿玲', '阿傑', '阿美', '阿輝', '阿詩', '阿偉', '阿欣', '阿豪', '阿琪', '阿珊', '阿倫'],
    winds: ['東', '南', '西', '北'],
    roundTitle: '{w}風圈・第 {n} 局', roundOnly: '{w}風圈', handN: '第 {n} 局', left: '尚餘 {n} 張', dealer: '莊',
    yourTurn: '輪到你：點兩下打出一張牌', discardNow: '請打出一張牌',
    tapAgain: '再點一下，或按「打出」', waiting: '{name} 出牌中…',
    claimQ: '{name} 打出', robQ: '{name} 加槓：',
    win: '食糊', selfWin: '自摸', pung: '碰', kong: '槓', chow: '上', pass: '過', discard: '打出',
    call_pung: '碰！', call_kong: '槓！', call_chow: '上！', call_win: '食糊！', call_self: '自摸！', call_flower: '花',
    youWin: '你食糊！', winsTitle: '{name} 食糊', selfDrawn: '自摸', fromLine: '{name} 出銃',
    robLine: '搶 {name} 的槓', drawTitle: '流局', drawBody: '牌摸完了，沒有人食糊。莊家連莊。',
    faanN: '{n} 番', limitN: '爆棚：{n} 番', next: '下一局',
    gameOver: '遊戲結束', place: '你排第{p}。', places: ['一', '二', '三', '四'], playAgain: '再玩一次', menu: '主選單',
    newGameQ: '開新遊戲？', newGameBody: '目前的遊戲會被放棄。', startNew: '重新開始', cancel: '取消',
    limit: '爆棚', faanCol: '番', payTitle: '每番分數', payDiscard: '出銃者付', paySelf: '自摸每家付',
    limitHands: '爆棚（10 番）',
    howBody: `<p><b>目標：</b>最先砌成一副 14 張的牌：<b>四組加一對眼</b>。一組可以是<b>碰</b>（三張相同）、<b>槓</b>（四張相同）或<b>順子</b>（同一門三張相連）。食糊最少要有 <b>3 番</b>（見番數表）：夠番時才會出現「食糊」按鈕。</p>
<p><b>輪到你：</b>新摸的牌放在最右邊。點一下選牌，再點一下（或按「打出」）把它打出。</p>
<p><b>上碰槓：</b>有人打出你用得着的牌時，遊戲會<b>停下來等你</b>。<b>碰</b>和<b>槓</b>任何人的牌都可以；<b>上</b>只限上家（你左邊的玩家）的牌。<b>食糊</b>最優先。不要的話按<b>過</b>。</p>
<p><b>花牌</b>會自動放在一旁並補牌。正花（東 1、南 2、西 3、北 4）每隻 1 番；完全無花也有 1 番。</p>
<p><b>計分：</b>出銃者全付；自摸則其餘三家各付一半。3 番 8 分，10 番 128 分。</p>
<p>莊家（金色圓圈）食糊或流局都會連莊。按 💡 可以看提示。遊戲會自動儲存。</p>`,
    faan: {
      thirteenOrphans: '十三么', nineGates: '九子連環', allHonors: '字一色', allTerminals: '清么九',
      greatWinds: '大四喜', fourConcealed: '坎坎糊', fourKongs: '十八羅漢', heavenly: '天糊', earthly: '地糊',
      greatDragons: '大三元', pureFlush: '清一色', smallWinds: '小四喜', smallDragons: '小三元',
      allPungs: '對對糊', halfFlush: '混一色', kongBloom: '槓上開花',
      flowerSet: '一台花（梅蘭菊竹）', seasonSet: '一台花（春夏秋冬）', red: '紅中', green: '發財', white: '白板',
      dragon: '三元牌（每組）', seatWind: '門風', roundWind: '圈風', concealed: '門前清',
      selfDrawn: '自摸', noFlowers: '無花', ownFlower: '正花', ownFlowerEach: '正花（每隻）',
      allChows: '平糊', mixedTerminals: '混么九', lastTile: '海底撈月', robKong: '搶槓', chicken: '雞糊',
    },
  },
};
function detectLang() {
  try { const q = new URLSearchParams(location.search).get('lang'); if (STRINGS[q]) return q; } catch {}
  try { const s = localStorage.getItem('mahjong-lang'); if (STRINGS[s]) return s; } catch {}
  const nav = (typeof navigator !== 'undefined' && (navigator.languages || [navigator.language])) || [];
  return nav.some(l => /^zh-(hant|tw|hk|mo)/i.test(l)) ? 'zh-Hant' : 'en';
}
let lang = detectLang();
function t(k, vars) {
  let s = STRINGS[lang][k] ?? STRINGS.en[k];
  if (vars && typeof s === 'string') s = s.replace(/\{(\w+)\}/g, (_, v) => vars[v]);
  return s;
}
const faanName = k => STRINGS[lang].faan[k] || STRINGS.en.faan[k] || k;
// G.names: the pool indices of seats 1-3, picked per game (games saved before that use the first three).
const nameOf = s => s === 0 ? t('you') : t('pool')[((G && G.names) || [0, 1, 2])[s - 1]];
function pickNames() {
  const idx = STRINGS.en.pool.map((_, i) => i);
  for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
  return idx.slice(0, 3);
}
function applyStaticText() {
  document.documentElement.lang = lang === 'zh-Hant' ? 'zh-Hant' : 'en';
  document.title = t('title');
  for (const el of document.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
}

// ---------- utilities ----------
const $ = s => document.querySelector(s);
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} },
  del(k) { try { localStorage.removeItem(k); } catch {} },
};
const signed = n => (n > 0 ? '+' + n : String(n));
const sign = n => (n > 0 ? 'pos' : n < 0 ? 'neg' : '');

// ---------- tile faces (SVG, generated once) ----------
const FONT = "'PingFang TC','PingFang HK','Hiragino Sans CNS','Noto Sans CJK TC','Noto Sans TC','Microsoft JhengHei','Heiti TC',sans-serif";
const INK = '#18224a', RED = '#c8232b', GREEN = '#14804a', BLUE = '#1d52a8';
const text = (x, y, size, fill, s) =>
  `<text x="${x}" y="${y}" font-size="${size}" font-family="${FONT}" font-weight="700" fill="${fill}" text-anchor="middle" dominant-baseline="central">${s}</text>`;
const dot = ([x, y, r, col]) => col === 'big'
  ? `<circle cx="${x}" cy="${y}" r="${r}" fill="${GREEN}"/><circle cx="${x}" cy="${y}" r="${r * .78}" fill="#fbf7ea"/><circle cx="${x}" cy="${y}" r="${r * .6}" fill="${BLUE}"/><circle cx="${x}" cy="${y}" r="${r * .4}" fill="#fbf7ea"/><circle cx="${x}" cy="${y}" r="${r * .26}" fill="${RED}"/>`
  : `<circle cx="${x}" cy="${y}" r="${r}" fill="${col}"/><circle cx="${x}" cy="${y}" r="${r * .66}" fill="#fbf7ea"/><circle cx="${x}" cy="${y}" r="${r * .4}" fill="${col}"/>`;
const grid = (xs, ys, r, cols) => ys.flatMap((y, i) => xs.map(x => [x, y, r, typeof cols === 'string' ? cols : cols[i]]));
const DOTS = {
  1: [[30, 40, 19, 'big']],
  2: [[30, 21, 10, GREEN], [30, 59, 10, BLUE]],
  3: [[15, 16, 8.5, BLUE], [30, 40, 8.5, RED], [45, 64, 8.5, GREEN]],
  4: grid([18, 42], [22, 58], 9.5, [BLUE, GREEN]),
  5: [[16, 17, 8.5, BLUE], [44, 17, 8.5, GREEN], [30, 40, 8.5, RED], [16, 63, 8.5, GREEN], [44, 63, 8.5, BLUE]],
  6: grid([18, 42], [14, 40, 66], 8.5, [GREEN, RED, RED]),
  7: [[14, 11, 7, GREEN], [30, 21, 7, GREEN], [46, 31, 7, GREEN]].concat(grid([18, 42], [51, 69], 7.5, RED)),
  8: grid([18, 42], [11, 30, 50, 69], 7.6, BLUE),
  9: grid([13, 30, 47], [15, 40, 65], 7.6, [BLUE, RED, GREEN]),
};
const stick = ([x, y, h, col]) => {
  const dark = col === RED ? '#861a1f' : '#0b5530';
  return `<rect x="${x - 3.6}" y="${y - h / 2}" width="7.2" height="${h}" rx="3.6" fill="${col}"/>` +
    `<rect x="${x - 4.4}" y="${y - 1.1}" width="8.8" height="2.2" rx="1.1" fill="${dark}"/>` +
    `<rect x="${x - 1}" y="${y - h / 2 + 2}" width="2" height="${h - 4}" rx="1" fill="#fbf7ea" opacity=".35"/>`;
};
const sticks = (xs, ys, h, cols) => ys.flatMap((y, i) => xs.map((x, j) => [x, y, h, typeof cols === 'function' ? cols(i, j) : cols]));
const BAMBOO = {
  2: sticks([30], [23, 57], 26, GREEN),
  3: [[30, 22, 26, GREEN], [18, 58, 26, GREEN], [42, 58, 26, GREEN]],
  4: sticks([19, 41], [23, 57], 26, GREEN),
  5: sticks([15, 45], [22, 58], 24, GREEN).concat([[30, 40, 24, RED]]),
  6: sticks([15, 30, 45], [23, 57], 26, GREEN),
  7: [[30, 13, 20, RED]].concat(sticks([15, 30, 45], [40, 66], 21, GREEN)),
  8: sticks([12, 24, 36, 48], [23, 57], 26, GREEN),
  9: sticks([15, 30, 45], [14, 40, 66], 21, (i, j) => (j === 1 ? RED : GREEN)),
};
function faceSVG(k) {
  let s = '';
  if (k < 9) s = text(30, 23, 27, INK, '一二三四五六七八九'[k]) + text(30, 57, 31, RED, '萬');
  else if (k < 18) s = DOTS[k - 8].map(dot).join('');
  else if (k < 27) {
    s = k === 18
      ? `<circle cx="30" cy="15" r="7" fill="${RED}"/>` + stick([30, 47, 44, GREEN]).replace('width="7.2"', 'width="9"')
      : BAMBOO[k - 17].map(stick).join('');
  } else if (k < 31) s = text(30, 41, 44, INK, '東南西北'[k - 27]);
  else if (k === 31) s = text(30, 41, 46, RED, '中');
  else if (k === 32) s = text(30, 41, 46, GREEN, '發');
  else if (k === 33) s = `<rect x="12" y="13" width="36" height="54" rx="4" fill="none" stroke="${BLUE}" stroke-width="4"/><rect x="18" y="19" width="24" height="42" rx="2" fill="none" stroke="${BLUE}" stroke-width="1.6"/>`;
  else {
    const season = k >= 38, col = season ? '#1f6fb2' : '#b5306e';
    s = text(12, 13, 15, col, L.flowerNum(k)) + text(32, 46, 32, col, (season ? '春夏秋冬' : '梅蘭菊竹')[(k - 34) % 4]) +
      `<path d="M8 72 q10 -8 22 0 t22 0" fill="none" stroke="${col}" stroke-width="2" opacity=".5"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 80">${s}</svg>`;
}
(function injectFaces() {
  let css = '';
  for (let k = 0; k < 42; k++) css += `.k${k}{background-image:url("data:image/svg+xml,${encodeURIComponent(faceSVG(k))}")}\n`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
})();
const tileH = (k, cls = '') => `<i class="tile k${k} ${cls}"></i>`;
const backH = (cls = '') => `<i class="tile back ${cls}"></i>`;
function meldH(m) {
  const tiles = L.meldTiles(m);
  if (m.type === 'kong' && m.concealed) return `<span class="meld">${backH()}${tileH(m.tile)}${tileH(m.tile)}${backH()}</span>`;
  return `<span class="meld">${tiles.map(k => tileH(k)).join('')}</span>`;
}

// ---------- sound (WebAudio synth, no files) ----------
let actx = null, muted = store.get('mahjong-muted') === '1';
function audio() {
  if (muted) return null;
  if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (actx.state === 'suspended') actx.resume();
  return actx;
}
function tone(freq, dur, type = 'sine', vol = .1, when = 0) {
  const a = audio(); if (!a) return;
  const t0 = a.currentTime + when, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
  o.connect(g).connect(a.destination); o.start(t0); o.stop(t0 + dur + .02);
}
const SFX = {
  clack: () => { tone(1400, .03, 'square', .035); tone(700, .06, 'triangle', .06, .01); },
  turn: () => { tone(660, .12, 'sine', .07); tone(880, .16, 'sine', .07, .1); },
  call: () => { tone(392, .12, 'triangle', .09); tone(523, .18, 'triangle', .09, .1); },
  flower: () => tone(988, .2, 'sine', .06),
  win: () => [0, 4, 7, 12, 16].forEach((s, i) => tone(523 * Math.pow(2, s / 12), .3, 'triangle', .08, i * .09)),
  lose: () => [7, 4, 0].forEach((s, i) => tone(392 * Math.pow(2, s / 12), .3, 'triangle', .06, i * .14)),
};

// ---------- state ----------
let G = null;            // the game (plain JSON; see logic.js)
let token = 0;           // bumps when a game loop should stop (leaving to the menu, starting over)
const STOP = new Error('stopped');
let pending = null;      // what the game is waiting for you to do
let selected = -1;       // index in the shown hand of the tile you picked up
let hints = store.get('mahjong-hints') === '1';
let level = store.get('mahjong-level') === 'easy' ? 'easy' : 'normal';
const SAVE = 'mahjong-save';

function save() { if (G && G.phase !== 'done') store.set(SAVE, JSON.stringify(G)); else store.del(SAVE); }
function loadSave() {
  try { const g = JSON.parse(store.get(SAVE)); return g && g.phase && g.scores ? g : null; } catch { return null; }
}
function wait(ms) {
  const my = token;
  return new Promise((res, rej) => setTimeout(() => (my === token ? res() : rej(STOP)), ms));
}

// ---------- layout ----------
const R = 1.42; // a tile's height plus its shadow and gap, in tile widths
// Room kept in each discard pond, in tiles; grows (and the tiles shrink) if a pond fills up.
let pondCap = 15;
const capFor = n => Math.max(15, Math.ceil((n + 3) / 6) * 6);
// Size the tiles so the whole table fits the space: the hand (--t) in one row or two, the rest (--p): the
// discard ponds (--pc / --sc columns at the middle / sides) with the opponents around them ("wide") or in
// a row above ("tall"). Returns how big it came out.
function fitTable() {
  const wrap = $('#boardWrap'), tb = $('#table'), W = wrap.clientWidth, H = wrap.clientHeight;
  if (!W || !H) return 0;
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
  const badgeH = 3.1 * rem, barH = 3.9 * rem, infoH = 1.9 * rem, sideW = 6.5 * rem, gap = 0.4 * rem;
  const one = Math.min(W / 14.9, (H * 0.25) / (R + 0.3)), two = Math.min(W / 8.1, (H * 0.34) / (2 * R + 0.3));
  const rows = two > one * 1.45 ? 2 : 1;
  const tt = Math.min(rows === 1 ? one : two, 6.5 * rem);
  const rest = H - (rows * R + 0.3) * tt - barH - 4 * gap;
  let best = { p: 0 };
  for (const wide of [true, false]) {
    for (const pc of [5, 6, 8, 10, 12, 15]) {
      for (const sc of [2, 3, 4, 5, 6]) {
        const pr = Math.ceil(pondCap / pc), sr = Math.ceil(pondCap / sc), cw = pc + 2 * sc + 1.2;
        // The centre is as tall as the side ponds, or the middle two plus the info line.
        const avail = rest - badgeH - gap, hp = (extra) => Math.min((avail - 0.3 * rem) / (sr * R + extra), (avail - infoH) / (2 * pr * R + 0.4 + extra));
        const p = wide
          ? Math.min((W - 2 * sideW - 2 * gap) / cw, W / (cw + 14.4), hp(0))
          : Math.min(W / cw, W / 22, hp(2 * R));
        if (p > best.p) best = { p, wide, pc, sc, pr, sr };
      }
    }
  }
  const p = Math.max(8, Math.min(best.p, tt * 0.72));
  const vars = { '--t': tt, '--p': p, '--pm': tt * 0.7 };
  for (const k in vars) tb.style.setProperty(k, vars[k].toFixed(1) + 'px');
  for (const k of ['pc', 'sc', 'pr', 'sr']) tb.style.setProperty('--' + k, best[k]);
  tb.classList.toggle('wide', !!best.wide);
  tb.classList.toggle('tall', !best.wide);
  tb.classList.toggle('rows2', rows === 2);
  return tt + 2 * p;
}
// Put the top bar above the table, or as a column beside it (#game.side), whichever gives bigger tiles.
function pickLayout() {
  const g = $('#game');
  if (g.classList.contains('hidden')) return;
  g.classList.remove('side'); const stacked = fitTable();
  g.classList.add('side'); const beside = fitTable();
  if (beside <= stacked * 1.03) { g.classList.remove('side'); fitTable(); }
}
window.addEventListener('resize', pickLayout);
new ResizeObserver(() => { if (!$('#game').classList.contains('hidden')) fitTable(); }).observe($('#boardWrap'));

// ---------- drawing ----------
// Seats as they sit at the table: you (0) at the bottom, 1 on your right, 2 opposite, 3 on your left.
function badgeH(s) {
  const wind = L.seatWind(G, s), turn = G.phase !== 'end' && G.phase !== 'deal' && (G.last ? G.last.seat === s && G.phase === 'claim' : G.turn === s);
  const count = s ? `<span class="count">${backH()}×${G.hands[s].length}</span>` : '';
  return `<div class="badge${turn ? ' turn' : ''}"><span class="wind${wind === 0 ? ' dealer' : ''}" title="${t('winds')[wind]}">${'東南西北'[wind]}</span>` +
    `<span class="who"><b>${nameOf(s)}</b><span class="pts ${sign(G.scores[s])}">${signed(G.scores[s])}</span></span>${count}</div>`;
}
function render() {
  if (!G || !G.hands) return;
  const cap = capFor(Math.max(...G.ponds.map(p => p.length)));
  if (cap !== pondCap) { pondCap = cap; fitTable(); }
  for (const s of [1, 2, 3]) {
    $('#opp' + s).innerHTML = badgeH(s) + `<div class="melds">${G.melds[s].map(meldH).join('')}</div>` +
      (G.flowers[s].length ? `<div class="flowers">${G.flowers[s].map(k => tileH(k)).join('')}</div>` : '');
  }
  for (let s = 0; s < 4; s++) {
    const pond = G.ponds[s], last = G.last && G.last.seat === s && G.phase === 'claim';
    $('#pond' + s).innerHTML = pond.map((k, i) => tileH(k, last && i === pond.length - 1 ? 'last' : '')).join('');
  }
  $('#info').innerHTML = `<span class="rw">${'東南西北'[Math.min(G.round, G.rounds - 1)]}</span><span>${t('handN', { n: G.handNo })}</span><span>${t('left', { n: G.wall.length })}</span>`;
  $('#me').innerHTML = badgeH(0);
  $('#myFlowers').innerHTML = G.flowers[0].map(k => tileH(k)).join('');
  $('#gameTitle').textContent = t('roundOnly', { w: t('winds')[Math.min(G.round, G.rounds - 1)] });
  renderHand();
  renderActions();
}
// Your hand, sorted, with the tile you just drew set apart on the right.
function shownHand() {
  const h = G.hands[0].slice();
  let drawn = null;
  if (G.phase === 'act' && G.turn === 0 && G.drawn != null && !G.afterClaim && h.includes(G.drawn)) { L.removeN(h, G.drawn, 1); drawn = G.drawn; }
  h.sort((a, b) => a - b);
  if (drawn != null) h.push(drawn);
  return { tiles: h, drawn: drawn != null };
}
function renderHand() {
  const { tiles, drawn } = shownHand(), act = pending && pending.kind === 'act';
  const hintK = act && hints && pending.hint && pending.hint.type === 'discard' ? pending.hint.tile : null;
  let hinted = false;
  $('#hand').classList.toggle('can', !!act);
  $('#hand').innerHTML = G.melds[0].map(meldH).join('') + tiles.map((k, i) => {
    const cls = ['h'];
    if (drawn && i === tiles.length - 1) cls.push('drawn');
    if (act && i === selected) cls.push('sel');
    if (k === hintK && !hinted && (!drawn || i === tiles.length - 1 || tiles.lastIndexOf(k) === i)) { cls.push('hint'); hinted = true; }
    return `<button class="tile k${k} ${cls.join(' ')}" data-i="${i}" data-k="${k}"></button>`;
  }).join('');
}
function renderActions() {
  const el = $('#actions');
  if (!pending) {
    const s = G.phase === 'claim' || G.phase === 'rob' ? -1 : G.turn;
    el.innerHTML = s > 0 && G.phase !== 'end' ? `<span class="say">${t('waiting', { name: nameOf(s) })}</span>` : '';
    return;
  }
  const rec = type => (hints && pending.hint && pending.hint.type === type ? ' rec' : '');
  const btn = (type, label, extra = '', data = '') => `<button class="act ${type}${extra}" data-do="${type}" ${data}>${label}</button>`;
  let h = '';
  if (pending.kind === 'act') {
    const o = pending.opts;
    if (o.win) h += btn('win', t('selfWin'), rec('win'));
    for (const kg of o.kongs) h += btn('kong', t('kong') + ' ' + tileH(kg.tile), rec('kong'), `data-kind="${kg.kind}" data-tile="${kg.tile}"`);
    if (selected >= 0) h += btn('discard', t('discard') + ' ' + tileH(shownHand().tiles[selected]));
    else h += `<span class="say">${t(G.afterClaim ? 'discardNow' : 'yourTurn')}</span>`;
  } else {
    const o = pending.opts;
    h += `<span class="say">${t(pending.rob ? 'robQ' : 'claimQ', { name: nameOf(pending.from) })}${tileH(pending.tile)}</span>`;
    if (o.win) h += btn('win', t('win'), rec('win'));
    if (o.kong) h += btn('kong', t('kong'), rec('kong'));
    if (o.pung) h += btn('pung', t('pung'), rec('pung'));
    for (const st of o.chows || []) {
      const recC = hints && pending.hint && pending.hint.type === 'chow' && pending.hint.start === st ? ' rec' : '';
      h += btn('chow', t('chow') + ' ' + [st, st + 1, st + 2].map(k => tileH(k)).join(''), recC, `data-start="${st}"`);
    }
    h += btn('pass', t('pass'), hints && pending.hint === null ? ' rec' : '');
  }
  el.innerHTML = h;
}
function callout(s, word) {
  const c = document.createElement('div');
  c.className = 'callout s' + s; c.textContent = word;
  $('#table').appendChild(c);
  setTimeout(() => c.remove(), 1150);
}

// ---------- asking you ----------
function ask(kind, data) {
  return new Promise((resolve, reject) => {
    pending = { kind, ...data, resolve: v => { pending = null; selected = -1; resolve(v); }, reject };
    selected = -1;
    render();
  });
}
const io = {
  rand: Math.random,
  async event(name, d) {
    render();
    switch (name) {
      case 'deal': await wait(500); break;
      case 'flower': SFX.flower(); callout(d.seat, t('call_flower')); await wait(450); break;
      case 'draw': if (d.seat === 0) SFX.turn(); break;
      case 'discard': SFX.clack(); await wait(d.seat === 0 ? 200 : 300); break;
      case 'claim': SFX.call(); callout(d.seat, t('call_' + d.type)); await wait(CALL_MS); break;
      case 'kong': SFX.call(); callout(d.seat, t('call_kong')); await wait(CALL_MS); break;
      case 'win': callout(d.seat, t(d.selfDraw ? 'call_self' : 'call_win')); (d.seat === 0 ? SFX.win : SFX.call)(); await wait(1300); break;
      case 'exhausted': await wait(700); break;
    }
  },
  async act(s, opts) {
    if (s === 0) return ask('act', { opts, hint: L.cpuAct(G, 0, opts, 'normal') });
    await wait(CPU_MS);
    return L.cpuAct(G, s, opts, G.level);
  },
  async claims(opts, from, tile, rob) {
    const ch = opts.map((o, s) => (o && s ? L.cpuClaim(G, s, o, G.level) : null));
    if (opts[0]) {
      SFX.turn();
      ch[0] = await ask('claim', { opts: opts[0], from, tile, rob, hint: L.cpuClaim(G, 0, opts[0], 'normal') });
    }
    return ch;
  },
  handOver: () => showResult(),
};
$('#hand').addEventListener('click', e => {
  const b = e.target.closest('.tile[data-i]'); if (!b || !pending || pending.kind !== 'act') return;
  audio();
  const i = +b.dataset.i;
  if (i === selected) { pending.resolve({ type: 'discard', tile: +b.dataset.k }); return; }
  selected = i; SFX.clack(); renderHand(); renderActions();
});
$('#actions').addEventListener('click', e => {
  const b = e.target.closest('[data-do]'); if (!b || !pending) return;
  audio();
  const d = b.dataset.do;
  if (pending.kind === 'act') {
    if (d === 'win') pending.resolve({ type: 'win' });
    else if (d === 'kong') pending.resolve({ type: 'kong', kind: b.dataset.kind, tile: +b.dataset.tile });
    else if (d === 'discard' && selected >= 0) pending.resolve({ type: 'discard', tile: shownHand().tiles[selected] });
  } else {
    pending.resolve(d === 'pass' ? null : d === 'chow' ? { type: 'chow', start: +b.dataset.start } : { type: d });
  }
});

// ---------- the game loop ----------
async function runGame() {
  const my = ++token;
  try {
    while (my === token && G.phase !== 'done') {
      save();
      await L.playPhase(G, io);
      if (my !== token) return;
      render();
    }
    if (my === token) { save(); gameOver(); }
  } catch (e) {
    if (e !== STOP) { console.error(e); throw e; }
  }
}
function stopGame() {
  token++;
  if (pending) { const p = pending; pending = null; p.reject(STOP); }
}

// The end of a hand: who won, the hand, its faan and what everyone paid.
function showResult() {
  const r = G.result;
  return new Promise(resolve => {
    let title, body = '';
    if (r.draw) { title = t('drawTitle'); body = `<p>${t('drawBody')}</p>`; SFX.lose(); }
    else {
      const w = r.winner;
      title = w === 0 ? t('youWin') : t('winsTitle', { name: nameOf(w) });
      if (w !== 0) SFX.lose();
      const how = r.selfDraw ? t('selfDrawn') : r.robKong ? t('robLine', { name: nameOf(r.from) }) : t('fromLine', { name: nameOf(r.from) });
      const tiles = r.tiles.slice(); L.removeN(tiles, r.win, 1); tiles.sort((a, b) => a - b);
      body += `<p>${how}</p><div class="winHand"><span class="grp">${tiles.map(k => tileH(k)).join('')}${tileH(r.win, 'win')}</span>` +
        G.melds[w].map(m => `<span class="grp">${meldH(m).replace(/^<span class="meld">|<\/span>$/g, '')}</span>`).join('') +
        (G.flowers[w].length ? `<span class="grp flowers">${G.flowers[w].map(k => tileH(k)).join('')}</span>` : '') + '</div>';
      const rows = r.score.items.map(([k, f]) => {
        const name = k === 'ownFlower' && f > 1 ? `${faanName('ownFlower')} ×${f}` : faanName(k);
        return `<tr><td>${name}</td><td>${f === null ? t('limit') : f}</td></tr>`;
      }).join('');
      body += `<table class="faan">${rows}<tr class="total"><td>${r.score.limit ? t('limitN', { n: r.score.faan }) : t('faanN', { n: r.score.faan })}</td><td></td></tr></table>`;
    }
    body += '<div class="scores">' + [0, 1, 2, 3].map(s => `<div class="${s === 0 ? 'me' : ''}"><small>${nameOf(s)}</small><b>${signed(G.scores[s])}</b>` +
      `<span class="d ${sign(r.pay[s])}">${r.pay[s] ? signed(r.pay[s]) : '·'}</span></div>`).join('') + '</div>';
    showModal(title, body, [[t('next'), resolve, true]], { wide: true });
  });
}
function gameOver() {
  const order = [0, 1, 2, 3].sort((a, b) => G.scores[b] - G.scores[a]);
  const place = order.filter(s => G.scores[s] > G.scores[0]).length;
  const st = stats(); st.n++; if (place === 0) st.w++;
  store.set('mahjong-stats', JSON.stringify(st));
  store.del(SAVE);
  (place === 0 ? SFX.win : SFX.lose)();
  const body = `<p>${t('place', { p: t('places')[place] })}</p><div class="scores">` +
    order.map(s => `<div class="${s === 0 ? 'me' : ''}"><small>${nameOf(s)}</small><b>${signed(G.scores[s])}</b></div>`).join('') + '</div>';
  const rounds = G.rounds;
  showModal(t('gameOver'), body, [[t('menu'), toMenu], [t('playAgain'), () => newGame(rounds), true]], { wide: true });
}
const stats = () => { try { const s = JSON.parse(store.get('mahjong-stats')); if (s && s.n >= 0) return s; } catch {} return { n: 0, w: 0 }; };

// ---------- screens ----------
function show(id) {
  for (const s of document.querySelectorAll('.screen')) s.classList.toggle('hidden', s.id !== id);
  if (id === 'game') pickLayout();
}
function newGame(rounds) {
  stopGame();
  G = L.newGame({ rounds, level });
  G.names = pickNames();
  startPlaying();
}
function startPlaying() {
  hideModal();
  if (location.hash !== '#play') history.replaceState(null, '', '#play');
  show('game');
  if (G.hands) render(); else { $('#hand').innerHTML = ''; $('#actions').innerHTML = ''; }
  runGame();
}
function resumeGame() {
  const g = loadSave();
  if (!g) return false;
  stopGame();
  G = g;
  startPlaying();
  return true;
}
function toMenu() {
  stopGame();
  hideModal();
  history.replaceState(null, '', location.pathname + location.search);
  renderMenu();
  show('menu');
}
function renderMenu() {
  const g = loadSave();
  $('#continueBtn').classList.toggle('hidden', !g);
  if (g) $('#continueDesc').textContent = t('roundTitle', { w: t('winds')[Math.min(g.round, 3)], n: g.handNo });
  for (const b of document.querySelectorAll('[data-level]')) b.classList.toggle('on', b.dataset.level === level);
  const st = stats();
  $('#stats').textContent = st.n ? t('stats', { n: st.n, w: st.w }) : '';
}
let modalDismiss = false; // Esc may close it (only the rules and the faan table)
function showModal(title, body, actions, opt = {}) {
  const m = $('#modal');
  modalDismiss = !!opt.dismiss;
  m.querySelector('.card').classList.toggle('wide', !!opt.wide);
  m.querySelector('h2').textContent = title;
  const b = m.querySelector('.body'); b.innerHTML = body; b.classList.toggle('left', !!opt.left);
  const a = m.querySelector('.actions'); a.innerHTML = '';
  for (const [label, fn, primary] of actions) {
    const btn = document.createElement('button');
    btn.textContent = label; if (primary) btn.className = 'primary';
    btn.onclick = () => { m.classList.add('hidden'); audio(); fn(); };
    a.appendChild(btn);
  }
  m.classList.remove('hidden');
  m.querySelector('.card').scrollTop = 0;
}
const hideModal = () => $('#modal').classList.add('hidden');
const modalOpen = () => !$('#modal').classList.contains('hidden');
function faanTable() {
  const F = STRINGS[lang].faan, row = (k, f) => `<tr><td>${F[k]}</td><td>${f}</td></tr>`;
  let h = `<table class="faan"><tr><th colspan="2">${t('limitHands')}</th></tr>` +
    ['thirteenOrphans', 'nineGates', 'allHonors', 'allTerminals', 'greatWinds', 'fourConcealed', 'fourKongs', 'heavenly', 'earthly'].map(k => row(k, 10)).join('') +
    `<tr><th colspan="2">${t('faanCol')}</th></tr>` +
    [['greatDragons', 8], ['pureFlush', 7], ['smallWinds', 6], ['smallDragons', 5], ['allPungs', 3], ['halfFlush', 3], ['kongBloom', 2],
      ['flowerSet', 2], ['seasonSet', 2], ['dragon', 1], ['seatWind', 1], ['roundWind', 1], ['concealed', 1], ['selfDrawn', 1],
      ['noFlowers', 1], ['ownFlowerEach', 1], ['allChows', 1], ['mixedTerminals', 1], ['lastTile', 1], ['robKong', 1]].map(([k, f]) => row(k, f)).join('') +
    '</table>';
  h += `<table class="faan"><tr><th colspan="3">${t('payTitle')}</th></tr><tr><td>${t('faanCol')}</td><td>${t('payDiscard')}</td><td>${t('paySelf')}</td></tr>` +
    [3, 4, 5, 6, 7, 8, 9, 10].map(f => `<tr><td>${f}</td><td>${L.payment(f, false)}</td><td>${L.payment(f, true)}</td></tr>`).join('') + '</table>';
  return h;
}
// The faan table or the rules can be opened during a game: the game simply waits behind them.
function info(title, body) { showModal(title, body, [[t('ok'), () => {}, true]], { left: true, dismiss: true }); }

// ---------- input ----------
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  audio();
  const act = b.dataset.act;
  if (act === 'menu') toMenu();
  else if (act === 'how') info(t('howTo'), t('howBody'));
  else if (act === 'faan') info(t('faanTable'), faanTable());
  else if (act === 'continue') resumeGame();
  else {
    const rounds = act === 'full' ? 4 : 1;
    if (loadSave()) showModal(t('newGameQ'), `<p>${t('newGameBody')}</p>`, [[t('cancel'), () => {}], [t('startNew'), () => newGame(rounds), true]]);
    else newGame(rounds);
  }
});
for (const b of document.querySelectorAll('[data-level]')) b.onclick = () => { level = b.dataset.level; store.set('mahjong-level', level); renderMenu(); };
$('#langBtn').onclick = () => {
  lang = lang === 'en' ? 'zh-Hant' : 'en';
  store.set('mahjong-lang', lang);
  applyStaticText(); renderMenu();
};
$('#muteBtn').onclick = () => {
  muted = !muted; store.set('mahjong-muted', muted ? '1' : '0');
  $('#muteBtn').classList.toggle('off', muted);
};
$('#hintBtn').onclick = () => {
  hints = !hints; store.set('mahjong-hints', hints ? '1' : '0');
  $('#hintBtn').classList.toggle('on', hints);
  if (G && G.hands) render();
};
window.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (modalOpen()) { if (modalDismiss) hideModal(); }
  else if (!$('#game').classList.contains('hidden')) toMenu();
});

// ---------- boot ----------
applyStaticText();
$('#muteBtn').classList.toggle('off', muted);
$('#hintBtn').classList.toggle('on', hints);
renderMenu();
if (location.hash === '#play' && !resumeGame()) history.replaceState(null, '', location.pathname + location.search);
// ?debug exposes window.MJ; with &start=1 (or 4) it starts a new game, and &auto=N lets the computer make
// your first N decisions (for checking the layout mid-game).
const Q = new URLSearchParams(location.search);
if (Q.has('debug')) {
  window.MJ = { get G() { return G; }, L, io, render, fitTable };
  let auto = +Q.get('auto') || 0;
  const { act, claims } = io;
  io.act = (s, o) => (s === 0 && auto > 0 && auto-- ? L.cpuAct(G, 0, o, 'normal') : act(s, o));
  io.claims = (o, ...a) => (o[0] && auto > 0 && auto-- ? o.map((x, s) => (x ? L.cpuClaim(G, s, x, G.level) : null)) : claims(o, ...a));
  const { handOver } = io;
  io.handOver = () => (auto > 0 ? (console.log('hand', G.handNo, JSON.stringify(G.result.score && G.result.score.items), G.scores.join(' ')), wait(10)) : handOver());
  if (Q.has('hints')) { hints = true; $('#hintBtn').classList.add('on'); }
  if (Q.get('start')) newGame(+Q.get('start'));
}
