'use strict';
// Mahjong solitaire (麻將對對碰): the page. Layouts, free tiles and dealing live in logic.js (Solitaire);
// tile faces, text, sound and the modal in ../common/ui.js (MahjongUI).
(function () {
  const S = window.Solitaire, U = window.MahjongUI, { $, t, store, SFX } = U;

  U.i18n({
    en: {
      title: 'Mahjong Solitaire', tagline: 'Take away matching pairs of free tiles', continue: 'Continue', howTo: 'How to play',
      tilesLeft: '{n} tiles', pairsNow: '{n} pairs to take', noPairs: 'No pairs',
      names: { cross: 'Cross', pyramid: 'Pyramid', towers: 'Twin Towers', butterfly: 'Butterfly', mountain: 'Mountain' },
      sizeDesc: '{n} tiles', easy: 'easier', hard: 'harder',
      light: 'Light up free tiles:', sound: 'Sound:', on: 'On', off: 'Off',
      stats: 'Boards cleared: {w} of {n}',
      hint: 'Hint', undo: 'Undo', shuffle: 'Shuffle', menu: 'Menu', view: 'Change view',
      no3d: 'This browser can’t show the 3D board. Try another browser, or turn on hardware acceleration.',
      clearedTitle: 'Board cleared!', clearedBody: 'Well done: every tile is gone.', playAgain: 'New board',
      stuckTitle: 'No more pairs', stuckBody: 'No two free tiles match. Shuffle the tiles that are left, or undo.',
      cantShuffle: 'The tiles left can’t be cleared in any order, because some still lie on top of others. Undo a few pairs and try another way.',
      newQ: 'Start a new board?', newBody: 'The board in progress will be lost.', startNew: 'Start over',
      howBody: `<p><b>Goal:</b> clear the board by taking away tiles <b>in matching pairs</b>.</p>
<p><b>Free tiles:</b> you can only take a tile that has <b>nothing on top of it</b> and is <b>open on its left or right side</b>. With “light up free tiles” on, the others are shaded.</p>
<p><b>Matching:</b> tap one free tile, then another just like it. Any two <b>flowers</b> match each other, and so do any two <b>seasons</b>.</p>
<p><b>Turning the board:</b> drag anywhere on the board to turn it and look from another side. 👁 switches between the slanted view and looking straight down, where the tiles are easiest to read.</p>
<p>💡 shows a pair you can take. ↶ undoes the last pair (or shuffle). 🔀 shuffles the tiles that are left when you are stuck. Every new board can be cleared. The game is saved as you play.</p>`,
    },
    'zh-Hant': {
      title: '麻將對對碰', tagline: '把可以拿走的相同麻將牌兩張兩張拿走', continue: '繼續遊戲', howTo: '玩法',
      tilesLeft: '餘 {n} 張', pairsNow: '可拿 {n} 對', noPairs: '沒有可拿的對子',
      names: { cross: '十字', pyramid: '金字塔', towers: '雙塔', butterfly: '蝴蝶', mountain: '大山' },
      sizeDesc: '{n} 張牌', easy: '較易', hard: '較難',
      light: '標示可拿的牌：', sound: '聲音：', on: '開', off: '關',
      stats: '已完成 {w} 局（共 {n} 局）',
      hint: '提示', undo: '還原', shuffle: '洗牌', menu: '主選單', view: '轉換視角',
      no3d: '這個瀏覽器不能顯示立體牌陣。請試用其他瀏覽器，或開啟硬件加速。',
      clearedTitle: '全部清除！', clearedBody: '做得好：所有牌都拿走了。', playAgain: '新一局',
      stuckTitle: '沒有可拿的對子', stuckBody: '可拿的牌之中沒有相同的一對。可以把剩下的牌洗一洗，或者還原一步。',
      cantShuffle: '剩下的牌有些疊在別的牌上面，怎樣洗都清不完。請還原幾步，換個方法再試。',
      newQ: '開新一局？', newBody: '目前這一局會被放棄。', startNew: '重新開始',
      howBody: `<p><b>目標：</b>把牌<b>兩張相同的一對</b>拿走，直到清光整個牌陣。</p>
<p><b>可拿的牌：</b>只可以拿<b>上面沒有牌</b>、而且<b>左邊或右邊空着</b>的牌。開了「標示可拿的牌」，其他牌會變暗。</p>
<p><b>配對：</b>先點一張可拿的牌，再點另一張相同的牌。任何兩張<b>花牌</b>（梅蘭菊竹）可以配對，任何兩張<b>季節牌</b>（春夏秋冬）也可以。</p>
<p><b>轉動牌陣：</b>在牌陣上拖動可以轉動它，從其他方向看。👁 在斜看和從正上方看之間切換，從上面看最容易看清楚牌面。</p>
<p>💡 會指出一對可以拿的牌。↶ 還原上一對（或上一次洗牌）。卡住時按 🔀 把剩下的牌洗一洗。每一局開始時都一定可以清完。遊戲會自動儲存。</p>`,
    },
  });

  // The Look: the table and tile backs every mahjong game shares, plus the 3D board's lighting.
  const sw = (a, b) => `radial-gradient(circle at 35% 30%, ${a}, ${b})`;
  U.setupLooks([{ id: 'lighting', name: { en: 'Lighting', 'zh-Hant': '燈光' }, choices: [
    { id: 'day', name: { en: 'Daylight', 'zh-Hant': '日光' }, swatch: sw('#ffffff', '#9fb8a8') },
    { id: 'warm', name: { en: 'Warm lamp', 'zh-Hant': '暖燈' }, swatch: sw('#ffe2b0', '#a8683a') },
    { id: 'evening', name: { en: 'Evening', 'zh-Hant': '黃昏' }, swatch: sw('#ffd9a0', '#2a3260') },
    { id: 'studio', name: { en: 'Bright', 'zh-Hant': '明亮' }, swatch: sw('#ffffff', '#dfe5ea') }] }],
  () => applyLook());

  // ---------- state ----------
  let B = null;          // the board (see logic.js deal), saved as it is played
  let nb = null;         // neighbours of each place
  let sel = -1;          // the tile you picked
  let hint = null;       // a pair being shown
  let light = store.get('solitaire-light') !== '0';
  const SAVE = 'solitaire-save';
  const save = () => store.setJson(SAVE, { layout: B.layout, flip: B.flip, kinds: B.kinds, gone: B.gone, history: B.history, shuffles: B.shuffles });
  function loadSave() {
    const g = store.json(SAVE);
    if (!g || !S.LAYOUTS[g.layout] || !Array.isArray(g.kinds)) return null;
    const ps = S.places(g.layout, g.flip);
    return ps.length === g.kinds.length ? { ...g, ps } : null;
  }
  const stats = () => { const s = store.json('solitaire-stats'); return s && s.n >= 0 ? s : { n: 0, w: 0 }; };

  // ---------- the 3D board (three.js) ----------
  // Tiles lie on the table: x across, z towards you, y up. A tile is 1 wide, 1.3 deep and TH thick; layout
  // half-steps are half a tile. The camera looks at the middle from (az, el) and is fitted to the board
  // every time it moves, so the whole board always fills the space.
  const TW = 1, TD = 1.3, TH = 0.62, GAP = 0.03;
  const VIEWS = { iso: { az: Math.PI / 4, el: Math.atan(1 / Math.SQRT2) }, top: { az: 0, el: 1.53 } };
  const saved = U.store.get('solitaire-view') === 'top' ? 'top' : 'iso';
  const view = { ...VIEWS[saved], name: saved, auto: true };
  let renderer = null, scene, camera, group, meshes = [], ppu = 0, frame = 0;
  const anims = new Map(); // tile index -> { kind, t0 }
  const IVORY = '#fbf7ea';
  let BACK = U.backColors().lo; // the tile backs' colour (the Look's "Tile backs")
  // Lighting (the Look's "Lighting"): the sky and ground light, the sun's colour, strength and place, and how dark shadows are.
  const LIGHTS = {
    day: { sky: 0xffffff, ground: 0x4a6a58, amb: 2.2, sun: 0xffffff, power: 1.6, at: [-6, 14, 8], shade: 0.3 },
    warm: { sky: 0xfff0d8, ground: 0x5a4030, amb: 1.7, sun: 0xffc27a, power: 2.1, at: [-11, 9, 6], shade: 0.38 },
    evening: { sky: 0xd3daf8, ground: 0x4a4c60, amb: 2.0, sun: 0xffd9a0, power: 2.0, at: [12, 8, -3], shade: 0.45 },
    studio: { sky: 0xffffff, ground: 0xd8dde3, amb: 2.9, sun: 0xffffff, power: 0.7, at: [1, 20, 3], shade: 0.14 },
  };
  let hemi = null, sun = null, floor = null;

  // Faces: each kind's SVG drawn on a canvas once; the sides are ivory over a green back.
  const textures = {};
  function canvasTexture(draw, w, h) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
    return tx;
  }
  function loadFaces() {
    return Promise.all(Array.from({ length: 42 }, (_, k) => new Promise(res => {
      const img = new Image();
      img.onload = () => { textures[k] = canvasTexture((g, w, h) => {
        g.fillStyle = IVORY; g.fillRect(0, 0, w, h);
        g.drawImage(img, w * .04, h * .04, w * .92, h * .92);
      }, 240, 312); res(); };
      img.onerror = res;
      img.src = 'data:image/svg+xml,' + encodeURIComponent(U.faceSVG(k));
    })));
  }
  let sideTex = null;
  function setup3D() {
    if (renderer) return true;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { return false; }
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    $('#boardWrap').appendChild(renderer.domElement);
    scene = new THREE.Scene();
    camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
    hemi = new THREE.HemisphereLight();
    scene.add(hemi);
    sun = new THREE.DirectionalLight();
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 50 });
    scene.add(sun);
    floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ opacity: 0.3 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
    scene.add(floor);
    setupPointer(renderer.domElement);
    applyLook();
    return true;
  }
  // The sides of a tile: ivory over its coloured back.
  const makeSideTex = () => canvasTexture((g, w, h) => {
    g.fillStyle = IVORY; g.fillRect(0, 0, w, h);
    g.fillStyle = BACK; g.fillRect(0, h * .62, w, h * .38);
    g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(0, h * .6, w, h * .04);
  }, 16, 64);
  // Follow the Look: lighting, and the tile backs' colour.
  function applyLook() {
    if (!renderer) return;
    const L = LIGHTS[window.Looks && Looks.get('lighting')] || LIGHTS.day;
    hemi.color.set(L.sky); hemi.groundColor.set(L.ground); hemi.intensity = L.amb;
    sun.color.set(L.sun); sun.intensity = L.power; sun.position.set(...L.at);
    floor.material.opacity = L.shade;
    const back = U.backColors().lo;
    if (back !== BACK || !sideTex) {
      BACK = back;
      if (sideTex) sideTex.dispose();
      sideTex = makeSideTex();
      for (const m of meshes) for (const k of [0, 1, 4, 5]) m.material[k].map = sideTex;
    }
    if (B && group) paint(); else render();
  }
  const geometry = () => (geometry.g ||= new THREE.RoundedBoxGeometry(TW, TH, TD, 3, 0.09));
  function build() {
    if (group) scene.remove(group);
    group = new THREE.Group(); meshes = []; anims.clear();
    const xs = B.ps.map(p => p.x), ys = B.ps.map(p => p.y);
    const cx = (Math.min(...xs) + Math.max(...xs) + 2) / 4, cz = (Math.min(...ys) + Math.max(...ys) + 2) / 4;
    B.ps.forEach((p, i) => {
      // Box faces: +x, -x, +y (the face), -y (the back), +z, -z.
      const side = () => new THREE.MeshLambertMaterial({ map: sideTex });
      const top = new THREE.MeshLambertMaterial({ map: textures[B.kinds[i]] });
      const back = new THREE.MeshLambertMaterial({ color: BACK });
      const m = new THREE.Mesh(geometry(), [side(), side(), top, back, side(), side()]);
      m.position.set((p.x / 2 - cx) * (TW + GAP) + TW / 2, p.z * TH + TH / 2, (p.y / 2 - cz) * (TD + GAP) + TD / 2);
      m.castShadow = m.receiveShadow = true;
      m.userData = { i, y: m.position.y };
      group.add(m); meshes.push(m);
    });
    scene.add(group);
    fit();
    render();
  }
  // Where the camera sits for a view, and the board's extent as seen from there.
  function aim(cam, v) {
    const d = 60;
    cam.position.set(Math.sin(v.az) * Math.cos(v.el) * d, Math.sin(v.el) * d, Math.cos(v.az) * Math.cos(v.el) * d);
    cam.up.set(0, 1, 0);
    cam.lookAt(0, 0, 0);
    cam.updateMatrixWorld();
  }
  function extent(cam, ps) {
    const xs = ps.map(p => p.x), ys = ps.map(p => p.y);
    const w = ((Math.max(...xs) - Math.min(...xs)) / 2 + 1) * (TW + GAP), dz = ((Math.max(...ys) - Math.min(...ys)) / 2 + 1) * (TD + GAP);
    const h = (Math.max(...ps.map(p => p.z)) + 1) * TH + 0.3;
    const box = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity }, v = new THREE.Vector3();
    for (const x of [-w / 2, w / 2]) for (const y of [0, h]) for (const z of [-dz / 2, dz / 2]) {
      v.set(x, y, z).applyMatrix4(cam.matrixWorldInverse);
      box.x0 = Math.min(box.x0, v.x); box.x1 = Math.max(box.x1, v.x); box.y0 = Math.min(box.y0, v.y); box.y1 = Math.max(box.y1, v.y);
    }
    return box;
  }
  // Pixels per tile width that places ps would get in W × H looking straight down, where turning a layout on
  // its side matters most (from the slanted view it looks much the same either way).
  function scaleFor(ps, W, H) {
    const cam = new THREE.OrthographicCamera(); aim(cam, VIEWS.top);
    const b = extent(cam, ps);
    return Math.min(W / (b.x1 - b.x0), H / (b.y1 - b.y0)) * 0.94;
  }
  function fit() {
    const wrap = $('#boardWrap'), W = wrap.clientWidth, H = wrap.clientHeight;
    if (!W || !H || !B || !renderer) return 0;
    renderer.setSize(W, H);
    // Until you turn it yourself, the slanted view picks the angle (45°, 30° or 20° round) that shows the
    // board biggest: tall phone screens fit a board seen more from the front.
    if (view.name === 'iso' && view.auto) {
      let best = 0;
      for (const deg of [45, 30, 20]) {
        aim(camera, { az: deg * Math.PI / 180, el: VIEWS.iso.el });
        const b = extent(camera, B.ps), k = Math.min(W / (b.x1 - b.x0), H / (b.y1 - b.y0));
        if (k > best * 1.08) { best = k; view.az = deg * Math.PI / 180; }
      }
    }
    aim(camera, view);
    const b = extent(camera, B.ps);
    ppu = Math.min(W / (b.x1 - b.x0), H / (b.y1 - b.y0)) * 0.94;
    const mx = (b.x0 + b.x1) / 2, my = (b.y0 + b.y1) / 2, hw = W / ppu / 2, hh = H / ppu / 2;
    Object.assign(camera, { left: mx - hw, right: mx + hw, top: my + hh, bottom: my - hh });
    camera.updateProjectionMatrix();
    render();
    return ppu;
  }
  const pickLayout = U.layout(fit);

  // Draw a frame now, and keep drawing while something moves.
  function render() {
    if (!renderer || frame) return;
    frame = requestAnimationFrame(tick);
  }
  function tick(now) {
    frame = 0;
    for (const [i, a] of anims) {
      const m = meshes[i], k = Math.min(1, (now - (a.t0 ||= now)) / a.ms);
      if (a.kind === 'out') { m.position.y = m.userData.y + k * 1.5; m.scale.setScalar(1 - k * 0.9); if (k === 1) m.visible = false; }
      if (a.kind === 'shake') m.rotation.y = Math.sin(k * Math.PI * 4) * 0.12 * (1 - k);
      if (k === 1) anims.delete(i);
    }
    renderer.render(scene, camera);
    if (anims.size) render();
  }

  // ---------- drawing ----------
  const DIM = new THREE.Color(0.6, 0.6, 0.6), WHITE = new THREE.Color(1, 1, 1), SEL = new THREE.Color(1, 0.88, 0.45), HINT = new THREE.Color(0.6, 0.9, 1);
  function paint() {
    if (!group) return;
    const free = new Set(S.freeList(nb, B.gone));
    meshes.forEach((m, i) => {
      if (B.gone[i]) { if (!anims.has(i)) m.visible = false; return; }
      m.visible = true; m.scale.setScalar(1);
      m.material[2].map = textures[B.kinds[i]];
      const col = i === sel ? SEL : hint && hint.includes(i) ? HINT : light && !free.has(i) ? DIM : WHITE;
      for (const mat of m.material) mat.color.copy(col);
      if (i !== sel && !(hint && hint.includes(i))) m.material[3].color.set(BACK).multiply(col);
      m.position.y = m.userData.y + (i === sel ? 0.25 : 0);
    });
    const n = S.left(B), mv = S.moves(B, nb).length;
    $('#hud').innerHTML = `<span>${t('tilesLeft', { n })}</span><span class="${mv ? '' : 'neg'}">${mv ? t('pairsNow', { n: mv }) : t('noPairs')}</span>`;
    $('#undoBtn').disabled = !B.history.length;
    render();
  }
  function check() {
    if (!S.left(B)) {
      store.del(SAVE);
      const st = stats(); st.w++; store.setJson('solitaire-stats', st);
      SFX.win();
      setTimeout(() => U.showModal(t('clearedTitle'), `<p>${t('clearedBody')}</p>`, [[t('menu'), toMenu], [t('playAgain'), () => newBoard(B.layout), true]]), 400);
    } else if (!S.moves(B, nb).length) {
      SFX.lose();
      U.showModal(t('stuckTitle'), `<p>${t('stuckBody')}</p>`, [[t('undo'), doUndo], [t('shuffle'), doShuffle, true]]);
    }
  }

  // ---------- input ----------
  // Drag to turn the board; a tap (moving less than a few pixels) picks the tile under it.
  function setupPointer(el) {
    let down = null;
    el.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, az: view.az, el: view.el, drag: false }; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', e => {
      if (!down) return;
      const dx = e.clientX - down.x, dy = e.clientY - down.y;
      if (!down.drag && Math.hypot(dx, dy) < 10) return;
      down.drag = true; view.auto = false;
      view.az = down.az - dx * 0.008;
      view.el = Math.max(0.25, Math.min(1.53, down.el + dy * 0.008));
      fit();
    });
    const up = e => {
      if (down && !down.drag && e.type === 'pointerup') tap(e);
      down = null;
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  }
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function tap(e) {
    if (!B) return;
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(meshes.filter(m => m.visible), false)[0];
    if (hit) pick(hit.object.userData.i);
  }
  function pick(i) {
    U.audio();
    if (B.gone[i]) return;
    if (!S.isFree(nb, B.gone, i)) { SFX.bad(); anims.set(i, { kind: 'shake', ms: 350 }); render(); return; }
    if (sel === i) { sel = -1; paint(); return; }
    if (sel >= 0 && S.take(B, sel, i, nb)) {
      SFX.call();
      for (const j of [sel, i]) anims.set(j, { kind: 'out', ms: 320 });
      sel = -1; hint = null; save(); paint(); check(); return;
    }
    sel = i; SFX.clack(); paint();
  }
  function doHint() {
    const m = S.moves(B, nb);
    if (!m.length) { check(); return; }
    hint = m[0]; sel = -1; paint();
  }
  function doUndo() { if (S.undo(B)) { sel = -1; hint = null; save(); paint(); } }
  function doShuffle() {
    if (!S.reshuffle(B)) {
      // What's left can't be cleared in any order (a tile still sits on another): only undoing helps.
      SFX.bad();
      U.showModal(t('stuckTitle'), `<p>${t('cantShuffle')}</p>`, [[t('playAgain'), () => newBoard(B.layout)], [t('undo'), doUndo, true]]);
      return;
    }
    sel = -1; hint = null; save(); paint(); SFX.flower();
  }
  // Switch between the isometric view and looking straight down.
  function doView() {
    const next = view.name === 'iso' ? 'top' : 'iso';
    Object.assign(view, VIEWS[next], { name: next, auto: true });
    store.set('solitaire-view', next);
    fit();
  }

  // ---------- screens ----------
  function show(id) {
    for (const s of document.querySelectorAll('.screen')) s.classList.toggle('hidden', s.id !== id);
    if (id === 'game') pickLayout();
  }
  const facesReady = loadFaces();
  async function start(board) {
    B = board; nb = S.neighbours(B.ps); sel = -1; hint = null; view.auto = true;
    if (view.name === 'iso') view.az = VIEWS.iso.az;
    U.hideModal();
    if (location.hash !== '#play') history.replaceState(null, '', '#play');
    show('game');
    if (!setup3D()) { U.showModal(t('title'), `<p>${t('no3d')}</p>`, [[t('menu'), toMenu, true]]); return; }
    await facesReady;
    build();
    pickLayout();
    paint();
    check();
  }
  // A new board, turned on its side when that makes the tiles bigger (tall screens).
  async function newBoard(layout) {
    show('game');
    const wrap = $('#boardWrap'), W = wrap.clientWidth || innerWidth, H = wrap.clientHeight || innerHeight;
    const flip = scaleFor(S.places(layout, true), W, H) > scaleFor(S.places(layout, false), W, H) * 1.05;
    const st = stats(); st.n++; store.setJson('solitaire-stats', st);
    const b = S.deal(layout, flip);
    B = b; save();
    await start(b);
  }
  function toMenu() {
    U.hideModal();
    history.replaceState(null, '', location.pathname + location.search);
    renderMenu();
    show('menu');
  }
  function renderMenu() {
    const g = loadSave();
    $('#continueBtn').classList.toggle('hidden', !g);
    if (g) $('#continueDesc').textContent = `${t('names')[g.layout]} · ${t('tilesLeft', { n: g.gone.filter(x => !x).length })}`;
    $('#layouts').innerHTML = S.ORDER.map(name => {
      const n = S.places(name).length;
      return `<button class="big" data-layout="${name}"><span>${t('names')[name]}</span><small>${t('sizeDesc', { n })}</small></button>`;
    }).join('');
    for (const b of document.querySelectorAll('[data-light]')) b.classList.toggle('on', (b.dataset.light === 'on') === light);
    for (const b of document.querySelectorAll('[data-sound]')) b.classList.toggle('on', (b.dataset.sound === 'on') === !U.isMuted());
    const st = stats();
    $('#stats').textContent = st.n ? t('stats', st) : '';
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act],[data-layout],[data-light],[data-sound]'); if (!b) return;
    if (b.dataset.sound) { U.setMuted(b.dataset.sound === 'off'); renderMenu(); U.audio(); SFX.clack(); return; }
    U.audio();
    if (b.dataset.layout) {
      const name = b.dataset.layout;
      if (loadSave()) U.showModal(t('newQ'), `<p>${t('newBody')}</p>`, [[t('cancel'), null], [t('startNew'), () => newBoard(name), true]]);
      else newBoard(name);
      return;
    }
    if (b.dataset.light) { light = b.dataset.light === 'on'; store.set('solitaire-light', light ? '1' : '0'); renderMenu(); return; }
    const act = b.dataset.act;
    if (act === 'menu') toMenu();
    else if (act === 'how') U.info(t('howTo'), t('howBody'));
    else if (act === 'continue') { const g = loadSave(); if (g) start(g); }
    else if (act === 'hint') doHint();
    else if (act === 'undo') doUndo();
    else if (act === 'shuffle') doShuffle();
    else if (act === 'view') doView();
  });
  $('#langBtn').onclick = () => { U.toggleLang(); renderMenu(); };
  window.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !U.modalOpen() && !$('#game').classList.contains('hidden')) toMenu();
  });

  // ---------- boot ----------
  U.applyText();
  renderMenu();
  if (location.hash === '#play') { const g = loadSave(); if (g) start(g); else history.replaceState(null, '', location.pathname + location.search); }
  // ?debug&layout=NAME starts a new board (&take=N takes N pairs first), for checking the layout.
  const Q = new URLSearchParams(location.search);
  if (Q.has('debug')) {
    window.MS = { get B() { return B; }, get sel() { return sel; }, get camera() { return camera; }, get meshes() { return meshes; }, S, fit, view, doView, pick };
    if (Q.get('layout')) newBoard(Q.get('layout')).then(() => {
      for (let i = +Q.get('take') || 0; i > 0; i--) { const m = S.moves(B, nb); if (!m.length) break; S.take(B, ...m[0], nb); }
      if (Q.get('view') === 'top') doView();
      paint();
    });
  }
})();
