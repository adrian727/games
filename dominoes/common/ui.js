'use strict';
// Page helpers shared by the domino games: tile faces (SVG drawn here, no image files), English and
// Traditional Chinese text, localStorage, sound, the modal, and picking the stacked or side layout.
// Everything is on window.TileUI. localStorage keys all start with "dominoes-".
(function () {
  const D = window.Tiles;
  const $ = s => document.querySelector(s);

  // ---------- storage ----------
  const store = {
    get(k) { try { return localStorage.getItem('dominoes-' + k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem('dominoes-' + k, v); } catch {} },
    del(k) { try { localStorage.removeItem('dominoes-' + k); } catch {} },
    json(k) { try { return JSON.parse(localStorage.getItem('dominoes-' + k)); } catch { return null; } },
    setJson(k, v) { this.set(k, JSON.stringify(v)); },
  };

  // ---------- text ----------
  // Text every domino game uses (tile names too); each game passes its own STRINGS to i18n(), which win over these.
  const COMMON = {
    en: {
      log: '📝 Log', logTitle: 'Log of this hand', logNote: 'Everything that happened, as text. Copy it and paste it into an AI chat to ask how you could have played better.', copy: 'Copy', copied: 'Copied ✓', back: 'Back',
      lang: '中文', look: 'Look', ok: 'OK', cancel: 'Cancel', menu: 'Menu', rules: 'How to play', newGame: 'New game',
      allGames: 'All domino games',
      tiles: ['Heaven', 'Earth', 'Man', 'Goose', 'Plum', 'Long', 'Bench', 'Axe', 'Screen', 'Leg 7', 'Hammer',
        '9', '9', '8', '8', '7', '7', 'Big 6', '5', '5', 'Small 3'], you: 'You', next: 'Next deal', playAgain: 'Play again',
      pool: ['Ming', 'Fong', 'Keung', 'Chun', 'Wah', 'Ling', 'Kit', 'Mei', 'Fai', 'Sze', 'Wai', 'Yan', 'Ho', 'Kei', 'Shan', 'Lun'],
    },
    'zh-Hant': {
      log: '📝 記錄', logTitle: '這一局的記錄', logNote: '這一局發生的一切（英文文字）。複製後貼到 AI 對話，問它你可以怎樣打得更好。', copy: '複製', copied: '已複製 ✓', back: '返回',
      lang: 'EN', look: '外觀', ok: '知道了', cancel: '取消', menu: '主選單', rules: '玩法', newGame: '新遊戲',
      allGames: '所有骨牌遊戲',
      tiles: ['天', '地', '人', '和', '梅', '長三', '板凳', '斧頭', '紅頭', '高腳', '伶冧', '九', '九', '八', '八', '七', '七', '二四', '五', '五', '丁三'], you: '你', next: '下一局', playAgain: '再玩一次',
      pool: ['阿明', '阿芳', '阿強', '阿珍', '阿華', '阿玲', '阿傑', '阿美', '阿輝', '阿詩', '阿偉', '阿欣', '阿豪', '阿琪', '阿珊', '阿倫'],
    },
  };
  function detectLang() {
    try { const q = new URLSearchParams(location.search).get('lang'); if (COMMON[q]) return q; } catch {}
    // One language for the whole site (games-lang); older versions kept their own choice here.
    let s = null; try { s = localStorage.getItem('games-lang'); } catch {}
    s = s || store.get('lang'); if (COMMON[s]) return s;
    const nav = navigator.languages || [navigator.language];
    return nav.some(l => /^zh-(hant|tw|hk|mo)/i.test(l)) ? 'zh-Hant' : 'en';
  }
  const I = { lang: detectLang(), strings: COMMON };
  function i18n(strings) {
    I.strings = { en: { ...COMMON.en, ...strings.en }, 'zh-Hant': { ...COMMON['zh-Hant'], ...strings['zh-Hant'] } };
  }
  function t(k, vars) {
    let s = I.strings[I.lang][k] ?? I.strings.en[k] ?? k;
    if (vars && typeof s === 'string') s = s.replace(/\{(\w+)\}/g, (_, v) => vars[v]);
    return s;
  }
  // The English text, for the round's log (always written in English).
  const en = (k, vars) => { let s = I.strings.en[k] ?? k; if (vars && typeof s === 'string') s = s.replace(/\{(\w+)\}/g, (_, v) => vars[v]); return s; };
  function applyText() {
    document.documentElement.lang = I.lang;
    if (I.strings.en.title) document.title = t('title');
    for (const el of document.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
    for (const el of document.querySelectorAll('[data-i18n-label]')) el.setAttribute('aria-label', t(el.dataset.i18nLabel));
  }
  function toggleLang() { I.lang = I.lang === 'en' ? 'zh-Hant' : 'en'; try { localStorage.setItem('games-lang', I.lang); } catch {} applyText(); }
  // Another page may have changed the language while this one sat in the back/forward cache.
  window.addEventListener('pageshow', e => {
    let s = null; try { s = localStorage.getItem('games-lang'); } catch {}
    if (e.persisted && s && s !== I.lang) location.reload();
  });
  // Three opponents' names for a new game: indices into the name pool.
  function pickNames(n = 3) {
    return D.shuffle(COMMON.en.pool.map((_, i) => i)).slice(0, n);
  }
  const nameOf = (names, s) => (s === 0 ? t('you') : t('pool')[names[s - 1]]);

  // ---------- tile faces ----------
  // A tile is 100 × 200, black with white and red pips (1s and 4s red), the smaller number on top. Faces are
  // CSS classes .k0 … .k20 (a tile's kind) with SVG backgrounds.
  const PIPS = {
    1: [[50, 50]], 2: [[28, 50], [72, 50]], 3: [[25, 25], [50, 50], [75, 75]],
    4: [[29, 29], [71, 29], [29, 71], [71, 71]], 5: [[27, 27], [73, 27], [50, 50], [27, 73], [73, 73]],
    6: [[29, 22], [71, 22], [29, 50], [71, 50], [29, 78], [71, 78]],
  };
  // ivory: the light tiles' look (Looks 'tile'), with black and red pips. As on real Chinese tiles there is
  // no line across the middle (the gap between the pip groups parts the halves), and Heaven (6-6) has half
  // its pips red, the left column of each six, so the top tile stands out.
  function faceSVG(k, ivory = false) {
    const [a, b] = D.KINDS[k];
    const [bg, pip] = ivory ? ['#f6f0de', '#1d1c22'] : ['#1d1c22', '#f4f1e8'], red = ivory ? '#d22a2a' : '#ff4a4a';
    let g = `<rect x="2" y="2" width="96" height="196" rx="13" fill="${bg}"/>`;
    [a, b].forEach((n, i) => {
      const col = n === 1 || n === 4 ? red : pip, r = n === 1 ? 15 : 9.5;
      for (const [x, y] of PIPS[n]) g += `<circle cx="${x}" cy="${y + i * 100}" r="${r}" fill="${k === 0 && x < 50 ? red : col}"/>`;
    });
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 200">${g}</svg>`;
  }
  (function injectFaces() {
    let css = '';
    for (let k = 0; k < 21; k++) {
      css += `.k${k}{background-image:url("data:image/svg+xml,${encodeURIComponent(faceSVG(k))}")}\n`;
      css += `html[data-tile="ivory"] .k${k}{background-image:url("data:image/svg+xml,${encodeURIComponent(faceSVG(k, true))}")}\n`;
    }
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  })();
  // A tile's HTML: a face (0..31) or a back (null). tileName: its name; namedH: the tile with its name under it
  // (yellow for civil tiles, blue for military).
  const tileH = (tile, cls = '') => (tile == null ? `<i class="tl back ${cls}"></i>` : `<i class="tl k${D.kind(tile)} ${cls}" data-t="${tile}"></i>`);
  const tileName = tile => t('tiles')[D.kind(tile)];
  const namedH = (tile, cls = '') =>
    `<span class="ht ${cls}" data-t="${tile}">${tileH(tile)}<span class="nm ${D.civ(tile) ? 'c' : 'm'}">${tileName(tile)}</span></span>`;

  // ---------- looks (../../looks.js): the table, the tiles and their backs ----------
  if (window.Looks) {
    Looks.setup({ key: 'dominoes-look', options: [
      { id: 'table', name: { en: 'Table', 'zh-Hant': '枱面' }, choices: [
        { id: 'teal', name: { en: 'Teal', 'zh-Hant': '藍綠色' }, swatch: 'radial-gradient(circle at 50% 35%, #2a6a7a, #1a4a5a 55%, #0d2a35)' },
        { id: 'green', name: { en: 'Green felt', 'zh-Hant': '綠色枱布' }, swatch: 'radial-gradient(circle at 50% 35%, #1d7a5a, #135740 55%, #0a3527)' },
        { id: 'wine', name: { en: 'Wine red', 'zh-Hant': '酒紅色' }, swatch: 'radial-gradient(circle at 50% 35%, #943250, #651d35 55%, #360d1b)' },
        { id: 'wood', name: { en: 'Wood', 'zh-Hant': '木紋色' }, swatch: 'radial-gradient(circle at 50% 35%, #93633a, #654226 55%, #352211)' },
        { id: 'charcoal', name: { en: 'Charcoal', 'zh-Hant': '炭灰色' }, swatch: 'radial-gradient(circle at 50% 35%, #50565f, #32363c 55%, #18191c)' }] },
      { id: 'tile', name: { en: 'Tiles', 'zh-Hant': '骨牌' }, choices: [
        { id: 'black', name: { en: 'Black', 'zh-Hant': '黑色' }, swatch: 'radial-gradient(circle at 30% 50%, #f4f1e8 0 12%, transparent 13%), radial-gradient(circle at 70% 50%, #ff4a4a 0 12%, transparent 13%), #1d1c22' },
        { id: 'ivory', name: { en: 'Ivory', 'zh-Hant': '象牙色' }, swatch: 'radial-gradient(circle at 30% 50%, #1d1c22 0 12%, transparent 13%), radial-gradient(circle at 70% 50%, #d22a2a 0 12%, transparent 13%), #f6f0de' }] },
      { id: 'back', name: { en: 'Tile backs', 'zh-Hant': '牌背' }, choices: [
        { id: 'red', name: { en: 'Red', 'zh-Hant': '紅色' }, swatch: '#8a2a22 repeating-linear-gradient(45deg, rgba(255,255,255,.2) 0 6px, transparent 0 12px)' },
        { id: 'blue', name: { en: 'Blue', 'zh-Hant': '藍色' }, swatch: '#2b5596 repeating-linear-gradient(45deg, rgba(255,255,255,.2) 0 6px, transparent 0 12px)' },
        { id: 'green', name: { en: 'Green', 'zh-Hant': '綠色' }, swatch: '#1f7048 repeating-linear-gradient(45deg, rgba(255,255,255,.2) 0 6px, transparent 0 12px)' }] },
    ] });
  }

  // ---------- sound (WebAudio, no files) ----------
  let actx = null, muted = store.get('muted') === '1';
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
  function tone(freq, dur, type = 'sine', vol = 0.1, when = 0) {
    const a = audio(); if (!a) return;
    const t0 = a.currentTime + when, o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(a.destination); o.start(t0); o.stop(t0 + dur + 0.02);
  }
  function noise(dur, vol = 0.05, when = 0) {
    const a = audio(); if (!a) return;
    const n = Math.floor(a.sampleRate * dur), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = a.createBufferSource(), g = a.createGain(), f = a.createBiquadFilter();
    f.type = 'highpass'; f.frequency.value = 1500;
    src.buffer = buf; g.gain.value = vol; src.connect(f).connect(g).connect(a.destination); src.start(a.currentTime + when);
  }
  const SFX = {
    tile: () => { noise(0.04, 0.09); tone(1400, 0.05, 'triangle', 0.04); },
    deal: () => { for (let i = 0; i < 4; i++) noise(0.05, 0.06, i * 0.07); },
    tap: () => tone(900, 0.04, 'triangle', 0.05),
    turn: () => { tone(660, 0.12, 'sine', 0.07); tone(880, 0.16, 'sine', 0.07, 0.1); },
    bad: () => tone(180, 0.18, 'square', 0.04),
    pass: () => tone(330, 0.12, 'triangle', 0.05),
    win: () => [0, 4, 7, 12, 16].forEach((s, i) => tone(523 * Math.pow(2, s / 12), 0.3, 'triangle', 0.08, i * 0.09)),
    lose: () => [7, 4, 0].forEach((s, i) => tone(392 * Math.pow(2, s / 12), 0.3, 'triangle', 0.06, i * 0.14)),
  };
  function setupMute(btn) {
    btn.classList.toggle('off', muted);
    btn.addEventListener('click', () => { muted = !muted; store.set('muted', muted ? '1' : '0'); btn.classList.toggle('off', muted); });
  }

  // ---------- modal ----------
  // showModal(title, html, [[label, fn, primary, stay], ...], { wide, left, dismiss }): a button closes the box
  // and then runs fn, unless stay (fn runs and the box stays open). dismiss lets Esc or a tap outside the
  // box close it; a function there runs after.
  let modalDismiss = null;
  function showModal(title, body, actions, opt = {}) {
    const m = $('#modal');
    modalDismiss = opt.dismiss || null;
    m.querySelector('.box').classList.toggle('wide', !!opt.wide);
    m.querySelector('h2').textContent = title;
    const b = m.querySelector('.body'); b.innerHTML = body; b.classList.toggle('left', !!opt.left);
    const a = m.querySelector('.actions'); a.innerHTML = '';
    for (const [label, fn, primary, stay] of actions) {
      const btn = document.createElement('button');
      btn.textContent = label; if (primary) btn.className = 'primary';
      btn.onclick = () => { if (!stay) m.classList.add('hidden'); audio(); fn && fn(btn); };
      a.appendChild(btn);
    }
    m.classList.remove('hidden');
    m.querySelector('.box').scrollTop = 0;
  }
  const hideModal = () => $('#modal').classList.add('hidden');
  const modalOpen = () => !$('#modal').classList.contains('hidden');
  function dismissModal() {
    if (!modalOpen() || !modalDismiss) return;
    const d = modalDismiss; hideModal();
    if (typeof d === 'function') d();
  }
  const info = (title, body) => showModal(title, body, [[t('ok'), null, true]], { left: true, dismiss: true });
  // A button with data-looks opens the picker.
  document.addEventListener('click', e => { if (e.target.closest('[data-looks]') && window.Looks) info(t('look'), Looks.panel()); });
  window.addEventListener('keydown', e => { if (e.key === 'Escape') dismissModal(); });
  $('#modal').addEventListener('click', e => { if (e.target.id === 'modal') dismissModal(); });

  // ---------- the round's log ----------
  // inEnglish(fn): run fn with the page's text in English (the log is always in English, for an AI to read).
  function inEnglish(fn) { const l = I.lang; I.lang = 'en'; try { return fn(); } finally { I.lang = l; } }
  // A tile in log text: its English name and pips, e.g. "Heaven [6-6]". Tiles with a name under them keep only this.
  const tileText = tile => { const [a, b] = D.KINDS[D.kind(tile)]; return `${en('tiles')[D.kind(tile)]} [${a}-${b}]`; };
  const faceText = h => h.replace(/<span class="ht[^"]*" data-t="(\d+)">.*?<\/span><\/span>/g, (_, x) => tileText(+x) + ' ')
    .replace(/<i class="tl k\d+[^"]*" data-t="(\d+)"><\/i>/g, (_, x) => tileText(+x) + ' ').replace(/<i class="tl back[^"]*"><\/i>/g, '[tile] ');
  // htmlToText(html): a box's HTML (rows, lists, tiles or cards) as plain lines.
  function htmlToText(h) {
    return faceText(h).replace(/<\/(tr|p|li|div|h\d)>|<br\s*\/?>/g, '\n').replace(/<li[^>]*>/g, '- ').replace(/<\/t[dh]>\s*<t[dh][^>]*>/g, ' | ')
      .replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
      .split('\n').map(x => x.replace(/[ \t]+/g, ' ').trim()).filter(Boolean).join('\n');
  }
  // showLog(text, back): the hand just played as plain text, with a Copy button, to paste into an AI chat
  // and ask how to play better. back reopens the box it came from.
  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    const ta = document.querySelector('#modal textarea.log');
    if (ta) { ta.focus(); ta.select(); try { document.execCommand('copy'); } catch {} }
    return Promise.resolve();
  }
  function showLog(text, back) {
    showModal(t('logTitle'), `<p>${t('logNote')}</p><textarea class="log" readonly spellcheck="false">${esc(text)}</textarea>`, [
      [t('copy'), btn => copyText(text).then(() => { btn.textContent = t('copied'); }, () => {}), true, true],
      [t('back'), back],
    ], { wide: true, dismiss: back || true });
  }
  // Ask before something that throws the current game away.
  const confirm = (title, body, yes, fn) => showModal(title, `<p>${body}</p>`, [[t('cancel'), null], [yes, fn, true]]);

  // ---------- layout ----------
  // Put the top bar above the board, or as a column beside it (#game.side), whichever lets fit()
  // (which sizes the board and returns how big the tiles came out) make the tiles bigger.
  function layout(fit) {
    const g = $('#game'), wrap = $('#boardWrap');
    const pick = () => {
      g.classList.remove('side'); const stacked = fit();
      g.classList.add('side'); const beside = fit();
      if (beside <= stacked * 1.03) { g.classList.remove('side'); fit(); }
    };
    window.addEventListener('resize', pick);
    new ResizeObserver(() => fit()).observe(wrap);
    return pick;
  }
  const remPx = () => parseFloat(getComputedStyle(document.documentElement).fontSize);
  const wait = ms => new Promise(res => setTimeout(res, ms));

  window.TileUI = {
    $, store, i18n, t, en, applyText, toggleLang, get lang() { return I.lang; }, pickNames, nameOf,
    faceSVG, tileH, tileName, namedH, audio, SFX, setupMute, showModal, hideModal, modalOpen, info, showLog, inEnglish, htmlToText, tileText, confirm, layout, remPx, wait,
  };
})();
