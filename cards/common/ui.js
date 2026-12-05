'use strict';
// Page helpers shared by the card games: card faces (SVG drawn here, no image files), English and
// Traditional Chinese text, localStorage, sound, the modal, and picking the stacked or side layout.
// Everything is on window.CardUI. localStorage keys all start with "cards-".
(function () {
  const D = window.Deck;
  const $ = s => document.querySelector(s);

  // ---------- storage ----------
  const store = {
    get(k) { try { return localStorage.getItem('cards-' + k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem('cards-' + k, v); } catch {} },
    del(k) { try { localStorage.removeItem('cards-' + k); } catch {} },
    json(k) { try { return JSON.parse(localStorage.getItem('cards-' + k)); } catch { return null; } },
    setJson(k, v) { this.set(k, JSON.stringify(v)); },
  };

  // ---------- text ----------
  // Text every card game uses; each game passes its own STRINGS to i18n(), which win over these.
  const COMMON = {
    en: {
      log: '📝 Log', logTitle: 'Log of this hand', logNote: 'Everything that happened, as text. Copy it and paste it into an AI chat to ask how you could have played better.', copy: 'Copy', copied: 'Copied ✓', back: 'Back',
      lang: '中文', look: 'Look', ok: 'OK', cancel: 'Cancel', menu: 'Menu', rules: 'How to play', newGame: 'New game',
      allGames: 'All card games', you: 'You', next: 'Next deal', playAgain: 'Play again',
      pool: ['Ming', 'Fong', 'Keung', 'Chun', 'Wah', 'Ling', 'Kit', 'Mei', 'Fai', 'Sze', 'Wai', 'Yan', 'Ho', 'Kei', 'Shan', 'Lun'],
    },
    'zh-Hant': {
      log: '📝 記錄', logTitle: '這一局的記錄', logNote: '這一局發生的一切（英文文字）。複製後貼到 AI 對話，問它你可以怎樣打得更好。', copy: '複製', copied: '已複製 ✓', back: '返回',
      lang: 'EN', look: '外觀', ok: '知道了', cancel: '取消', menu: '主選單', rules: '玩法', newGame: '新遊戲',
      allGames: '所有撲克遊戲', you: '你', next: '下一局', playAgain: '再玩一次',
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

  // ---------- card faces ----------
  // A card is 100 × 140: rank and a small suit at the top left (visible when cards overlap sideways),
  // a suit at the top right (visible when they overlap downwards), and a big suit (or a framed J/Q/K)
  // in the middle. Faces are CSS classes .c0 ... .c51 with SVG backgrounds.
  const RED = '#c8102e', BLACK = '#17182b';
  const SUIT_PATH = [
    'M50 2 L92 50 L50 98 L8 50 Z',
    'M29 28 a21 21 0 1 0 42 0 a21 21 0 1 0 -42 0 Z M6 60 a21 21 0 1 0 42 0 a21 21 0 1 0 -42 0 Z M52 60 a21 21 0 1 0 42 0 a21 21 0 1 0 -42 0 Z M38 54 a12 12 0 1 0 24 0 a12 12 0 1 0 -24 0 Z M50 52 C49 77 42 89 29 97 L71 97 C58 89 51 77 50 52 Z',
    'M50 94 C22 70 4 54 4 32 C4 15 16 4 30 4 C40 4 46 10 50 18 C54 10 60 4 70 4 C84 4 96 15 96 32 C96 54 78 70 50 94 Z',
    'M50 3 C24 28 5 44 5 63 C5 77 16 86 28 86 C37 86 43 82 47 76 C46 85 41 92 32 97 L68 97 C59 92 54 85 53 76 C57 82 63 86 72 86 C84 86 95 77 95 63 C95 44 76 28 50 3 Z',
  ];
  const suitSVG = (s, cx, cy, size, fill) =>
    `<path d="${SUIT_PATH[s]}" fill="${fill}" transform="translate(${cx - size / 2} ${cy - size / 2}) scale(${size / 100})"/>`;
  const FONT = "system-ui,-apple-system,'Segoe UI',Arial,sans-serif";
  function faceSVG(c) {
    const r = D.rank(c), s = D.suit(c), col = D.isRed(c) ? RED : BLACK, lab = D.RANKS[r];
    let g = `<text x="${lab === '10' ? 3 : 7}" y="35" font-family="${FONT}" font-size="38" font-weight="800" fill="${col}"${lab === '10' ? ' letter-spacing="-4"' : ''}>${lab}</text>`;
    g += suitSVG(s, 20, 53, 25, col) + suitSVG(s, 82, 19, 24, col);
    if (r > 10) {
      g += `<rect x="25" y="70" width="58" height="62" rx="6" fill="none" stroke="${col}" stroke-width="3"/>` +
        `<text x="54" y="114" font-family="${FONT}" font-size="46" font-weight="800" fill="${col}" text-anchor="middle">${lab}</text>`;
    } else {
      g += suitSVG(s, 54, 100, r === 1 ? 64 : 54, col);
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 140">${g}</svg>`;
  }
  (function injectFaces() {
    let css = '';
    for (let c = 0; c < 52; c++) css += `.c${c}{background-image:url("data:image/svg+xml,${encodeURIComponent(faceSVG(c))}")}\n`;
    css += `.slot.s0::after,.slot.s1::after,.slot.s2::after,.slot.s3::after{content:"";position:absolute;inset:22%;background:no-repeat center/contain}\n`;
    for (let s = 0; s < 4; s++) {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${suitSVG(s, 50, 50, 100, 'rgba(255,255,255,.28)')}</svg>`;
      css += `.slot.s${s}::after{background-image:url("data:image/svg+xml,${encodeURIComponent(svg)}")}\n`;
    }
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  })();
  // A card's HTML: a face (c = 0..51) or a back (c = null). Extra classes and attributes optional.
  const cardH = (c, cls = '', attrs = '') =>
    c == null ? `<i class="pc back ${cls}" ${attrs}></i>` : `<i class="pc c${c} ${cls}" data-c="${c}" ${attrs}></i>`;

  // ---------- looks (../../looks.js): the table and the card backs, shared by all the card games ----------
  if (window.Looks) {
    Looks.setup({ key: 'cards-look', options: [
      { id: 'table', name: { en: 'Table', 'zh-Hant': '枱面' }, choices: [
        { id: 'green', name: { en: 'Green felt', 'zh-Hant': '綠色枱布' }, swatch: 'radial-gradient(circle at 50% 35%, #1d7a5a, #135740 55%, #0a3527)' },
        { id: 'blue', name: { en: 'Blue felt', 'zh-Hant': '藍色枱布' }, swatch: 'radial-gradient(circle at 50% 35%, #2d68a8, #1c477e 55%, #0d2749)' },
        { id: 'wine', name: { en: 'Wine red', 'zh-Hant': '酒紅色' }, swatch: 'radial-gradient(circle at 50% 35%, #943250, #651d35 55%, #360d1b)' },
        { id: 'wood', name: { en: 'Wood', 'zh-Hant': '木紋色' }, swatch: 'radial-gradient(circle at 50% 35%, #93633a, #654226 55%, #352211)' },
        { id: 'charcoal', name: { en: 'Charcoal', 'zh-Hant': '炭灰色' }, swatch: 'radial-gradient(circle at 50% 35%, #50565f, #32363c 55%, #18191c)' }] },
      { id: 'back', name: { en: 'Card backs', 'zh-Hant': '牌背' }, choices: [
        { id: 'blue', name: { en: 'Blue', 'zh-Hant': '藍色' }, swatch: '#2c4f9e repeating-linear-gradient(45deg, rgba(255,255,255,.2) 0 6px, transparent 0 12px)' },
        { id: 'red', name: { en: 'Red', 'zh-Hant': '紅色' }, swatch: '#a92539 repeating-linear-gradient(45deg, rgba(255,255,255,.2) 0 6px, transparent 0 12px)' },
        { id: 'green', name: { en: 'Green', 'zh-Hant': '綠色' }, swatch: '#1d7046 repeating-linear-gradient(45deg, rgba(255,255,255,.2) 0 6px, transparent 0 12px)' },
        { id: 'gold', name: { en: 'Black and gold', 'zh-Hant': '黑金色' }, swatch: '#23232b repeating-linear-gradient(45deg, rgba(255,204,92,.5) 0 6px, transparent 0 12px)' }] },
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
    card: () => noise(0.06, 0.08),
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
  const faceText = h => h.replace(/<i class="pc c(\d+)[^>]*><\/i>/g, (_, c) => D.label(+c) + ' ').replace(/<i class="pc back[^>]*><\/i>/g, '[card] ');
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
  // (which sizes the board and returns how big the cards came out) make the cards bigger.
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

  window.CardUI = {
    $, store, i18n, t, en, applyText, toggleLang, get lang() { return I.lang; }, pickNames, nameOf,
    faceSVG, cardH, audio, SFX, setupMute, showModal, hideModal, modalOpen, info, showLog, inEnglish, htmlToText, confirm, layout, remPx, wait,
  };
})();
