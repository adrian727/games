'use strict';
// Big Two (鋤大D): the page. Rules and the computer players live in logic.js (BigTwo); card faces,
// text, sound and the modal in ../common/ui.js (CardUI).
const B = window.BigTwo, U = window.CardUI, D = window.Deck;
const { $, t, store, SFX } = U;
const CPU_MS = 1000;   // a computer player's turn
const CLEAR_MS = 900;  // after everyone passes

U.i18n({
  en: {
    title: 'Big Two', hint: 'Hint', play: 'Play', pass: 'Pass', sortSuit: 'By suit', sortRank: 'By rank',
    passed: 'Pass', lead: '{name} to lead', played: '{name} played', yourLead: 'Your lead: play anything',
    first: 'You have the 3♦: play it first (alone or in a set)', yourTurn: 'Beat it, or pass', waiting: '{name} is thinking…',
    pick: 'Tap your cards to choose them',
    why_notCombo: 'That isn’t a single, pair, three of a kind or five-card hand', why_need3: 'The first play must include the 3♦',
    why_wrongCount: 'Play {n} cards, like the last play', why_tooLow: 'Not high enough to beat it',
    types: { single: 'Single', pair: 'Pair', triple: 'Three of a kind', straight: 'Straight', flush: 'Flush', fullHouse: 'Full house', fourKind: 'Four of a kind', straightFlush: 'Straight flush' },
    youWin: 'You win!', winsTitle: '{name} wins', colPlayer: 'Player', colLeft: 'Cards left', colDeal: 'This deal', colTotal: 'Total',
    newQ: 'New game', newBody: 'Scores go back to 0. How good should the computer players be?', easy: 'Easy', normal: 'Normal',
    rulesBody: `<p><b>Goal:</b> be the first to play out all 13 of your cards.</p>
<p><b>Card order:</b> 3 is lowest, then 4, 5 … K, A, and <b>2 is highest</b>. When the numbers are the same, the suit decides: ♦ &lt; ♣ &lt; ♥ &lt; ♠.</p>
<p><b>What you can play:</b> a single card, a pair, three of a kind, or a five-card hand. From low to high: <b>straight</b> (five in a row; 2-3-4-5-6 is the highest, then A-2-3-4-5, then 10-J-Q-K-A), <b>flush</b> (five of one suit), <b>full house</b> (three and a pair), <b>four of a kind</b> (plus any card), <b>straight flush</b>.</p>
<p><b>Play:</b> whoever has the 3♦ starts and must play it. Then each player must play the <b>same number of cards, but higher</b>, or pass. Passing doesn’t stop you playing next time round. When the other three all pass, the last player starts again with anything.</p>
<p><b>Points:</b> the winner gets a point for every card the others still hold. Holding 10 or more counts double; all 13, triple.</p>
<p>Tap your cards to pick them, then press <b>Play</b>. 💡 suggests a play. The game is saved as you play.</p>`,
  },
  'zh-Hant': {
    title: '鋤大D', hint: '提示', play: '出牌', pass: '過', sortSuit: '按花色', sortRank: '按大小',
    passed: '過', lead: '輪到 {name} 出', played: '{name} 出', yourLead: '輪到你：出甚麼都可以',
    first: '你有階磚 3：請先出它（單張或組合）', yourTurn: '出更大的牌，或者過', waiting: '{name} 想緊…',
    pick: '點你的牌來選',
    why_notCombo: '這不是單張、一對、三條或五張牌組合', why_need3: '第一手必須包括階磚 3',
    why_wrongCount: '要出 {n} 張，跟上一手一樣', why_tooLow: '不夠大',
    types: { single: '單張', pair: '一對', triple: '三條', straight: '蛇', flush: '花', fullHouse: '俘虜', fourKind: '四條', straightFlush: '同花順' },
    youWin: '你贏了！', winsTitle: '{name} 贏了', colPlayer: '玩家', colLeft: '剩餘', colDeal: '今局', colTotal: '總分',
    newQ: '新遊戲', newBody: '分數會重新計算。電腦玩家要多厲害？', easy: '容易', normal: '普通',
    rulesBody: `<p><b>目標：</b>最先出清手上 13 張牌。</p>
<p><b>大小：</b>3 最細，然後 4、5 … K、A，<b>2 最大</b>。數字相同時比花色：階磚 ♦ &lt; 梅花 ♣ &lt; 紅心 ♥ &lt; 葵扇 ♠。</p>
<p><b>可以出：</b>單張、一對、三條，或五張牌。五張牌由細至大：<b>蛇</b>（五張相連；2-3-4-5-6 最大，其次 A-2-3-4-5，再其次 10-J-Q-K-A）、<b>花</b>（五張同花）、<b>俘虜</b>（三條加一對）、<b>四條</b>（加任何一張）、<b>同花順</b>。</p>
<p><b>玩法：</b>有階磚 3 的人先出，而且必須出它。之後每人要出<b>同樣張數但更大</b>的牌，或者過。過了下一圈仍然可以出。其餘三家都過，最後出牌的人可以重新出任何牌。</p>
<p><b>計分：</b>贏家每張得一分，按其他人手上剩餘的牌計。剩 10 張或以上雙倍；13 張未出三倍。</p>
<p>點牌選牌，然後按<b>出牌</b>。💡 會建議出甚麼。遊戲會自動儲存。</p>`,
  },
});

// ---------- state ----------
let G = null;             // the game (see logic.js), plus G.names and G.level
let selected = new Set(); // cards you've picked
let bySuit = store.get('bigtwo-sort') === 'suit';
let waiting = null;       // resolves your move when it's your turn
let token = 0;            // bumps to stop a running game loop
const SAVE = 'bigtwo-save';
const save = () => store.setJson(SAVE, G);
const nameOf = s => U.nameOf(G.names, s);
const signed = n => (n > 0 ? '+' + n : String(n));
const sign = n => (n > 0 ? 'pos' : n < 0 ? 'neg' : '');

// ---------- layout ----------
const OV = 0.56; // how much of each of your cards shows
function rowsFor(n) { return n > 7 ? [Math.ceil(n / 2), Math.floor(n / 2)] : [n]; }
function fit() {
  const wrap = $('#boardWrap'), tb = $('#table'), W = wrap.clientWidth, H = wrap.clientHeight;
  if (!W || !H || !G) return 0;
  const rem = U.remPx(), n = Math.max(1, G.hands[0].length);
  // Opponents, the bar, the line under the played cards and the gaps; the rest is cards: your hand in one
  // row or two (whichever makes them bigger), and the played cards at least three quarters that size.
  // The bar and the opponents as last drawn (the bar's message can wrap above its buttons).
  const barH = Math.max(3.6 * rem, $('#bar').offsetHeight), oppH = Math.max(4.2 * rem, $('#opp2').offsetHeight);
  const fixed = oppH + barH + 1.6 * rem + 1.8 * rem, room = H - fixed;
  const [a] = rowsFor(n);
  const one = Math.min((W - 8) / (1 + (n - 1) * OV), room / (1.4 + 0.3 + 1.05));
  const two = n > 7 ? Math.min((W - 8) / (1 + (a - 1) * OV), room / (2.8 + 0.4 + 1.05)) : 0;
  const rows = two > one * 1.1 ? 2 : 1;
  const tt = Math.max(24, Math.min(rows === 2 ? two : one, 9 * rem));
  const p = Math.max(24, Math.min(tt, (room - (rows * 1.4 + 0.3 + (rows - 1) * 0.1) * tt) / 1.4, W / 4.6));
  tb.style.setProperty('--t', tt.toFixed(1) + 'px');
  tb.style.setProperty('--p', p.toFixed(1) + 'px');
  tb.style.setProperty('--ov', OV);
  tb.dataset.rows = rows;
  return tt;
}

// ---------- drawing ----------
function badge(s) {
  const n = G.hands[s].length, turn = !G.over && G.turn === s;
  const pts = `<span class="pts ${sign(G.scores[s])}">${signed(G.scores[s])}</span>`;
  const more = s ? `<span class="row2"><span class="left${n <= 3 ? ' low' : ''}">${U.cardH(null)}${n}</span>${pts}</span>` : pts;
  return `<div class="badge${turn ? ' turn' : ''}"><b>${nameOf(s)}</b>${more}</div>`;
}
function sortedHand() {
  const h = G.hands[0].slice();
  return bySuit ? h.sort((a, b) => D.suit(a) - D.suit(b) || B.power(a) - B.power(b)) : h.sort(B.byPower);
}
function render() {
  if (!G) return;
  for (const s of [1, 2, 3]) $('#opp' + s).innerHTML = badge(s) + (G.passed[s] && G.table ? `<span class="tagPass">${t('passed')}</span>` : '');
  $('#me').innerHTML = badge(0);
  const tb = G.table;
  $('#pileCards').innerHTML = tb ? tb.cards.map(c => U.cardH(c)).join('') : '';
  $('#pileWho').textContent = tb ? `${t('played', { name: nameOf(tb.seat) })} · ${t('types')[tb.play.type]}` : G.over ? '' : t('lead', { name: nameOf(G.turn) });
  const rows = fit() && +$('#table').dataset.rows === 2 ? rowsFor(G.hands[0].length) : [G.hands[0].length];
  const h = sortedHand();
  let html = '', i = 0;
  for (const n of rows) { html += '<div class="row">' + h.slice(i, i + n).map(c => U.cardH(c, selected.has(c) ? 'sel' : '')).join('') + '</div>'; i += n; }
  $('#hand').innerHTML = html;
  $('#hand').classList.toggle('off', !waiting);
  $('#sortBtn').textContent = t(bySuit ? 'sortRank' : 'sortSuit');
  renderControls();
  fit(); // again, now the bar's real height is known
}
function renderControls() {
  const mine = !!waiting, cards = [...selected];
  const why = cards.length ? B.check(G, 0, cards) : 'none';
  $('#playBtn').disabled = !mine || !!why;
  $('#passBtn').disabled = !mine || !G.table;
  let msg = '';
  if (G.over) msg = '';
  else if (!mine) msg = t('waiting', { name: nameOf(G.turn) });
  else if (cards.length && why && why !== 'none') msg = t('why_' + why, { n: G.table ? G.table.play.n : 0 });
  else if (cards.length && !why) msg = t('types')[B.classify(cards).type];
  else msg = G.first ? t('first') : G.table ? t('yourTurn') : t('yourLead');
  $('#msg').textContent = msg;
}

// ---------- the deal's log (📝) ----------
// G.log: what happened this deal as lines of English text, kept in the save; your own turns (marked ">")
// show your hand and what 💡 would have played. G.start: everyone's 13 cards, shown at the end.
const logName = s => (s === 0 ? 'You' : U.en('pool')[G.names[s - 1]]);
const cardsText = cs => cs.slice().sort(B.byPower).map(D.label).join(' ');
const moveText = m => (m.type === 'pass' ? 'pass' : `${cardsText(m.cards)} (${U.en('types')[B.classify(m.cards).type]})`);
function logStart() {
  G.start = G.hands.map(h => h.slice());
  G.log = [`${U.en('title')}, deal ${G.dealNo || 1}. Seats play in order 0 → 1 → 2 → 3 (seat 0 is you).`,
    'Card order: 3 lowest … K A 2 highest; suits ♦ < ♣ < ♥ < ♠.',
    ...[0, 1, 2, 3].map(s => `Seat ${s}: ${logName(s)}, score ${G.scores[s]}`),
    `Your cards: ${cardsText(G.hands[0])}`, ''];
}
function logMove(s, move, hint) {
  if (!G.log) return;
  const lead = G.table ? '' : ' (leads)';
  if (s === 0) G.log.push(`> Your turn${lead}. Hand: ${cardsText(G.hands[0])}${G.table ? ` | to beat: ${moveText({ type: 'play', cards: G.table.cards })}` : ''} | 💡 suggested: ${moveText(hint)} | you: ${moveText(move)}`);
  else G.log.push(`${logName(s)}${lead}: ${moveText(move)}${move.type === 'play' ? ` · ${G.hands[s].length - move.cards.length} card${G.hands[s].length - move.cards.length === 1 ? '' : 's'} left` : ''}`);
}
function logText() {
  const r = G.result, out = (G.log || ['(This deal was started before logs were kept.)']).slice();
  out.push('', `RESULT: ${logName(r.winner)} went out first.`);
  for (let s = 0; s < 4; s++) out.push(`${logName(s)}: ${r.left[s].length} card${r.left[s].length === 1 ? '' : 's'} left${r.left[s].length ? ` (${cardsText(r.left[s])})` : ''}, ${signed(r.pay[s])} this deal, total ${G.scores[s]}`);
  if (G.start) { out.push('', 'Everyone’s starting cards:'); for (let s = 0; s < 4; s++) out.push(`${logName(s)}: ${cardsText(G.start[s])}`); }
  return out.join('\n');
}

// ---------- the game loop ----------
async function loop() {
  const my = ++token;
  while (G && !G.over && my === token) {
    save(); render();
    let move;
    if (G.turn === 0) {
      SFX.turn();
      const hint = B.cpuMove(G, 0, 'normal');
      move = await new Promise(res => { waiting = res; render(); });
      waiting = null;
      if (my === token) logMove(0, move, hint);
    } else {
      await U.wait(CPU_MS);
      if (my !== token) return;
      move = B.cpuMove(G, G.turn, G.level);
      logMove(G.turn, move);
    }
    if (my !== token) return;
    const r = B.apply(G, move);
    selected.clear();
    if (r === 'pass') SFX.pass(); else if (r !== 'clear') SFX.card();
    render();
    if (r === 'clear') { if (G.log) G.log.push('(everyone else passed)'); SFX.pass(); await U.wait(CLEAR_MS); }
    else if (r === 'play' || r === 'pass') await U.wait(r === 'pass' ? 350 : 500);
  }
  if (my === token && G.over) { save(); showResult(); }
}
function showResult(quiet) {
  const r = G.result, w = r.winner;
  if (quiet !== true) (w === 0 ? SFX.win : SFX.lose)();
  const rows = [0, 1, 2, 3].map(s => `<tr class="${s === 0 ? 'me' : ''}"><td>${nameOf(s)}</td>` +
    `<td><div class="cards">${r.left[s].slice().sort(B.byPower).map(c => U.cardH(c)).join('')}</div></td>` +
    `<td class="n ${sign(r.pay[s])}">${signed(r.pay[s])}</td><td class="n">${signed(G.scores[s])}</td></tr>`).join('');
  const body = `<table class="tbl res"><tr><th>${t('colPlayer')}</th><th>${t('colLeft')}</th><th>${t('colDeal')}</th><th>${t('colTotal')}</th></tr>${rows}</table>`;
  U.showModal(w === 0 ? t('youWin') : t('winsTitle', { name: nameOf(w) }), body,
    [[t('log'), () => U.showLog(logText(), () => showResult(true))], [t('next'), nextDeal, true]], { wide: true });
}
function nextDeal() {
  B.newDeal(G); logStart();
  selected.clear(); SFX.deal();
  loop();
}
function newGame(level) {
  token++; waiting = null;
  G = B.newDeal({});
  G.names = U.pickNames(); G.level = level; logStart();
  store.set('bigtwo-level', level);
  selected.clear(); SFX.deal();
  loop();
}

// ---------- input ----------
$('#hand').addEventListener('click', e => {
  const c = e.target.closest('.pc'); if (!c || !waiting) return;
  U.audio();
  const k = +c.dataset.c;
  if (selected.has(k)) selected.delete(k); else selected.add(k);
  SFX.tap(); render();
});
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
  U.audio();
  const act = b.dataset.act;
  if (act === 'play' && waiting && !B.check(G, 0, [...selected])) waiting({ type: 'play', cards: [...selected] });
  else if (act === 'pass' && waiting && G.table) waiting({ type: 'pass' });
  else if (act === 'sort') { bySuit = !bySuit; store.set('bigtwo-sort', bySuit ? 'suit' : 'rank'); render(); }
  else if (act === 'hint' && waiting) {
    const m = B.cpuMove(G, 0, 'normal');
    selected = new Set(m.type === 'play' ? m.cards : []);
    render();
    if (m.type === 'pass') $('#msg').textContent = t('pass') + '?';
    for (const el of document.querySelectorAll(m.type === 'pass' ? '#passBtn' : '#hand .sel')) el.classList.add('hint');
  }
  else if (act === 'rules') U.info(t('rules'), t('rulesBody'));
  else if (act === 'new') U.showModal(t('newQ'), `<p>${t('newBody')}</p>`, [[t('cancel'), null], [t('easy'), () => newGame('easy')], [t('normal'), () => newGame('normal'), true]]);
});
U.setupMute($('#muteBtn'));
window.addEventListener('pagehide', () => { if (G) save(); });

// ---------- boot ----------
U.applyText();
const pickLayout = U.layout(() => { const r = fit(); return r; });
const saved = store.json(SAVE);
const Q = new URLSearchParams(location.search);
if (Q.has('debug') && Q.get('deal')) {
  // ?debug&deal=N: a seeded deal; &auto=N lets the computer make your first N moves (for screenshots).
  G = B.newDeal({}, D.rng(+Q.get('deal'))); G.names = [0, 1, 2]; G.level = 'normal'; logStart();
  let auto = +Q.get('auto') || 0;
  while (!G.over && (G.turn !== 0 || auto-- > 0)) B.apply(G, B.cpuMove(G, G.turn, 'normal'));
  window.B2 = { get G() { return G; }, B, render };
  pickLayout(); loop();
} else if (saved && saved.hands && saved.names) {
  G = saved;
  pickLayout();
  if (G.over) showResult(); else loop();
} else {
  G = B.newDeal({}); G.names = U.pickNames(); G.level = store.get('bigtwo-level') === 'easy' ? 'easy' : 'normal'; logStart();
  pickLayout(); loop();
}
