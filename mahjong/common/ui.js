'use strict';
// Page helpers shared by the mahjong games: tile faces (SVG drawn here, no image files), English and
// Traditional Chinese text, localStorage, sound, the modal and the stacked or side layout. Everything is
// on window.MahjongUI. localStorage keys all start with "mahjong-"; the language and sound choices are
// shared by all the games.
(function () {
  const $ = s => document.querySelector(s);

  // ---------- storage ----------
  const store = {
    get(k) { try { return localStorage.getItem('mahjong-' + k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem('mahjong-' + k, v); } catch {} },
    del(k) { try { localStorage.removeItem('mahjong-' + k); } catch {} },
    json(k) { try { return JSON.parse(localStorage.getItem('mahjong-' + k)); } catch { return null; } },
    setJson(k, v) { this.set(k, JSON.stringify(v)); },
  };

  // ---------- text ----------
  // Text every game uses; each game passes its own strings to i18n(), which win over these.
  const COMMON = {
    en: { log: '📝 Log', logTitle: 'Log of this hand', logNote: 'Everything that happened, as text. Copy it and paste it into an AI chat to ask how you could have played better.', copy: 'Copy', copied: 'Copied ✓', back: 'Back', lang: '中文', look: 'Look', ok: 'Got it', cancel: 'Cancel', menu: 'Menu', games: 'All mahjong games', you: 'You',
      winds: ['East', 'South', 'West', 'North'] },
    'zh-Hant': { log: '📝 記錄', logTitle: '這一局的記錄', logNote: '這一局發生的一切（英文文字）。複製後貼到 AI 對話，問它你可以怎樣打得更好。', copy: '複製', copied: '已複製 ✓', back: '返回', lang: 'EN', look: '外觀', ok: '知道了', cancel: '取消', menu: '主選單', games: '所有麻將遊戲', you: '你',
      winds: ['東', '南', '西', '北'] },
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
  function i18n(...sets) {
    const en = { ...COMMON.en }, zh = { ...COMMON['zh-Hant'] };
    for (const s of sets) { Object.assign(en, s.en); Object.assign(zh, s['zh-Hant']); }
    I.strings = { en, 'zh-Hant': zh };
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

  // ---------- tile faces (SVG, generated once) ----------
  // A face is 60 × 80; .k0 ... .k41 are CSS classes with the faces as backgrounds (see tiles.js for kinds).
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
    6: grid([18, 42], [15, 46, 67], 8.5, [GREEN, RED, RED]), // the green pair apart, the red four together
    7: [[14, 11, 7, GREEN], [30, 21, 7, GREEN], [46, 31, 7, GREEN]].concat(grid([18, 42], [51, 69], 7.5, RED)),
    8: grid([18, 42], [11, 30, 50, 69], 7.6, BLUE),
    9: grid([13, 30, 47], [15, 40, 65], 7.6, [BLUE, RED, GREEN]),
  };
  const stick = ([x, y, h, col, tilt]) => {
    const dark = col === RED ? '#861a1f' : '#0b5530';
    if (tilt) return `<g transform="rotate(${tilt} ${x} ${y})">${stick([x, y, h, col])}</g>`;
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
    // 8: an M over a W, the outer sticks upright and the inner ones leaning together, as on real tiles.
    8: [[11, 23, 26, GREEN], [24, 23, 26, GREEN, 22], [36, 23, 26, GREEN, -22], [49, 23, 26, GREEN],
      [11, 57, 26, GREEN], [24, 57, 26, GREEN, -22], [36, 57, 26, GREEN, 22], [49, 57, 26, GREEN]],
    9: sticks([15, 30, 45], [14, 40, 66], 21, (i, j) => (j === 1 ? RED : GREEN)),
  };
  // 1 bamboo: a bird on a bamboo perch, its long tail feathers hanging down behind it.
  const feather = (cx, cy, a) => `<g transform="rotate(${a} ${cx} ${cy})">` +
    `<ellipse cx="${cx}" cy="${cy}" rx="4.2" ry="13" fill="${GREEN}"/>` +
    `<circle cx="${cx}" cy="${cy + 7}" r="2.6" fill="${BLUE}"/><circle cx="${cx}" cy="${cy + 7}" r="1.1" fill="#e2b13c"/></g>`;
  const BIRD = feather(36, 58, -32) + feather(42, 55, -52) + feather(30, 61, -10) +
    `<rect x="8" y="57" width="40" height="5.5" rx="2.75" fill="${GREEN}"/>` +
    `<rect x="27" y="56" width="2.2" height="7.5" rx="1.1" fill="#0b5530"/>` +
    `<path d="M24 50 l-1 8 M31 50 l1 8" stroke="#8a5a1e" stroke-width="1.8" stroke-linecap="round"/>` +
    `<ellipse cx="28" cy="38" rx="11" ry="14" transform="rotate(25 28 38)" fill="${GREEN}"/>` +
    `<path d="M25 33 q12 -2 15 14 q-10 0 -15 -14z" fill="${BLUE}"/>` +
    `<path d="M22 27 q-2 -6 2 -10" stroke="${RED}" stroke-width="7" fill="none" stroke-linecap="round"/>` +
    `<circle cx="22" cy="16" r="7" fill="${RED}"/>` +
    `<path d="M15.5 14.5 l-7 3 l7 2z" fill="#e2b13c"/>` +
    `<circle cx="20.5" cy="14.5" r="2.2" fill="#fbf7ea"/><circle cx="20.2" cy="14.6" r="1.1" fill="${INK}"/>` +
    `<path d="M23 9.5 l-1 -5 M26 10.5 l2 -4.5 M28.5 13 l4 -3" stroke="${RED}" stroke-width="1.6" stroke-linecap="round"/>` +
    `<circle cx="21.8" cy="4" r="1.5" fill="${RED}"/><circle cx="28.3" cy="5.6" r="1.5" fill="${RED}"/><circle cx="33" cy="9.6" r="1.5" fill="${RED}"/>`;
  function faceSVG(k) {
    let s = '';
    if (k < 9) s = text(30, 23, 27, INK, '一二三四五六七八九'[k]) + text(30, 57, 31, RED, '萬');
    else if (k < 18) s = DOTS[k - 8].map(dot).join('');
    else if (k < 27) {
      s = k === 18 ? BIRD : BAMBOO[k - 17].map(stick).join('');
    } else if (k < 31) s = text(30, 41, 44, INK, '東南西北'[k - 27]);
    else if (k === 31) s = text(30, 41, 46, RED, '中');
    else if (k === 32) s = text(30, 41, 46, GREEN, '發');
    else if (k === 33) s = `<rect x="12" y="13" width="36" height="54" rx="4" fill="none" stroke="${BLUE}" stroke-width="4"/><rect x="18" y="19" width="24" height="42" rx="2" fill="none" stroke="${BLUE}" stroke-width="1.6"/>`;
    else {
      const season = k >= 38, col = season ? '#1f6fb2' : '#b5306e';
      s = text(12, 13, 15, col, ((k - 34) % 4) + 1) + text(32, 46, 32, col, (season ? '春夏秋冬' : '梅蘭菊竹')[(k - 34) % 4]) +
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

  // ---------- sound (WebAudio synth, no files) ----------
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
    bad: () => tone(180, .18, 'square', .04),
    win: () => [0, 4, 7, 12, 16].forEach((s, i) => tone(523 * Math.pow(2, s / 12), .3, 'triangle', .08, i * .09)),
    lose: () => [7, 4, 0].forEach((s, i) => tone(392 * Math.pow(2, s / 12), .3, 'triangle', .06, i * .14)),
  };

  // ---------- spoken calls (clips, or the device's own speech voices) ----------
  // sayCall(key, seat, backup): call "pon", "chi", "ron"... in a cartoon voice, a little different for each
  // player. A clip (common/voice/<clips>/<key>.mp3, a slow, normal voice) is played fast, which raises the
  // whole voice like helium. Without a clip, the device's voice for the game's language speaks with its
  // pitch raised. backup (a chime) runs instead when calls are off or there is no voice either.
  // calls: { clips?: folder; langs: language prefixes, best first; words: { key: text to speak } }, from the game.
  const HELIUM = [1.75, 1.9, 1.6, 1.82];
  const clips = {};
  let clipNode = null;
  function loadClips() {
    const OAC = window.OfflineAudioContext;
    if (!calls || !calls.clips || !OAC) return;
    const dec = new OAC(1, 1, 44100); // decodes without needing a tap first
    for (const k of Object.keys(calls.words)) {
      fetch(`../common/voice/${calls.clips}/${k}.mp3`).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); })
        .then(b => dec.decodeAudioData(b)).then(b => { clips[k] = b; }).catch(() => {}); // then the device's voice
    }
  }
  function playClip(key, seat) {
    const a = clips[key] && audio(); if (!a) return false;
    const n = a.createBufferSource(), g = a.createGain();
    n.buffer = clips[key]; n.playbackRate.value = HELIUM[seat]; g.gain.value = .7;
    n.connect(g).connect(a.destination); n.start();
    clipNode = n;
    return true;
  }
  const PITCH = [1.75, 2, 1.5, 1.9], RATE = [1.05, 1.15, 1, 1.1];
  // Apple's novelty and male voices, which don't sound like children: used only if there is nothing else.
  const ODD = /^(Eddy|Flo|Grandma|Grandpa|Reed|Rocko|Sandy|Shelley|Otoya|Hattori)\b/i;
  let calls = null, speaking = null, primed = false;
  const synth = () => window.speechSynthesis;
  const voices = () => { try { return synth().getVoices(); } catch { return []; } };
  function setupCalls(c) { calls = c; loadClips(); voices(); } // asking once makes Chrome start loading its list
  function pickVoice() {
    const all = voices();
    for (const l of calls.langs) {
      const vs = all.filter(v => v.lang.replace('_', '-').toLowerCase().startsWith(l));
      // On-device voices first: online ones start late and may ignore the pitch.
      if (vs.length) return vs.sort((a, b) => (ODD.test(a.name) - ODD.test(b.name)) || (b.localService - a.localService))[0];
    }
    return null;
  }
  function hush() { speaking = null; if (clipNode) { try { clipNode.stop(); } catch {} clipNode = null; } try { synth().cancel(); } catch {} }
  function sayCall(key, seat, backup = () => {}) {
    if (muted) return;
    const on = !window.Looks || Looks.get('voice') !== 'off';
    if (on && clipNode) hush();
    if (on && playClip(key, seat)) return;
    const v = on && calls && calls.words[key] && window.SpeechSynthesisUtterance && pickVoice();
    if (!v) { backup(); return; }
    const u = new SpeechSynthesisUtterance(calls.words[key]);
    u.voice = v; u.lang = v.lang; u.pitch = PITCH[seat]; u.rate = RATE[seat];
    let started = false;
    const fail = () => { if (started || speaking !== u) return; hush(); if (!muted) backup(); };
    u.onstart = () => { started = true; };
    u.onerror = fail;
    if (synth().speaking || synth().pending) hush();
    speaking = u; // also keeps it from being garbage collected before it is spoken
    synth().speak(u);
    setTimeout(fail, 600);
  }
  // iPhone/iPad only speak once a tap has started speech: say nothing, silently, on the first tap.
  ['touchend', 'click', 'keydown'].forEach(e => addEventListener(e, () => {
    if (primed || muted || !calls || !window.SpeechSynthesisUtterance || !synth()) return;
    primed = true;
    const u = new SpeechSynthesisUtterance(' '); u.volume = 0; synth().speak(u);
  }, true));
  document.addEventListener('visibilitychange', () => { if (document.hidden && speaking) hush(); });

  const isMuted = () => muted;
  function setMuted(v) { muted = !!v; store.set('muted', muted ? '1' : '0'); }
  function setupMute(btn) {
    btn.classList.toggle('off', muted);
    btn.addEventListener('click', () => { muted = !muted; store.set('muted', muted ? '1' : '0'); btn.classList.toggle('off', muted); if (muted) hush(); });
  }

  // ---------- modal ----------
  // showModal(title, html, [[label, fn, primary, stay], ...], { wide, left, dismiss }): a button closes the box
  // and then runs fn, unless stay (fn runs and the box stays open). dismiss lets Esc or a tap outside the
  // box close it; a function there runs after.
  let modalDismiss = null;
  function showModal(title, body, actions, opt = {}) {
    const m = $('#modal');
    modalDismiss = opt.dismiss || null;
    m.querySelector('.card').classList.toggle('wide', !!opt.wide);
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
    m.querySelector('.card').scrollTop = 0;
  }
  const hideModal = () => $('#modal').classList.add('hidden');
  const modalOpen = () => !$('#modal').classList.contains('hidden');
  function dismissModal() {
    if (!modalOpen() || !modalDismiss) return;
    const d = modalDismiss; hideModal();
    if (typeof d === 'function') d();
  }
  const info = (title, body) => showModal(title, body, [[t('ok'), null, true]], { left: true, dismiss: true });
  window.addEventListener('keydown', e => { if (e.key === 'Escape') dismissModal(); });
  $('#modal').addEventListener('click', e => { if (e.target.id === 'modal') dismissModal(); });

  // ---------- the round's log ----------
  // inEnglish(fn): run fn with the page's text in English (the log is always in English, for an AI to read).
  function inEnglish(fn) { const l = I.lang; I.lang = 'en'; try { return fn(); } finally { I.lang = l; } }
  // A tile in log text: 1m-9m characters, 1p-9p dots, 1s-9s bamboo, winds, dragons, flowers and seasons.
  const HONOURS = ['East', 'South', 'West', 'North', 'Red', 'Green', 'White',
    'Plum', 'Orchid', 'Chrysanthemum', 'Bamboo', 'Spring', 'Summer', 'Autumn', 'Winter'];
  const tileText = k => (k < 27 ? (k % 9 + 1) + 'mps'[Math.floor(k / 9)] : HONOURS[k - 27]);
  const faceText = h => h.replace(/<i class="tile k(\d+)[^"]*"><\/i>/g, (_, k) => tileText(+k) + ' ').replace(/<i class="tile back[^"]*"><\/i>/g, '[hidden] ');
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

  // ---------- looks (../../looks.js): the table and the tile backs, shared by every mahjong game ----------
  // Solitaire adds its lighting (extra options) and redraws its 3D board when a look changes (onChange).
  const swTable = (a, b, c) => `radial-gradient(circle at 50% 35%, ${a}, ${b} 55%, ${c})`;
  const TABLES = [['green', '#1f7a4e', '#13573a', '#0a3424', 'Green felt', '綠色枱布'], ['blue', '#2d68a8', '#1c477e', '#0d2749', 'Blue felt', '藍色枱布'],
    ['wine', '#943250', '#651d35', '#360d1b', 'Wine red', '酒紅色'], ['wood', '#93633a', '#654226', '#352211', 'Wood', '木紋色'],
    ['charcoal', '#50565f', '#32363c', '#18191c', 'Charcoal', '炭灰色']];
  // Each back: [id, light, dark, edge (the colour under a tile), English, Chinese].
  const BACKS = [['green', '#46b883', '#1c7a50', '#1c6a47', 'Green', '綠色'], ['blue', '#5a8fe0', '#2456a8', '#1f4a8c', 'Blue', '藍色'],
    ['orange', '#f6a64a', '#c9641a', '#a95314', 'Orange', '橙色'], ['red', '#e0606a', '#a8202c', '#8a1a24', 'Red', '紅色']];
  function setupLooks(extra = [], onChange) {
    if (!window.Looks) return;
    Looks.setup({ key: 'mahjong-look', onChange, options: [
      { id: 'table', name: { en: 'Table', 'zh-Hant': '枱面' },
        choices: TABLES.map(([id, a, b, c, en, zh]) => ({ id, name: { en, 'zh-Hant': zh }, swatch: swTable(a, b, c) })) },
      { id: 'back', name: { en: 'Tile backs', 'zh-Hant': '牌背' },
        choices: BACKS.map(([id, hi, lo, edge, en, zh]) => ({ id, name: { en, 'zh-Hant': zh },
          swatch: `linear-gradient(180deg, #fbf7ea 0 55%, ${edge} 55%), linear-gradient(160deg, ${hi}, ${lo})` })) },
      ...extra] });
  }
  // The chosen back's colours, for drawing (Solitaire's 3D tiles).
  const backColors = () => { const b = BACKS.find(x => window.Looks && x[0] === Looks.get('back')) || BACKS[0]; return { hi: b[1], lo: b[2], edge: b[3] }; };
  document.addEventListener('click', e => { if (e.target.closest('[data-looks]') && window.Looks) info(t('look'), Looks.panel()); });

  // ---------- layout ----------
  // Put the top bar above the board, or as a column beside it (#game.side), whichever lets fit() (which
  // sizes the board and returns how big the tiles came out) make the tiles bigger.
  function layout(fit) {
    const g = $('#game'), wrap = $('#boardWrap');
    const pick = () => {
      if (g.classList.contains('hidden')) return;
      g.classList.remove('side'); const stacked = fit();
      g.classList.add('side'); const beside = fit();
      if (beside <= stacked * 1.03) { g.classList.remove('side'); fit(); }
    };
    window.addEventListener('resize', pick);
    new ResizeObserver(() => { if (!g.classList.contains('hidden')) fit(); }).observe(wrap);
    return pick;
  }
  const remPx = () => parseFloat(getComputedStyle(document.documentElement).fontSize);
  const signed = n => (n > 0 ? '+' + n : String(n));
  const sign = n => (n > 0 ? 'pos' : n < 0 ? 'neg' : '');

  window.MahjongUI = {
    $, store, i18n, t, en, applyText, toggleLang, get lang() { return I.lang; }, get strings() { return I.strings[I.lang]; },
    faceSVG, tileH, backH, audio, SFX, setupMute, isMuted, setMuted, setupLooks, backColors, setupCalls, sayCall, showModal, hideModal, modalOpen, info, showLog, inEnglish, htmlToText, tileText, layout, remPx, signed, sign,
  };
})();
