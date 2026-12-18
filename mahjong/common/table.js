'use strict';
// The page of a four-player mahjong game (Hong Kong, Taiwan, Riichi): the menu, the table, your input,
// the computer players' timing, saving, and the end-of-hand and end-of-game boxes. Each game's game.js
// calls MahjongTable.start(cfg) with its rules (cfg.L, see below) and its text and score tables.
//
// cfg.L, the game's logic.js, plays the game as one plain-JSON object G through phases (deal, draw, act,
// claim, rob, end; see playPhase there), asking io.act / io.claims for decisions. It also provides
// newGame, cpuAct, cpuClaim (also used for hints), seatWind, meldTiles and removeN.
//
// cfg: { L, key (localStorage name, e.g. 'hongkong'), strings, handMax (most tiles in your hand: 14 or 17),
//   scoreTable() html, scoreDetail(G, r) html for a win, drawBody?(G, r), info?(G) html for the middle line,
//   calls (the spoken calls: see sayCall in ui.js), badgeExtra?(G, s), pondClass?(G, s, i), fmt?(n) and fmtDelta?(n) for points, migrate?() }
(function () {
  const U = window.MahjongUI;
  const { $, t, store, SFX, tileH, backH } = U;
  const CPU_MS = 750;   // a computer player's turn
  const CALL_MS = 1000; // after a pung / kong / chow call

  const TEXT = {
    en: {
      continue: 'Continue', level: 'Computer players:', easy: 'Easy', normal: 'Normal', howTo: 'How to play',
      stats: 'Games played: {n} · finished first: {w}',
      roundTitle: '{w} round · hand {n}', roundOnly: '{w} round', handN: 'Hand {n}', left: '{n} tiles left', dealer: 'Dealer',
      yourTurn: 'Your turn: tap a tile twice to discard it', discardNow: 'Now discard a tile',
      waiting: '{name} is playing…', claimQ: '{name} discarded', robQ: '{name} is adding to a kong:',
      pass: 'Pass', discard: 'Discard', call_flower: 'Flower',
      youWin: 'You win!', winsTitle: '{name} wins', selfDrawn: 'Self-drawn', fromLine: '{name} discarded the winning tile',
      robLine: 'Robbed {name}’s kong', drawTitle: 'Draw', next: 'Next hand',
      gameOver: 'Game over', place: 'You came {p}.', places: ['first', 'second', 'third', 'fourth'], playAgain: 'Play again',
      newGameQ: 'Start a new game?', newGameBody: 'The game in progress will be lost.', startNew: 'Start over',
      // Help (💡): the tips line.
      tipWin: 'You can win now: {v}.', tipComplete: 'Your hand is complete, but it can’t win: {why}.',
      tipDiscard: 'Discard {tile} to be ready:', tipReady: 'Ready! Waiting for:', tipReadyNone: 'Ready, but none of these can win: {why}.',
      tipNeed1: 'One tile from ready.', tipNeedN: '{n} tiles from ready.', tipClaimWin: 'You can win on this tile: {v}.',
      tipBlocked: 'This tile completes your hand, but it can’t win: {why}.', tipLocked: 'Your hand is fixed after riichi. Waiting for:',
      tipSwap: 'Right after a claim you may not throw out {tiles}.', tipLeft: '{n} left', tipNone: 'none left',
      legendOk: 'wins', legendSelf: 'self-drawn only', legendBad: 'can’t win',
    },
    'zh-Hant': {
      continue: '繼續遊戲', level: '電腦玩家：', easy: '容易', normal: '普通', howTo: '玩法',
      stats: '已玩 {n} 場・第一名 {w} 次',
      roundTitle: '{w}風圈・第 {n} 局', roundOnly: '{w}風圈', handN: '第 {n} 局', left: '尚餘 {n} 張', dealer: '莊',
      yourTurn: '輪到你：點兩下打出一張牌', discardNow: '請打出一張牌',
      waiting: '{name} 出牌中…', claimQ: '{name} 打出', robQ: '{name} 加槓：',
      pass: '過', discard: '打出', call_flower: '花',
      youWin: '你贏了！', winsTitle: '{name} 贏了', selfDrawn: '自摸', fromLine: '{name} 放槍',
      robLine: '搶 {name} 的槓', drawTitle: '流局', next: '下一局',
      gameOver: '遊戲結束', place: '你排第{p}。', places: ['一', '二', '三', '四'], playAgain: '再玩一次',
      newGameQ: '開新遊戲？', newGameBody: '目前的遊戲會被放棄。', startNew: '重新開始',
      tipWin: '現在可以胡：{v}。', tipComplete: '你的牌已經齊了，但不能胡：{why}。',
      tipDiscard: '打出 {tile} 就聽牌：', tipReady: '聽牌！等：', tipReadyNone: '聽牌了，但這些都不能胡：{why}。',
      tipNeed1: '差一張就聽牌。', tipNeedN: '差 {n} 張才聽牌。', tipClaimWin: '這張可以胡：{v}。',
      tipBlocked: '這張令你的牌齊了，但不能胡：{why}。', tipLocked: '立直後不能換牌。等：',
      tipSwap: '吃碰後這一輪不可以打出 {tiles}。', tipLeft: '餘 {n}', tipNone: '已無',
      legendOk: '可胡', legendSelf: '只可自摸', legendBad: '不能胡',
    },
  };

  function start(cfg) {
    const L = cfg.L, K = cfg.key;
    U.i18n(TEXT, cfg.strings);
    U.setupCalls(cfg.calls);
    const sw = (bg, e) => `${bg} url('data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><text x="20" y="21" font-size="28" text-anchor="middle" dominant-baseline="central">${e}</text></svg>`)}') center / contain no-repeat`;
    U.setupLooks([{ id: 'voice', name: { en: 'Calls', 'zh-Hant': '叫牌聲' }, choices: [
      { id: 'kids', name: { en: 'Cartoon kids', 'zh-Hant': '卡通童聲' }, swatch: sw('#ffd98a', '🧒') },
      { id: 'off', name: { en: 'Chime only', 'zh-Hant': '只有鈴聲' }, swatch: sw('#b9d3e8', '🔔') }] }],
    id => { if (id === 'voice') U.sayCall('pung', 0, SFX.call); }); // let them hear the choice
    if (cfg.migrate) cfg.migrate();
    const fmt = cfg.fmt || U.signed, fmtDelta = cfg.fmtDelta || U.signed;

    // ---------- state ----------
    let G = null;            // the game (plain JSON; see logic.js)
    let token = 0;           // bumps when a game loop should stop (leaving to the menu, starting over)
    const STOP = new Error('stopped');
    let pending = null;      // what the game is waiting for you to do
    let selected = -1;       // index in the shown hand of the tile you picked up
    let riichiMode = false;  // Riichi pressed: the next discard declares it
    let hints = store.get(K + '-hints') === '1';
    let level = store.get(K + '-level') === 'easy' ? 'easy' : 'normal';
    const SAVE = K + '-save';

    // Opponents' names: each new game picks three from the name pool (G.names: indices).
    const nameOf = s => (s === 0 ? t('you') : t('pool')[((G && G.names) || [0, 1, 2])[s - 1]]);
    function pickNames() {
      const idx = L.shuffle(t('pool').map((_, i) => i));
      return idx.slice(0, 3);
    }
    function save() { if (G && G.phase !== 'done') store.setJson(SAVE, G); else store.del(SAVE); }
    function loadSave() { const g = store.json(SAVE); return g && g.phase && g.scores ? g : null; }
    function wait(ms) {
      const my = token;
      return new Promise((res, rej) => setTimeout(() => (my === token ? res() : rej(STOP)), ms));
    }

    // ---------- layout ----------
    const R = 1.42; // a tile's height plus its shadow and gap, in tile widths
    // Room kept in each discard pond, in tiles; grows (and the tiles shrink) if a pond fills up.
    let pondCap = 15;
    const capFor = n => Math.max(15, Math.ceil((n + 3) / 6) * 6);
    const HN = cfg.handMax, H2 = Math.ceil(HN / 2) + 1;
    // Size the tiles so the whole table fits the space: the hand (--t) in one row or two, the rest (--p): the
    // discard ponds (--pc / --sc columns at the middle / sides) with the opponents around them ("wide") or in
    // a row above ("tall"). Returns how big it came out.
    function fitTable() {
      const wrap = $('#boardWrap'), tb = $('#table'), W = wrap.clientWidth, H = wrap.clientHeight;
      if (!W || !H) return 0;
      const rem = U.remPx();
      const badgeH = 3.1 * rem, barH = 3.9 * rem, infoH = 1.9 * rem, sideW = 6.5 * rem, gap = 0.4 * rem;
      const one = Math.min(W / (HN + 0.9), (H * 0.25) / (R + 0.3)), two = Math.min(W / (H2 + 0.1), (H * 0.34) / (2 * R + 0.3));
      const rows = two > one * 1.45 ? 2 : 1;
      const tt = Math.min(rows === 1 ? one : two, 6.5 * rem);
      const tipH = hints ? 3.6 * rem + gap : 0;
      const rest = H - (rows * R + 0.3) * tt - barH - tipH - 4 * gap;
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
      tb.style.setProperty('--h2', H2);
      tb.classList.toggle('wide', !!best.wide);
      tb.classList.toggle('tall', !best.wide);
      tb.classList.toggle('rows2', rows === 2);
      return tt + 2 * p;
    }
    const pickLayout = U.layout(fitTable);

    // ---------- drawing ----------
    function meldH(m) {
      if (m.type === 'kong' && m.concealed) return `<span class="meld">${backH()}${tileH(m.tile)}${tileH(m.tile)}${backH()}</span>`;
      return `<span class="meld">${L.meldTiles(m).map(k => tileH(k)).join('')}</span>`;
    }
    // Seats as they sit at the table: you (0) at the bottom, 1 on your right, 2 opposite, 3 on your left.
    function badgeH(s) {
      const wind = L.seatWind(G, s), turn = G.phase !== 'end' && G.phase !== 'deal' && (G.last ? G.last.seat === s && G.phase === 'claim' : G.turn === s);
      const count = s ? `<span class="count">${backH()}×${G.hands[s].length}</span>` : '';
      const extra = cfg.badgeExtra ? cfg.badgeExtra(G, s) : '';
      return `<div class="badge${turn ? ' turn' : ''}"><span class="wind${wind === 0 ? ' dealer' : ''}" title="${t('winds')[wind]}">${'東南西北'[wind]}</span>` +
        `<span class="who"><b>${nameOf(s)}${extra}</b><span class="pts ${U.sign(cfg.fmt ? 0 : G.scores[s])}">${fmt(G.scores[s])}</span></span>${count}</div>`;
    }
    const roundWind = () => '東南西北'[Math.min(G.round, G.rounds - 1)];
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
        $('#pond' + s).innerHTML = pond.map((k, i) => tileH(k, (last && i === pond.length - 1 ? 'last ' : '') + (cfg.pondClass ? cfg.pondClass(G, s, i) : ''))).join('');
      }
      const left = L.tilesLeft ? L.tilesLeft(G) : G.wall.length;
      $('#info').innerHTML = `<span class="rw">${roundWind()}</span>` + (cfg.info ? cfg.info(G) : `<span>${t('handN', { n: G.handNo })}</span>`) +
        `<span>${t('left', { n: left })}</span>`;
      $('#me').innerHTML = badgeH(0);
      $('#myFlowers').innerHTML = G.flowers[0].map(k => tileH(k)).join('');
      $('#gameTitle').textContent = t('roundOnly', { w: t('winds')[Math.min(G.round, G.rounds - 1)] });
      renderHand();
      renderActions();
      renderTip();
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
    // Which tiles you may discard now (riichi and swap-calling rules limit them in some games).
    function canDiscard(k, i, tiles) {
      if (!pending || pending.kind !== 'act') return false;
      const o = pending.opts;
      if (riichiMode) return o.riichi.includes(k);
      if (o.locked) return i === tiles.length - 1;
      return !o.discardable || o.discardable.includes(k);
    }
    function renderHand() {
      const { tiles, drawn } = shownHand(), act = pending && pending.kind === 'act';
      const hint = act && hints && pending.hint;
      const hintK = hint && (hint.type === 'discard' || (hint.type === 'riichi' && riichiMode)) ? hint.tile : null;
      let hinted = false;
      $('#hand').classList.toggle('can', !!act);
      $('#hand').innerHTML = G.melds[0].map(meldH).join('') + tiles.map((k, i) => {
        const cls = ['h'];
        if (drawn && i === tiles.length - 1) cls.push('drawn');
        if (act && i === selected) cls.push('sel');
        if (act && !canDiscard(k, i, tiles)) cls.push('dim');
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
      const o = pending.opts;
      if (pending.kind === 'act') {
        const tiles = shownHand().tiles;
        if (o.win) h += btn('win', t('selfWin'), rec('win'));
        for (const kg of o.kongs) h += btn('kong', t('kong') + ' ' + tileH(kg.tile), rec('kong'), `data-kind="${kg.kind}" data-tile="${kg.tile}"`);
        if (o.riichi && o.riichi.length && !riichiMode) h += btn('riichi', t('riichi'), rec('riichi'));
        if (riichiMode) {
          h += btn('pass', t('cancel'));
          h += selected >= 0 ? btn('riichi', t('riichi') + ' ' + tileH(tiles[selected])) : `<span class="say">${t('riichiPick')}</span>`;
        } else if (selected >= 0) h += btn('discard', t('discard') + ' ' + tileH(tiles[selected]));
        else if (o.locked) h += btn('discard', t('discard') + ' ' + tileH(tiles[tiles.length - 1]), '', 'data-drawn="1"');
        else h += `<span class="say">${t(G.afterClaim ? 'discardNow' : 'yourTurn')}</span>`;
      } else {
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


    // ---------- help: the tips line (💡 on) ----------
    // cfg.help: { sets (4, or 5 in Taiwan), special(melds) -> { sevenPairs, orphans } shapes that count,
    //   judge(G, s, tiles14, win, selfDraw, gone) -> { ok, label, why } whether that hand could win and why
    //   not (gone: your discards, for furiten; short: the value in a word, shown on each waiting tile),
    //   claimWarn?(G, opts, tile) -> text, actNote?(G, opts) -> text, handNote?(G) -> text about the hand as it stands }.
    const help = cfg.help;
    const waitsFor = (tiles, melds) => L.waitsOf(L.countsOf(tiles), help.sets - melds.length, help.special(melds));
    function readyIn(tiles, melds) {
      const c = L.countsOf(tiles), sp = help.special(melds);
      let n = L.needStd(c, help.sets - melds.length);
      if (sp.sevenPairs) n = Math.min(n, L.needPairs(c));
      if (sp.orphans) n = Math.min(n, L.needOrphans(c));
      return n - 1; // tiles still to draw before the hand is ready
    }
    // The waits of a 13-tile hand, each judged on a discard and on a self-draw: [{ k, mark, why, left }].
    function judgeWaits(tiles, gone) {
      const unseen = L.playerView(G, 0).unseen;
      return waitsFor(tiles, G.melds[0]).map(k => {
        const ron = help.judge(G, 0, tiles.concat(k), k, false, gone), self = help.judge(G, 0, tiles.concat(k), k, true, gone);
        const v = ron.ok ? ron : self.ok ? self : null;
        return { k, mark: ron.ok ? 'ok' : self.ok ? 'self' : 'bad', why: ron.ok ? '' : (self.ok ? ron : self).why, left: unseen[k], value: v && v.short };
      });
    }
    const waitsH = ws => '<span class="waits">' + ws.map(w =>
      `<span class="wt ${w.mark}">${tileH(w.k)}<small>${w.value ? w.value + ' · ' : ''}${w.left ? t('tipLeft', { n: w.left }) : t('tipNone')}</small></span>`).join('') + '</span>';
    function readyLine(head, ws) {
      if (ws.every(w => w.mark === 'bad')) return t('tipReadyNone', { why: ws[0].why });
      const marks = [...new Set(ws.map(w => w.mark))];
      const legend = marks.length > 1 || marks[0] !== 'ok'
        ? ` <span class="legend">${marks.map(m => `<i class="${m}"></i>${t(m === 'ok' ? 'legendOk' : m === 'self' ? 'legendSelf' : 'legendBad')}`).join(' ')}</span>` : '';
      const bad = ws.find(w => w.mark !== 'ok');
      return `${head} ${waitsH(ws)}${legend}` + (bad ? ` <span class="why">(${bad.why})</span>` : '');
    }
    function tipHTML() {
      if (!G || !G.hands || G.phase === 'end' || G.phase === 'deal') return '';
      const hand = G.hands[0], melds = G.melds[0], out = [];
      const p = pending;
      if (p && p.kind === 'act') {
        const o = p.opts;
        if (o.win) out.push(t('tipWin', { v: o.win.label || help.label(o.win) }));
        else if (!G.afterClaim && waitsFor(hand.filter((_, i) => i !== hand.lastIndexOf(G.drawn)), melds).includes(G.drawn)) {
          const j = help.judge(G, 0, hand, G.drawn, true, G.gone ? G.gone[0] : []);
          if (!j.ok) out.push(t('tipComplete', { why: j.why }));
        }
        if (!o.win && o.locked) {
          const rest = hand.slice(); L.removeN(rest, G.drawn, 1);
          out.push(readyLine(t('tipLocked'), judgeWaits(rest, G.gone ? G.gone[0] : [])));
        } else if (!o.win) {
          // The discards that leave the hand ready, best first (more winning tiles still out there).
          const cands = [];
          for (const k of new Set(hand)) {
            if (o.discardable && !o.discardable.includes(k)) continue;
            const rest = hand.slice(); L.removeN(rest, k, 1);
            const ws = waitsFor(rest, melds).length ? judgeWaits(rest, (G.gone ? G.gone[0] : []).concat(k)) : [];
            if (!ws.length) continue;
            const score = ws.reduce((a, w) => a + (w.mark === 'ok' ? w.left : w.mark === 'self' ? w.left / 3 : 0), 0);
            cands.push({ k, ws, score });
          }
          cands.sort((a, b) => b.score - a.score);
          if (cands.length) out.push(readyLine(t('tipDiscard', { tile: tileH(cands[0].k) }), cands[0].ws));
          else {
            let best = 99;
            for (const k of new Set(hand)) { const rest = hand.slice(); L.removeN(rest, k, 1); best = Math.min(best, readyIn(rest, melds)); }
            out.push(best <= 1 ? t('tipNeed1') : t('tipNeedN', { n: best }));
          }
          if (o.discardable) out.push(t('tipSwap', { tiles: [...new Set(hand)].filter(k => !o.discardable.includes(k)).map(k => tileH(k)).join('') }));
        }
        if (help.actNote) { const n = help.actNote(G, o); if (n) out.push(n); }
        if (!o.win && help.handNote) { const n = help.handNote(G); if (n) out.push(n); }
      } else if (p && p.kind === 'claim') {
        const o = p.opts;
        if (o.win) out.push(t('tipClaimWin', { v: o.win.label || help.label(o.win) }));
        else if (waitsFor(hand, melds).includes(p.tile)) {
          const j = help.judge(G, 0, hand.concat(p.tile), p.tile, false, G.gone ? G.gone[0] : []);
          out.push(t('tipBlocked', { why: j.why }));
        }
        if (!o.win && help.claimWarn) { const w = help.claimWarn(G, o, p.tile); if (w) out.push(w); }
      } else if (hand.length + 3 * melds.length === help.sets * 3 + 1) {
        const ws = waitsFor(hand, melds).length ? judgeWaits(hand, G.gone ? G.gone[0] : []) : [];
        if (ws.length) out.push(readyLine(t('tipReady'), ws));
        else { const n = readyIn(hand, melds); out.push(n <= 1 ? t('tipNeed1') : t('tipNeedN', { n })); }
        if (help.handNote) { const n = help.handNote(G); if (n) out.push(n); }
      }
      return out.map(x => `<span class="tipLine">${x}</span>`).join('');
    }
    function renderTip() {
      const el = $('#tip'); if (!el) return;
      $('#table').classList.toggle('tips', hints);
      const html = hints ? tipHTML().replace('<span class="tipLine">', '<span class="tipLine">💡 ') : '';
      if (el.innerHTML !== html) { el.innerHTML = html; el.scrollTop = 0; }
    }

    // ---------- the hand's log (📝) ----------
    // G.log: what happened this hand as lines of English text, kept in the save. Your own choices are marked
    // with ">" and show your hand, what you could do and what 💡 would have done. Shown after the hand.
    const T = U.tileText, logName = s => (s === 0 ? 'You' : U.en('pool')[((G && G.names) || [0, 1, 2])[s - 1]]);
    const WINDS = ['East', 'South', 'West', 'North'], WHERE = ['', 'on your right', 'across', 'on your left'];
    function handText(tiles) {
      const ks = tiles.slice().sort((a, b) => a - b), out = [];
      for (let su = 0; su < 3; su++) { const n = ks.filter(k => Math.floor(k / 9) === su && k < 27).map(k => k % 9 + 1); if (n.length) out.push(n.join('') + 'mps'[su]); }
      return out.concat(ks.filter(k => k >= 27).map(T)).join(' ');
    }
    const meldText = m => `${m.concealed ? 'concealed ' : ''}${m.type} ${L.meldTiles(m).map(T).join(' ')}`;
    function myState() {
      const melds = G.melds[0].length ? ` | melds: ${G.melds[0].map(meldText).join(', ')}` : '';
      return `hand: ${handText(G.hands[0])}${melds}`;
    }
    const log = line => { if (G) (G.log = G.log || []).push(line); };
    function choiceText(c) {
      if (!c) return 'pass';
      if (c.type === 'discard') return `discard ${T(c.tile)}`;
      if (c.type === 'riichi') return `riichi, discarding ${T(c.tile)}`;
      if (c.type === 'kong') return `kong ${T(c.tile)}`;
      if (c.type === 'chow') return `chow ${T(c.start)} ${T(c.start + 1)} ${T(c.start + 2)}`;
      return c.type;
    }
    function claimOpts(o) {
      return [o.win && 'win', o.pung && 'pung', o.kong && 'kong', ...(o.chows || []).map(st => `chow ${T(st)}${T(st + 1)}${T(st + 2)}`)].filter(Boolean).join(', ');
    }
    function logStart() {
      const rw = WINDS[Math.min(G.round, G.rounds - 1)];
      G.log = [
        `${U.en('title')}: ${rw} round, hand ${G.handNo}. You are seat 0; play goes 0 → 1 → 2 → 3.`,
        'Tiles: 1m-9m characters, 1p-9p dots, 1s-9s bamboo; East South West North; Red Green White dragons.',
        ...[0, 1, 2, 3].map(s => `Seat ${s}: ${logName(s)}${s ? ' (' + WHERE[s] + ')' : ''}, ${WINDS[L.seatWind(G, s)]} wind${L.seatWind(G, s) === 0 ? ' (dealer)' : ''}, score ${G.scores[s]}`),
      ];
      if (L.indicators) log(`Dora indicator: ${L.indicators(G).map(T).join(' ')} (so the dora is ${L.doraList(G).map(T).join(' ')})${G.repeat ? `, ${G.repeat} repeat (honba)` : ''}${G.sticks ? `, ${G.sticks} riichi stick(s) on the table` : ''}`);
      else if (cfg.info) log(U.htmlToText(U.inEnglish(() => cfg.info(G))));
      log(`Your starting ${myState()}`);
      log('');
    }
    function logEvent(name, d) {
      if (!G) return;
      const who = d && logName(d.seat), v = verb => (d.seat === 0 ? verb : verb + 's'); // "You discard", "Ming discards"
      const whose = s => (s === 0 ? 'your' : logName(s) + '’s');
      switch (name) {
        case 'deal': logStart(); break;
        case 'flower': log(`${who} ${v('show')} a flower: ${T(d.tile)}`); break;
        case 'draw': if (d.seat === 0) log(`You draw ${T(d.tile)}`); break;
        case 'discard': log(`${who} ${v('discard')} ${T(d.tile)}`); break;
        case 'riichi': log(`${who} ${v('declare')} riichi`); break;
        case 'claim': log(`${who} ${v('claim')} ${T(d.tile)} from ${logName(d.from)}: ${meldText(G.melds[d.seat][G.melds[d.seat].length - 1])}`); break;
        case 'kong': log(`${who} ${v('declare')} ${d.concealed ? 'a concealed kong' : 'an added kong'} of ${T(d.tile)}` +
          (L.indicators ? ` (dora indicators now: ${L.indicators(G).map(T).join(' ')})` : '')); break;
        case 'win': log(`${who} ${v('win')}${d.selfDraw ? ' (self-drawn)' : ` on ${whose(d.from)} discard`}`); break;
        case 'exhausted': log('The wall is used up: no winner.'); break;
      }
    }
    function logEnd() {
      const r = G.result, lines = ['', 'RESULT'];
      lines.push(...U.htmlToText(U.inEnglish(() => resultBody(r, logName, true))).split('\n'));
      lines.push(...[0, 1, 2, 3].map(s => `${logName(s)}: ${r.pay[s] > 0 ? '+' : ''}${r.pay[s]} this hand, total ${G.scores[s]}`));
      lines.push('', 'Everyone’s tiles at the end:');
      for (let s = 0; s < 4; s++) {
        const m = G.melds[s].length ? ` | melds: ${G.melds[s].map(meldText).join(', ')}` : '';
        const f = G.flowers[s].length ? ` | flowers: ${G.flowers[s].map(T).join(' ')}` : '';
        lines.push(`${logName(s)}: ${handText(G.hands[s])}${m}${f} | discards: ${G.ponds[s].map(T).join(' ')}`);
      }
      return (G.log || ['(This hand was started before logs were kept.)']).concat(lines).join('\n');
    }

    // ---------- asking you ----------
    function ask(kind, data) {
      return new Promise((resolve, reject) => {
        pending = { kind, ...data, resolve: v => { pending = null; selected = -1; riichiMode = false; resolve(v); }, reject };
        selected = -1; riichiMode = false;
        render();
      });
    }
    const io = {
      rand: Math.random,
      async event(name, d) {
        logEvent(name, d);
        render();
        switch (name) {
          case 'deal': await wait(500); break;
          case 'flower': SFX.flower(); callout(d.seat, t('call_flower')); await wait(450); break;
          case 'draw': if (d.seat === 0) SFX.turn(); break;
          case 'discard': SFX.clack(); await wait(d.seat === 0 ? 200 : 300); break;
          case 'riichi': U.sayCall('riichi', d.seat, SFX.call); callout(d.seat, t('call_riichi')); await wait(CALL_MS); break;
          case 'claim': U.sayCall(d.type, d.seat, SFX.call); callout(d.seat, t('call_' + d.type)); await wait(CALL_MS); break;
          case 'kong': U.sayCall('kong', d.seat, SFX.call); callout(d.seat, t('call_kong')); await wait(CALL_MS); break;
          case 'win': callout(d.seat, t(d.selfDraw ? 'call_self' : 'call_win')); if (d.seat === 0) SFX.win();
            U.sayCall(d.selfDraw ? 'self' : 'win', d.seat, d.seat === 0 ? undefined : SFX.call); await wait(1300); break;
          case 'exhausted': await wait(700); break;
        }
      },
      async act(s, opts) {
        if (s === 0) {
          // After riichi there is nothing to choose unless you can win or kong: the drawn tile goes out.
          if (opts.locked && !opts.win && !opts.kongs.length) { render(); await wait(700); return { type: 'discard', tile: G.drawn }; }
          const hint = L.cpuAct(G, 0, opts, 'normal'), can = [opts.win && 'win', ...opts.kongs.map(k => `kong ${T(k.tile)}`)].filter(Boolean);
          const before = myState(), c = await ask('act', { opts, hint });
          log(`> Your turn. ${before}${can.length ? ` | you could also: ${can.join(', ')}` : ''} | 💡 suggested: ${choiceText(hint)} | you chose: ${choiceText(c)}`);
          return c;
        }
        await wait(CPU_MS);
        return L.cpuAct(G, s, opts, G.level);
      },
      async claims(opts, from, tile, rob) {
        const ch = opts.map((o, s) => (o && s ? L.cpuClaim(G, s, o, G.level) : null));
        if (opts[0]) {
          SFX.turn();
          const hint = L.cpuClaim(G, 0, opts[0], 'normal'), before = myState();
          ch[0] = await ask('claim', { opts: opts[0], from, tile, rob, hint });
          log(`> ${logName(from)}${rob ? ' adds to a kong' : ' discards'} ${T(tile)}. ${before} | you could: ${claimOpts(opts[0])} | 💡 suggested: ${choiceText(hint)} | you chose: ${choiceText(ch[0])}`);
        }
        return ch;
      },
      handOver: () => showResult(),
    };
    $('#hand').addEventListener('click', e => {
      const b = e.target.closest('.tile[data-i]'); if (!b || !pending || pending.kind !== 'act') return;
      U.audio();
      const i = +b.dataset.i, k = +b.dataset.k;
      if (!canDiscard(k, i, shownHand().tiles)) { SFX.bad(); return; }
      if (i === selected) { pending.resolve({ type: riichiMode ? 'riichi' : 'discard', tile: k }); return; }
      selected = i; SFX.clack(); renderHand(); renderActions(); renderTip();
    });
    $('#actions').addEventListener('click', e => {
      const b = e.target.closest('[data-do]'); if (!b || !pending) return;
      U.audio();
      const d = b.dataset.do;
      if (pending.kind === 'act') {
        const tiles = shownHand().tiles;
        if (d === 'win') pending.resolve({ type: 'win' });
        else if (d === 'kong') pending.resolve({ type: 'kong', kind: b.dataset.kind, tile: +b.dataset.tile });
        else if (d === 'riichi' && !riichiMode) { riichiMode = true; selected = -1; renderHand(); renderActions(); }
        else if (d === 'riichi' && selected >= 0) pending.resolve({ type: 'riichi', tile: tiles[selected] });
        else if (d === 'pass') { riichiMode = false; selected = -1; renderHand(); renderActions(); }
        else if (d === 'discard' && b.dataset.drawn) pending.resolve({ type: 'discard', tile: tiles[tiles.length - 1] });
        else if (d === 'discard' && selected >= 0) pending.resolve({ type: 'discard', tile: tiles[selected] });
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

    // The end of a hand: who won, the hand, its score and what everyone paid.
    function winHandH(r) {
      const w = r.winner, tiles = r.tiles.slice();
      L.removeN(tiles, r.win, 1); tiles.sort((a, b) => a - b);
      return `<div class="winHand"><span class="grp">${tiles.map(k => tileH(k)).join('')}${tileH(r.win, 'win')}</span>` +
        G.melds[w].map(m => `<span class="grp">${meldH(m).replace(/^<span class="meld">|<\/span>$/g, '')}</span>`).join('') +
        (G.flowers[w].length ? `<span class="grp flowers">${G.flowers[w].map(k => tileH(k)).join('')}</span>` : '') + '</div>';
    }
    function scoresH(pay, name = nameOf) {
      return '<div class="scores">' + [0, 1, 2, 3].map(s => `<div class="${s === 0 ? 'me' : ''}"><small>${name(s)}</small><b>${fmt(G.scores[s])}</b>` +
        (pay ? `<span class="d ${U.sign(pay[s])}">${pay[s] ? fmtDelta(pay[s]) : '·'}</span>` : '') + '</div>').join('') + '</div>';
    }
    // The box's title and body; the log passes its own names (in English).
    function resultBody(r, name = nameOf, plain = false) {
      let title, body = '';
      if (r.draw) { title = t('drawTitle'); body = cfg.drawBody ? cfg.drawBody(G, r, { nameOf: name }) : `<p>${t('drawBody')}</p>`; }
      else {
        const w = r.winner;
        title = w === 0 ? t('youWin') : t('winsTitle', { name: name(w) });
        const how = r.selfDraw ? t('selfDrawn') : r.robKong ? t('robLine', { name: name(r.from) }) : t('fromLine', { name: name(r.from) });
        body += `<p>${how}</p>` + winHandH(r) + cfg.scoreDetail(G, r, { nameOf: name });
      }
      return `<h2>${title}</h2>` + body + (plain ? '' : scoresH(r.pay, name));
    }
    function showResult() {
      const r = G.result;
      if (r.draw || r.winner !== 0) SFX.lose();
      return new Promise(resolve => {
        const open = () => {
          const html = resultBody(r), title = html.match(/^<h2>(.*?)<\/h2>/)[1];
          showModal(title, html.replace(/^<h2>.*?<\/h2>/, ''), [[t('log'), () => U.showLog(logEnd(), open)], [t('next'), resolve, true]], { wide: true });
        };
        open();
      });
    }
    function gameOver() {
      const order = [0, 1, 2, 3].sort((a, b) => G.scores[b] - G.scores[a]);
      const place = order.filter(s => G.scores[s] > G.scores[0]).length;
      const st = stats(); st.n++; if (place === 0) st.w++;
      store.setJson(K + '-stats', st);
      store.del(SAVE);
      (place === 0 ? SFX.win : SFX.lose)();
      const body = `<p>${t('place', { p: t('places')[place] })}</p><div class="scores">` +
        order.map(s => `<div class="${s === 0 ? 'me' : ''}"><small>${nameOf(s)}</small><b>${fmt(G.scores[s])}</b></div>`).join('') + '</div>';
      const rounds = G.rounds;
      showModal(t('gameOver'), body, [[t('menu'), toMenu], [t('playAgain'), () => newGame(rounds), true]], { wide: true });
    }
    const stats = () => { const s = store.json(K + '-stats'); return s && s.n >= 0 ? s : { n: 0, w: 0 }; };

    // ---------- screens ----------
    const { showModal, hideModal, modalOpen } = U;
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

    // ---------- input ----------
    document.addEventListener('click', e => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      U.audio();
      const act = b.dataset.act;
      if (act === 'menu') toMenu();
      else if (act === 'how') U.info(t('howTo'), t('howBody'));
      else if (act === 'score') U.info(t('scoreTable'), cfg.scoreTable());
      else if (act === 'continue') resumeGame();
      else if (act === 'new') {
        const rounds = +b.dataset.rounds;
        if (loadSave()) showModal(t('newGameQ'), `<p>${t('newGameBody')}</p>`, [[t('cancel'), null], [t('startNew'), () => newGame(rounds), true]]);
        else newGame(rounds);
      }
    });
    for (const b of document.querySelectorAll('[data-level]')) b.onclick = () => { level = b.dataset.level; store.set(K + '-level', level); renderMenu(); };
    $('#langBtn').onclick = () => { U.toggleLang(); renderMenu(); };
    U.setupMute($('#muteBtn'));
    $('#hintBtn').onclick = () => {
      hints = !hints; store.set(K + '-hints', hints ? '1' : '0');
      $('#hintBtn').classList.toggle('on', hints);
      fitTable();
      if (G && G.hands) render(); else renderTip();
    };
    window.addEventListener('keydown', e => {
      if (e.key !== 'Escape' || modalOpen()) return;
      if (!$('#game').classList.contains('hidden')) toMenu();
    });

    // ---------- boot ----------
    U.applyText();
    $('#hintBtn').classList.toggle('on', hints);
    renderMenu();
    if (location.hash === '#play' && !resumeGame()) history.replaceState(null, '', location.pathname + location.search);
    // ?debug exposes window.MJ; with &start=N it starts a new game of N rounds, and &auto=N lets the computer
    // make your first N decisions (for checking the layout mid-game); &hints turns hints on.
    const Q = new URLSearchParams(location.search);
    if (Q.has('debug')) {
      window.MJ = { get G() { return G; }, L, io, render, fitTable };
      let auto = +Q.get('auto') || 0;
      const { act, claims, handOver } = io;
      io.act = (s, o) => (s === 0 && auto > 0 && auto-- ? L.cpuAct(G, 0, o, 'normal') : act(s, o));
      io.claims = (o, ...a) => (o[0] && auto > 0 && auto-- ? o.map((x, s) => (x ? L.cpuClaim(G, s, x, G.level) : null)) : claims(o, ...a));
      io.handOver = () => (auto > 0 ? (console.log('hand', G.handNo, JSON.stringify(G.result.score && G.result.score.items), G.scores.join(' ')), wait(10)) : handOver());
      if (Q.has('hints')) { hints = true; $('#hintBtn').classList.add('on'); }
      if (Q.get('start')) newGame(+Q.get('start'));
    }
  }

  window.MahjongTable = { start };
})();
