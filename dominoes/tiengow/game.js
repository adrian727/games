'use strict';
// Tien Gow (天九): the page. Rules and the computer players live in logic.js (TienGow); tile faces, text,
// sound and the modal in ../common/ui.js (TileUI).
const T = window.TienGow, U = window.TileUI, D = window.Tiles;
const { tileH, namedH } = U;
const { $, t, store, SFX } = U;
const CPU_MS = 900;    // a computer player's turn
const TRICK_MS = 1500; // showing a finished trick

U.i18n({
  en: {
    title: 'Tien Gow', hint: 'Hint', play: 'Play', discard: 'Discard', banker: 'Banker', bk: 'B',
    groups: ['9', '8', '7', '6', '5', '3'], mixes: ['Heaven 9', 'Earth 8', 'Man 7', 'Goose 5'],
    types: { c1: 'Civil', m1: 'Military', c2: 'Civil pair', m2: 'Military pair', x2: 'Civil-military pair', zun: 'Supreme pair',
      c3: 'Civil triple', m3: 'Military triple', q4: 'Four' },
    won: 'Won {n}', left: '{n} left',
    yourLead: 'Your lead: play a tile or a set', yourTurn: 'Beat it with a higher {type}, or discard {n} face down',
    yourTurnZun: 'Nothing beats the Supreme pair: discard 2', waiting: '{name} is thinking…',
    led: '{name} led {what}', trickWon: '{name} wins the trick (+{n})', discarded: 'discarded',
    why_notCombo: 'That isn’t a set you can play', why_count: 'Choose {n}', why_tooLow: 'Not high enough: discard them, or choose others',
    why_zunFollow: 'The Supreme pair only counts when led', why_blocked: 'You’ve won no tiles yet, so one tile can’t win the last trick',
    youWin: 'You win the deal!', winsTitle: '{name} wins the deal', colPlayer: 'Player', colWon: 'Tiles won', colDeal: 'This deal', colTotal: 'Total',
    lastWith: 'Won the last trick with:', seven: '7 tiles (七支): 10 from each', eight: 'All 8 tiles (八支): 20 from each',
    zunJie: 'Last trick won with the Supreme pair: doubled', hezun: '{name} led the Supreme pair: paid at once',
    newQ: 'New game', newBody: 'Scores go back to 0. How good should the computer players be?', easy: 'Easy', normal: 'Normal',
    civilTiles: 'Civil tiles (文), highest first, two of each:', milTiles: 'Military tiles (武), highest first; tiles with the same number are equal:',
    rulesBody: `<p><b>The tiles.</b> 32 dominoes, 8 each. <b>Civil</b> tiles (yellow names) and <b>military</b> tiles (blue names) are separate: a civil tile can only beat a civil tile, a military only a military.</p>
{chart}
<p><b>Sets.</b> Besides one tile you can lead:</p>
<ul><li><b>a civil pair</b>: two of the same civil tile (higher pairs beat lower);</li>
<li><b>a military pair</b>: two 9s, two 8s, two 7s or two 5s;</li>
<li><b>a civil-military pair</b>: Heaven + a 9, Earth + an 8, Man + a 7, Goose + a 5 (in that order);</li>
<li><b>the Supreme pair (至尊)</b>: Small 3 + Big 6. Nothing beats it when led, and the others pay 2 at once (4 to or from the banker);</li>
<li><b>triples and fours</b>: Heaven, Heaven + 9 (civil triple), Heaven + 9, 9 (military triple), Heaven, Heaven + 9, 9 (four), and the same with Earth/8, Man/7, Goose/5.</li></ul>
<p><b>Play.</b> The banker leads. Going round to the right, each player plays the same number of tiles: <b>a higher set of the same kind</b> to beat it, or <b>discards</b> that many face down. You never have to beat. The highest wins the trick, counts its tiles, and leads next.</p>
<p><b>The last trick wins the deal (結).</b> A player who has won no tiles can’t win a last trick of one tile. The others pay the winner 4 less the tiles they won (5 if they won none); a player with 5 or 6 tiles gets 1 or 2 back. Winning 7 tiles: 10 from each; all 8: 20 from each. Anything paid to or by the banker is doubled; winning the last trick by leading the Supreme pair doubles again. The winner is the next banker.</p>
<p>Tap tiles to choose them, then press <b>Play</b> or <b>Discard</b>. 💡 turns help on or off: it lights up a good move and explains what you can play and what’s at stake. The game is saved as you play.</p>`,
    help: 'Help',
    tipLead: 'You lead: any tile or set. The last trick wins the whole deal, so keep something strong for the end.',
    tipSafe: 'Nobody can beat your {what} now.',
    tipCanBeat: 'You can beat it with: {list}.',
    tipCantBeat: 'Nothing in your hand beats it: discard {n} face down (your weakest).',
    tipZun: 'Nothing beats the Supreme pair: discard 2.',
    tipBlockedNote: 'You haven’t won any tiles, so one tile alone can’t win the last trick.',
    tipLast: 'This is the last trick: whoever wins it wins the deal.',
    tipWon0: 'You’ve won no tiles yet: if someone else wins the deal you pay 5.',
    tipWonN: 'You’ve won {n} tiles: if someone else wins the deal you pay {pay}.',
    tipWonBack: 'You’ve won {n} tiles: even if someone else wins the deal, you get {pay} back.',
  },
  'zh-Hant': {
    title: '天九', hint: '提示', play: '出牌', discard: '墊牌', banker: '莊家', bk: '莊',
    groups: ['九', '八', '七', '六', '五', '三'], mixes: ['天九', '地八', '人七', '和五'],
    types: { c1: '文子', m1: '武子', c2: '文對', m2: '武對', x2: '文武對', zun: '至尊', c3: '三文', m3: '三武', q4: '四文武' },
    won: '得 {n} 支', left: '剩 {n}',
    yourLead: '輪到你出：一張或一組', yourTurn: '出更大的{type}，或者墊 {n} 張',
    yourTurnZun: '至尊無牌可打：墊 2 張', waiting: '{name} 想緊…',
    led: '{name} 出 {what}', trickWon: '{name} 贏這手（+{n} 支）', discarded: '墊牌',
    why_notCombo: '這不是可以出的組合', why_count: '要選 {n} 張', why_tooLow: '不夠大：可以墊牌，或者選其他',
    why_zunFollow: '至尊要先出才算', why_blocked: '你還沒有得過牌，單張不能結',
    youWin: '你贏了這局！', winsTitle: '{name} 贏了這局', colPlayer: '玩家', colWon: '得牌', colDeal: '今局', colTotal: '總分',
    lastWith: '結牌：', seven: '七支：每人付 10', eight: '八支：每人付 20',
    zunJie: '包尊結：雙倍', hezun: '{name} 出至尊：即時收賀尊錢',
    newQ: '新遊戲', newBody: '分數會重新計算。電腦玩家要多厲害？', easy: '容易', normal: '普通',
    civilTiles: '文子（黃字），由大至細，每款兩張：', milTiles: '武子（藍字），由大至細；點數相同的一樣大：',
    rulesBody: `<p><b>牌：</b>三十二張骨牌，每人八張。<b>文子</b>（黃字）和<b>武子</b>（藍字）分開比：文子只可以打文子，武子只可以打武子。</p>
{chart}
<p><b>組合：</b>除了單張，還可以出：</p>
<ul><li><b>文對</b>：兩張一樣的文子（大對打細對）；</li>
<li><b>武對</b>：兩張九、八、七或五；</li>
<li><b>文武對</b>：天九、地八、人七、和五（由大至細）；</li>
<li><b>至尊</b>：丁三加二四。先出無牌可打，其他人即時每人付 2（莊家付或收 4）；</li>
<li><b>三張和四張</b>：天天九（三文）、天九九（三武）、天天九九（四文武），地八、人七、和五同樣。</li></ul>
<p><b>玩法：</b>莊家先出。逆時針輪流，每人出同樣張數：<b>同一類更大的組合</b>就打得過，否則<b>墊牌</b>（蓋着出）。打得過也可以不打。最大的贏這手，得這手的張數（支），然後先出。</p>
<p><b>最後一手贏全局（結）。</b>未得過牌的人不可以單張結。其他人各付「4 減自己得的支數」給贏家（一支都沒有付 5）；得 5 或 6 支的反收 1 或 2。贏家得七支：每人付 10；八支：每人付 20。莊家付或收都雙倍；用至尊結（包尊結）再雙倍。贏家做下一局莊家。</p>
<p>點牌選牌，然後按<b>出牌</b>或<b>墊牌</b>。💡 開關提示：提示會亮起一個好的出法，並說明你可以出甚麼、輸贏多少。遊戲會自動儲存。</p>`,
    help: '提示',
    tipLead: '輪到你先出：一張或一組都可以。最後一手贏全局，留一些大牌到最後。',
    tipSafe: '現在沒有人打得過你的{what}。',
    tipCanBeat: '可以用這些打：{list}。',
    tipCantBeat: '手上沒有牌打得過：墊 {n} 張（墊最細的）。',
    tipZun: '至尊無牌可打：墊 2 張。',
    tipBlockedNote: '你還沒有得過牌，單張不能結。',
    tipLast: '這是最後一手：贏這手就贏全局。',
    tipWon0: '你還沒有得過牌：如果別人結，你要付 5。',
    tipWonN: '你得了 {n} 支：如果別人結，你要付 {pay}。',
    tipWonBack: '你得了 {n} 支：即使別人結，你也可以收回 {pay}。',
  },
});

// What a play is, in words: "Civil pair · Heaven".
function describe(p) {
  const ty = t('types')[p.type];
  if (p.type === 'zun') return ty;
  const what = p.type === 'c1' || p.type === 'c2' ? t('tiles')[p.key] : p.type === 'm1' || p.type === 'm2' ? t('groups')[p.key] : t('mixes')[p.key];
  return `${ty} · ${what}`;
}

// ---------- state ----------
let G = null;             // the game (see logic.js), plus G.names and G.level
let selected = new Set(); // tiles you've picked
let waiting = null;       // resolves your move when it's your turn
let token = 0;            // bumps to stop a running game loop
let showLast = false;     // show the finished trick
let hintMove = null;
let help = store.get('tiengow-help') === '1'; // 💡: suggest a move and explain (the tips line)
let trickText = '';     // what the trick line says (short screens show it as the message)
const SAVE = 'tiengow-save';
const save = () => store.setJson(SAVE, G);
const nameOf = s => U.nameOf(G.names, s);
const signed = n => (n > 0 ? '+' + n : String(n));
const sign = n => (n > 0 ? 'pos' : n < 0 ? 'neg' : '');

// ---------- layout ----------
// Your tiles (width t) in one row or two, whichever makes them bigger, and the trick (width p) in the
// middle in what's left, at least half the size of yours.
function fit() {
  const wrap = $('#boardWrap'), tb = $('#table'), W = wrap.clientWidth, H = wrap.clientHeight;
  if (!W || !H || !G) return 0;
  const rem = U.remPx(), n = Math.max(1, G.hands[0].length), labH = 1.3 * rem;
  const tr = G.trick || (showLast && G.lastTrick), nn = Math.max(2, tr ? tr.n : 1);
  const pWide = (W - 1.2 * rem) / (3 * nn * 1.06);
  // The biggest t (in [lo, hi]) whose trick size pFor(t) is still at least half of it.
  const search = (lo, hi, pFor) => {
    if (hi < lo) return 0;
    for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (pFor(m) >= 0.5 * m) lo = m; else hi = m; }
    return lo;
  };
  // Normal: the bar (your badge, the message, the buttons) above your tiles, in one row of tiles or two.
  tb.classList.remove('short');
  let barH = Math.max(3.4 * rem, $('#bar').offsetHeight), oppH = Math.max(3.4 * rem, $('#opp2').offsetHeight);
  let room = H - oppH - barH - 1.2 * rem;
  const pNormal = rows => tt => Math.min(0.8 * tt, pWide, (room - rows * (2 * tt + labH) - (rows - 1) * 0.15 * tt - 0.3 * tt - 2.4 * rem) / 6);
  let best = { tt: 0 };
  for (const rows of [1, 2]) {
    const cols = Math.ceil(n / rows);
    const tt = search(16, Math.min(9 * rem, (W - 8) / (cols + (cols - 1) * 0.12)), pNormal(rows));
    if (tt > best.tt * (rows === 2 ? 1.12 : 1)) best = { tt, rows, p: pNormal(rows)(tt) };
  }
  // Short screens (phones on their side): your badge and the buttons either side of your tiles, the message
  // on its own line above them.
  tb.classList.add('short');
  const sideW = $('#me').offsetWidth + $('#buttons').offsetWidth + 1.2 * rem, msgH = Math.max(1.5 * rem, $('#msg').offsetHeight) + $('#tip').offsetHeight;
  oppH = Math.max(3.4 * rem, $('#opp2').offsetHeight);
  const btnH = $('#buttons').offsetHeight;
  room = H - oppH - msgH - 1.6 * rem;
  const pShort = tt => Math.min(0.8 * tt, pWide, (room - Math.max(2.3 * tt + labH, btnH) - 0.8 * rem) / 4);
  const ts = search(16, Math.min(9 * rem, (W - sideW - 8) / (n + (n - 1) * 0.12)), pShort);
  const short = ts > best.tt * 1.1;
  if (short) best = { tt: ts, rows: 1, p: pShort(ts) };
  else tb.classList.remove('short');
  const tt = Math.max(16, best.tt), rows = best.rows || 1, p = Math.max(14, best.p || 0);
  tb.style.setProperty('--t', tt.toFixed(1) + 'px');
  tb.style.setProperty('--p', p.toFixed(1) + 'px');
  tb.style.setProperty('--sw', (nn * p * 1.06).toFixed(1) + 'px');
  tb.dataset.rows = rows;
  return tt;
}

// ---------- drawing ----------
function badge(s) {
  const turn = G.phase === 'play' && !showLast && G.turn === s, bk = G.banker === s ? `<span class="bk" title="${t('banker')}">${t('bk')}</span>` : '';
  const pts = `<span class="pts ${sign(G.scores[s])}">${signed(G.scores[s])}</span>`, won = `<span class="won">${t('won', { n: G.won[s] })}</span>`;
  if (s === 0) return `<div class="badge${turn ? ' turn' : ''}"><b>${nameOf(0)}</b>${bk}${pts}${won}</div>`;
  return `<div class="badge${turn ? ' turn' : ''}"><span class="row1"><b>${nameOf(s)}</b>${bk}${pts}</span>` +
    `<span class="row2"><span class="left">${tileH(null)}${G.hands[s].length}</span>${won}</span></div>`;
}
function render() {
  if (!G) return;
  for (const s of [1, 2, 3]) $('#opp' + s).innerHTML = badge(s);
  $('#me').innerHTML = badge(0);
  const tr = G.trick || (showLast ? G.lastTrick : null);
  for (let s = 0; s < 4; s++) {
    const el = $('#trick .at' + s), pl = tr && tr.plays.find(x => x.s === s);
    el.innerHTML = pl ? pl.tiles.map(x => tileH(pl.up ? x : null)).join('') : '';
    el.classList.toggle('best', !!(tr && pl && tr.best === s && (showLast || tr.plays.length > 1)));
  }
  let info = '';
  if (tr) {
    const lead = tr.plays[0];
    info = showLast && G.lastTrick === tr ? t('trickWon', { name: nameOf(tr.win), n: tr.n }) : t('led', { name: nameOf(lead.s), what: describe(lead.play) });
  }
  $('#trickInfo').textContent = info;
  trickText = info;
  fit();
  const rows = +$('#table').dataset.rows === 2 ? 2 : 1, h = G.hands[0], per = Math.ceil(h.length / rows);
  let html = '';
  for (let r = 0; r < rows; r++) {
    html += '<div class="row">' + h.slice(r * per, r * per + per).map(x =>
      namedH(x, (selected.has(x) ? 'sel ' : '') + (hintMove && hintMove.tiles.includes(x) ? 'hint' : ''))).join('') + '</div>';
  }
  $('#hand').innerHTML = html;
  $('#hand').classList.toggle('off', !waiting);
  renderControls();
  fit(); // again, now the bar's real height is known
}
function renderControls() {
  const mine = !!waiting, tiles = [...selected], tr = G.trick;
  const whyUp = tiles.length ? T.check(G, 0, { tiles, up: true }) : 'none';
  const whyDown = tr && tiles.length ? T.check(G, 0, { tiles, up: false }) : 'none';
  $('#playBtn').disabled = !mine || !!whyUp;
  $('#disBtn').disabled = !mine || !!whyDown;
  $('#disBtn').classList.toggle('hidden', !tr && G.phase === 'play' && mine);
  $('#playBtn').classList.toggle('hint', !!(hintMove && hintMove.up));
  $('#disBtn').classList.toggle('hint', !!(hintMove && !hintMove.up));
  let msg = '';
  const short = $('#table').classList.contains('short');
  if (G.phase !== 'play' || showLast) msg = short ? trickText : '';
  else if (!mine) msg = short && tr ? trickText : t('waiting', { name: nameOf(G.turn) });
  else if (tiles.length && !whyUp) msg = describe(T.classify(tiles));
  else if (tiles.length && tr && tiles.length !== tr.n) msg = t('why_count', { n: tr.n });
  else if (tiles.length && whyUp !== 'notYours') msg = t('why_' + whyUp, { n: tr ? tr.n : 0 });
  else if (!tr) msg = t('yourLead');
  else if (tr.play.type === 'zun') msg = t('yourTurnZun');
  else msg = t('yourTurn', { type: t('types')[tr.play.type], n: tr.n });
  $('#msg').textContent = msg;
  showHelp();
}

// ---------- help (💡): the tips line ----------
const names = tiles => tiles.map(x => t('tiles')[D.kind(x)]).join(' + ');
function tipHTML() {
  if (!G || G.phase !== 'play' || showLast) return '';
  const out = [], tr = G.trick, hand = G.hands[0];
  if (waiting) {
    if (!tr) {
      out.push(t('tipLead'));
      const u = T.unseen(G, 0), safe = T.options(hand).filter(o => o.play.type !== 'zun' && !T.beatable(o.play, u));
      if (safe.length) out.push(t('tipSafe', { what: names(safe.sort((a, b) => b.tiles.length - a.tiles.length)[0].tiles) }));
    } else if (tr.play.type === 'zun') out.push(t('tipZun'));
    else {
      if (hand.length === tr.n) out.push(t('tipLast'));
      const beat = T.options(hand, tr.n).filter(o => !T.check(G, 0, { tiles: o.tiles, up: true }));
      if (beat.length) out.push(t('tipCanBeat', { list: beat.slice(0, 3).map(o => names(o.tiles)).join(' / ') }));
      else if (T.options(hand, tr.n).some(o => T.check(G, 0, { tiles: o.tiles, up: true }) === 'blocked')) out.push(t('tipBlockedNote'));
      else out.push(t('tipCantBeat', { n: tr.n }));
    }
  }
  const n = G.won[0];
  out.push(n === 0 ? t('tipWon0') : n >= 5 ? t('tipWonBack', { n, pay: n - 4 }) : t('tipWonN', { n, pay: 4 - n }));
  return out.map(x => `<span class="tipLine">${x}</span>`).join('');
}
function showHelp() {
  $('#hintBtn') && $('#hintBtn').classList.toggle('on', help);
  const el = $('#tip'); if (!el) return;
  el.classList.toggle('hidden', !help);
  el.innerHTML = help ? tipHTML().replace('<span class="tipLine">', '<span class="tipLine">💡 ') : '';
}

// ---------- the deal's log (📝) ----------
// G.log: what happened this deal as lines of English text, kept in the save; your own turns (marked ">")
// show your hand and what 💡 would have done. G.start: everyone's 8 tiles, shown at the end.
const logName = s => (s === 0 ? 'You' : U.en('pool')[G.names[s - 1]]);
const tilesText = ts => ts.slice().sort((a, b) => D.order(a) - D.order(b)).map(U.tileText).join(', ');
const moveText = m => (m.up ? `plays ${tilesText(m.tiles)} (${U.en('types')[T.classify(m.tiles).type]})` : `discards ${m.tiles.length} face down: ${tilesText(m.tiles)}`);
function logStart() {
  G.start = G.hands.map(h => h.slice());
  G.log = [`${U.en('title')}, deal ${G.dealNo}. Seats play in order 0 → 1 → 2 → 3 (seat 0 is you). Banker: ${logName(G.banker)}.`,
    'Tiles are written as name [top-bottom pips]; Civil tiles rank Heaven (high) … Small 3, then military.',
    ...[0, 1, 2, 3].map(s => `Seat ${s}: ${logName(s)}, score ${G.scores[s]}`),
    `Your tiles: ${tilesText(G.hands[0])}`, ''];
}
const bare = m => m.replace(/^plays|^discards/, w => w.slice(0, -1)); // "plays X" → "play X"
function logMove(s, move, hint) {
  if (!G.log) return;
  const tr = G.trick, lead = tr ? '' : ' (leads)';
  const beat = tr ? ` | best so far: ${logName(tr.best)} with ${tilesText(tr.plays.find(x => x.s === tr.best).tiles)}` : '';
  if (s === 0) G.log.push(`> Your turn${lead}. Hand: ${tilesText(G.hands[0])}${beat} | tiles won so far: ${G.won[0]} | 💡 suggested: ${bare(moveText(hint))} | you chose: ${bare(moveText(move))}`);
  else G.log.push(`${logName(s)}${lead} ${moveText(move)}`);
}
function logText() {
  const r = G.result, out = (G.log || ['(This deal was started before logs were kept.)']).slice();
  out.push('', `RESULT: ${logName(r.winner)} won the last trick and the deal.`);
  for (let s = 0; s < 4; s++) out.push(`${logName(s)}${s === r.banker ? ' (banker)' : ''}: won ${r.won[s]} tiles, ${r.pay[s] > 0 ? '+' : ''}${r.pay[s]} this deal, total ${G.scores[s]}`);
  if (r.zun >= 0) out.push(`${logName(r.zun)} led the Supreme pair and was paid for it.`);
  if (G.start) { out.push('', 'Everyone’s starting tiles:'); for (let s = 0; s < 4; s++) out.push(`${logName(s)}: ${tilesText(G.start[s])}`); }
  return out.join('\n');
}

// ---------- the game loop ----------
async function loop() {
  const my = ++token;
  while (G && G.phase === 'play' && my === token) {
    save(); render();
    let move;
    if (G.turn === 0) {
      SFX.turn();
      if (help) hintMove = T.cpuMove(G, 0, 'normal');
      move = await new Promise(res => { waiting = res; render(); });
      waiting = null;
      if (my === token) logMove(0, move, hintMove || T.cpuMove(G, 0, 'normal')); // G hasn't changed yet
    } else {
      await U.wait(CPU_MS);
      if (my !== token) return;
      move = T.cpuMove(G, G.turn, G.level);
      logMove(G.turn, move);
    }
    if (my !== token) return;
    const r = T.play(G, move);
    selected.clear(); hintMove = null;
    if (move.up) SFX.tile(); else SFX.pass();
    if (r !== 'play' && G.log) G.log.push(`  → ${G.lastTrick.win === 0 ? 'You win' : logName(G.lastTrick.win) + ' wins'} the trick (${G.lastTrick.n} tile${G.lastTrick.n > 1 ? 's' : ''})`);
    if (r !== 'play') {
      showLast = true; render();
      await U.wait(TRICK_MS);
      if (my !== token) return;
      showLast = false;
    }
  }
  if (my === token && G.phase === 'done') { save(); render(); showResult(); }
}
function showResult(quiet) {
  const r = G.result, w = r.winner;
  if (quiet !== true) (w === 0 ? SFX.win : SFX.lose)();
  const bk = s => (s === r.banker ? `<span class="bk">${t('bk')}</span>` : '');
  const rows = [0, 1, 2, 3].map(s => `<tr class="${s === 0 ? 'me' : ''}"><td>${nameOf(s)}${bk(s)}</td><td class="n">${r.won[s]}</td>` +
    `<td class="n ${sign(r.pay[s])}">${signed(r.pay[s])}</td><td class="n">${signed(G.scores[s])}</td></tr>`).join('');
  let notes = `<p>${t('lastWith')}</p><div class="last">${r.last.map(x => tileH(x)).join('')}</div>`;
  if (r.special) notes += `<p>${t(r.special)}</p>`;
  if (r.zunJie) notes += `<p>${t('zunJie')}</p>`;
  if (r.zun >= 0) notes += `<p>${t('hezun', { name: nameOf(r.zun) })}</p>`;
  const body = `${notes}<table class="tbl res"><tr><th>${t('colPlayer')}</th><th>${t('colWon')}</th><th>${t('colDeal')}</th><th>${t('colTotal')}</th></tr>${rows}</table>`;
  U.showModal(w === 0 ? t('youWin') : t('winsTitle', { name: nameOf(w) }), body,
    [[t('log'), () => U.showLog(logText(), () => showResult(true))], [t('next'), nextDeal, true]]);
}
function nextDeal() {
  T.newDeal(G); logStart();
  selected.clear(); hintMove = null; SFX.deal();
  loop();
}
function newGame(level) {
  token++; waiting = null; showLast = false;
  G = T.newDeal({});
  G.names = U.pickNames(); G.level = level; logStart();
  store.set('tiengow-level', level);
  selected.clear(); hintMove = null; SFX.deal();
  loop();
}
function rulesHTML() {
  const civ = [], mil = [];
  for (let k = 0; k < 11; k++) civ.push(namedH(k * 2));
  for (let k = 11; k < 21; k++) mil.push(namedH(k + 11));
  const chart = `<p>${t('civilTiles')}</p><div class="chart">${civ.join('')}</div><p>${t('milTiles')}</p><div class="chart">${mil.join('')}</div>`;
  return t('rulesBody').replace('{chart}', chart);
}

// ---------- input ----------
$('#hand').addEventListener('click', e => {
  const el = e.target.closest('.ht'); if (!el || !waiting) return;
  U.audio();
  const k = +el.dataset.t;
  if (selected.has(k)) selected.delete(k); else selected.add(k);
  if (!help) hintMove = null;
  SFX.tap(); render();
});
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
  U.audio();
  const act = b.dataset.act, tiles = [...selected];
  if (act === 'play' && waiting && !T.check(G, 0, { tiles, up: true })) waiting({ tiles, up: true });
  else if (act === 'discard' && waiting && G.trick && !T.check(G, 0, { tiles, up: false })) waiting({ tiles, up: false });
  else if (act === 'hint') {
    help = !help; store.set('tiengow-help', help ? '1' : '0');
    hintMove = help && waiting ? T.cpuMove(G, 0, 'normal') : null;
    showHelp(); render();
  }
  else if (act === 'rules') U.showModal(t('rules'), rulesHTML(), [[t('ok'), null, true]], { left: true, dismiss: true, wide: true });
  else if (act === 'new') U.showModal(t('newQ'), `<p>${t('newBody')}</p>`, [[t('cancel'), null], [t('easy'), () => newGame('easy')], [t('normal'), () => newGame('normal'), true]]);
});
U.setupMute($('#muteBtn'));
window.addEventListener('pagehide', () => { if (G) save(); });

// ---------- boot ----------
U.applyText();
const pickLayout = U.layout(() => fit());
const saved = store.json(SAVE);
const Q = new URLSearchParams(location.search);
if (Q.has('debug') && Q.get('deal')) {
  // ?debug&deal=N: a seeded deal; &auto=N lets the computer make your first N moves (for screenshots).
  G = T.newDeal({}, D.rng(+Q.get('deal'))); G.names = [0, 1, 2]; G.level = 'normal'; logStart();
  let auto = +Q.get('auto') || 0;
  while (G.phase === 'play' && (G.turn !== 0 || auto-- > 0)) T.play(G, T.cpuMove(G, G.turn, 'normal'));
  window.TG = { get G() { return G; }, T, render };
  pickLayout();
  if (G.phase === 'done') { render(); showResult(); } else loop();
} else if (saved && saved.hands && saved.names && saved.up) {
  G = saved;
  pickLayout();
  if (G.phase === 'done') { render(); showResult(); } else loop();
} else {
  G = T.newDeal({}); G.names = U.pickNames(); G.level = store.get('tiengow-level') === 'easy' ? 'easy' : 'normal'; logStart();
  pickLayout(); loop();
}
