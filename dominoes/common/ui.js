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
      lang: '中文', ok: 'OK', cancel: 'Cancel', menu: 'Menu', rules: 'How to play', newGame: 'New game',
      allGames: 'All domino games',
      tiles: ['Heaven', 'Earth', 'Man', 'Goose', 'Plum', 'Long', 'Bench', 'Axe', 'Screen', 'Leg 7', 'Hammer',
        '9', '9', '8', '8', '7', '7', 'Big 6', '5', '5', 'Small 3'], you: 'You', next: 'Next deal', playAgain: 'Play again',
      pool: ['Ming', 'Fong', 'Keung', 'Chun', 'Wah', 'Ling', 'Kit', 'Mei', 'Fai', 'Sze', 'Wai', 'Yan', 'Ho', 'Kei', 'Shan', 'Lun'],
    },
    'zh-Hant': {
      lang: 'EN', ok: '知道了', cancel: '取消', menu: '主選單', rules: '玩法', newGame: '新遊戲',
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
  function faceSVG(k) {
    const [a, b] = D.KINDS[k];
    let g = '<rect x="2" y="2" width="96" height="196" rx="13" fill="#1d1c22"/><rect x="2" y="2" width="96" height="98" rx="13" fill="#26252c"/>' +
      '<line x1="14" y1="100" x2="86" y2="100" stroke="#55535e" stroke-width="2"/>';
    [a, b].forEach((n, i) => {
      const col = n === 1 || n === 4 ? '#ff4a4a' : '#f4f1e8', r = n === 1 ? 15 : 9.5;
      for (const [x, y] of PIPS[n]) g += `<circle cx="${x}" cy="${y + i * 100}" r="${r}" fill="${col}"/>`;
    });
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 200">${g}</svg>`;
  }
  (function injectFaces() {
    let css = '';
    for (let k = 0; k < 21; k++) css += `.k${k}{background-image:url("data:image/svg+xml,${encodeURIComponent(faceSVG(k))}")}\n`;
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  })();
  // A tile's HTML: a face (0..31) or a back (null). tileName: its name; namedH: the tile with its name under it
  // (yellow for civil tiles, blue for military).
  const tileH = (tile, cls = '') => (tile == null ? `<i class="tl back ${cls}"></i>` : `<i class="tl k${D.kind(tile)} ${cls}" data-t="${tile}"></i>`);
  const tileName = tile => t('tiles')[D.kind(tile)];
  const namedH = (tile, cls = '') =>
    `<span class="ht ${cls}" data-t="${tile}">${tileH(tile)}<span class="nm ${D.civ(tile) ? 'c' : 'm'}">${tileName(tile)}</span></span>`;

  // ---------- sound (WebAudio, no files) ----------
  let actx = null, muted = store.get('muted') === '1';
  function audio() {
    if (muted) return null;
    if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
    if (actx.state === 'suspended') actx.resume();
    return actx;
  }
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
  // showModal(title, html, [[label, fn, primary], ...], {wide, left, dismiss}): dismiss lets Esc close it.
  let modalDismiss = false;
  function showModal(title, body, actions, opt = {}) {
    const m = $('#modal');
    modalDismiss = !!opt.dismiss;
    m.querySelector('.box').classList.toggle('wide', !!opt.wide);
    m.querySelector('h2').textContent = title;
    const b = m.querySelector('.body'); b.innerHTML = body; b.classList.toggle('left', !!opt.left);
    const a = m.querySelector('.actions'); a.innerHTML = '';
    for (const [label, fn, primary] of actions) {
      const btn = document.createElement('button');
      btn.textContent = label; if (primary) btn.className = 'primary';
      btn.onclick = () => { m.classList.add('hidden'); audio(); fn && fn(); };
      a.appendChild(btn);
    }
    m.classList.remove('hidden');
    m.querySelector('.box').scrollTop = 0;
  }
  const hideModal = () => $('#modal').classList.add('hidden');
  const modalOpen = () => !$('#modal').classList.contains('hidden');
  const info = (title, body) => showModal(title, body, [[t('ok'), null, true]], { left: true, dismiss: true });
  window.addEventListener('keydown', e => { if (e.key === 'Escape' && modalOpen() && modalDismiss) hideModal(); });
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
    $, store, i18n, t, applyText, toggleLang, get lang() { return I.lang; }, pickNames, nameOf,
    faceSVG, tileH, tileName, namedH, audio, SFX, setupMute, showModal, hideModal, modalOpen, info, confirm, layout, remPx, wait,
  };
})();
