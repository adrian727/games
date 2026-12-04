'use strict';
// 十三張 (Hong Kong rules): the page. Rules, scoring and the computer players live in logic.js
// (Thirteen); card faces, text, sound and the modal in ../common/ui.js (CardUI).
const T = window.Thirteen, U = window.CardUI, D = window.Deck;
const { $, t, store, SFX } = U;
const SIZES = [3, 5, 5];

U.i18n({
  en: {
    title: 'Thirteen', rowNames: ['Front', 'Middle', 'Back'],
    cats: { highCard: 'High card', pair: 'Pair', twoPair: 'Two pairs', trips: 'Three of a kind', straight: 'Straight', flush: 'Flush', fullHouse: 'Full house', fourKind: 'Four of a kind', straightFlush: 'Straight flush' },
    specials: { dragon: 'Dragon (A to K)', threeStraights: 'Three straights', threeFlushes: 'Three flushes', sixPairs: 'Six pairs' },
    auto: 'Arrange for me', clear: 'Start again', done: 'Done',
    start: 'Tap cards, then tap a row to put them there', moveTo: 'Now tap a row for {n} card(s)', tooMany: 'The {row} holds only {n} cards',
    complete: 'All set. Press Done to compare', foulMsg: 'Fouled: the back must be strongest, then the middle, then the front',
    takeBack: 'Tap a card in a row to take it back',
    foulQ: 'Fouled hand', foulBody: 'Your rows are in the wrong order (the back must be strongest, then the middle, then the front). A fouled hand loses every row to everyone. Play it anyway?',
    change: 'Change it', playAnyway: 'Play anyway',
    specialQ: 'Special hand!', specialBody: 'You have <b>{name}</b>. Declare it to win {n} from each player straight away (unless someone has a bigger special hand), or set your cards as usual?',
    declare: 'Declare it', setNormally: 'Set my cards',
    fouled: 'Fouled', dealPts: '{n} this deal', total: 'Total {n}', youGot: 'You: {n} this deal',
    newQ: 'New game', newBody: 'Scores go back to 0. How good should the computer players be?', easy: 'Easy', normal: 'Normal',
    rulesBody: `<p><b>Goal:</b> set your 13 cards as three poker hands that beat the other players’ hands, row by row. Hong Kong rules.</p>
<p><b>Rows:</b> the <b>front</b> has 3 cards, the <b>middle</b> and <b>back</b> 5 each. The back must be the strongest, then the middle, then the front, or the hand is <b>fouled</b> and loses every row to everyone.</p>
<p><b>Hands</b>, low to high: high card, pair, two pairs, three of a kind, straight, flush, full house, four of a kind, straight flush. A is high (A-2-3-4-5 is the lowest straight). The front only counts high card, pair or three of a kind. Suits never count: equal hands tie.</p>
<p><b>Scoring:</b> you are compared with each player, row by row. Winning a row wins <b>1</b>, or more for a strong row: three of a kind in the front <b>3</b>, a full house in the middle <b>2</b>, four of a kind <b>4</b> at the back or <b>8</b> in the middle, a straight flush <b>5</b> at the back or <b>10</b> in the middle.</p>
<p><b>Special hands</b> win without comparing: three straights, three flushes or six pairs <b>3</b> from each player, a dragon (one of every rank, A to K) <b>13</b>.</p>
<p>Tap cards, then tap a row to put them there. Tap a card in a row to take it back. “Arrange for me” sets the hand the way the computer would. 💡 turns help on or off: tips on the order of your rows and their bonus points.</p>`,
    help: 'Help',
    tipStart: 'Strongest five cards at the back, the next five in the middle, the weakest three in the front.',
    tipFrontMiddle: 'Your front is stronger than your middle: swap them, or the hand is fouled and loses everything.',
    tipMiddleBack: 'Your middle is stronger than your back: swap them, or the hand is fouled and loses everything.',
    tipOk: 'Your rows are in the right order.', tipBonus: 'Bonus if it wins: {list}.',
    tipFrontNote: 'The front counts only high card, pair or three of a kind (no straights or flushes).',
    tipSpecial: 'You have a special hand ({name}): it wins {n} from each player without comparing. Press Done to be offered it.',
  },
  'zh-Hant': {
    title: '十三張', rowNames: ['頭墩', '中墩', '尾墩'],
    cats: { highCard: '散牌', pair: '一對', twoPair: '兩對', trips: '三條', straight: '蛇', flush: '花', fullHouse: '俘虜', fourKind: '四條', straightFlush: '同花順' },
    specials: { dragon: '一條龍', threeStraights: '三順', threeFlushes: '三花', sixPairs: '六對半' },
    auto: '幫我排', clear: '重新排', done: '完成',
    start: '點選牌，再點一墩把牌放進去', moveTo: '再點一墩放這 {n} 張牌', tooMany: '{row}只可以放 {n} 張',
    complete: '排好了，按「完成」比牌', foulMsg: '倒水：尾墩要最大，然後中墩，頭墩最小',
    takeBack: '點墩裏的牌可以拿回來',
    foulQ: '倒水', foulBody: '你的三墩次序不對（尾墩要最大，然後中墩，頭墩最小）。倒水會輸給每一家。照樣出牌？',
    change: '改一改', playAnyway: '照樣出牌',
    specialQ: '報到！', specialBody: '你有<b>{name}</b>。報到可以即時向每家贏 {n} 注（除非有人有更大的報到牌），或者照常排牌？',
    declare: '報到', setNormally: '照常排牌',
    fouled: '倒水', dealPts: '今局 {n}', total: '總分 {n}', youGot: '你今局 {n}',
    newQ: '新遊戲', newBody: '分數會重新計算。電腦玩家要多厲害？', easy: '容易', normal: '普通',
    rulesBody: `<p><b>目標：</b>把 13 張牌排成三組撲克牌，逐墩跟其他玩家比大小。香港玩法。</p>
<p><b>三墩：</b><b>頭墩</b> 3 張，<b>中墩</b>和<b>尾墩</b>各 5 張。尾墩要最大，然後中墩，頭墩最小，否則就是<b>倒水</b>，每墩都輸給每一家。</p>
<p><b>牌型</b>由細至大：散牌、一對、兩對、三條、蛇（順子）、花（同花）、俘虜（葫蘆）、四條、同花順。A 最大（A-2-3-4-5 是最細的蛇）。頭墩只計散牌、一對或三條。不計花色：一樣大就打和。</p>
<p><b>計分：</b>你跟每一家逐墩比較。每贏一墩得 <b>1</b> 注，大牌得多些：頭墩三條 <b>3</b>、中墩俘虜 <b>2</b>、四條尾墩 <b>4</b> 中墩 <b>8</b>、同花順尾墩 <b>5</b> 中墩 <b>10</b>。</p>
<p><b>報到：</b>不用比牌直接贏：三順、三花或六對半向每家贏 <b>3</b> 注，一條龍（A 至 K 各一張）<b>13</b> 注。</p>
<p>點選牌，再點一墩把牌放進去。點墩裏的牌可以拿回來。「幫我排」會像電腦一樣替你排好。💡 開關提示：提示三墩的次序和額外分數。</p>`,
    help: '提示',
    tipStart: '最強的五張放尾墩，其次五張放中墩，最弱三張放頭墩。',
    tipFrontMiddle: '你的頭墩比中墩強：要對調，否則倒水，全輸。',
    tipMiddleBack: '你的中墩比尾墩強：要對調，否則倒水，全輸。',
    tipOk: '三墩次序正確。', tipBonus: '贏的話有額外分數：{list}。',
    tipFrontNote: '頭墩只計散牌、一對或三條（不計順子和同花）。',
    tipSpecial: '你有報到牌（{name}）：不用比牌，每家贏 {n} 注。按「完成」時可以選擇報到。',
  },
});

// ---------- state ----------
// G: see logic.js (hands, sets, scores, result), plus names, level, phase ('arrange' | 'reveal') and
// mine: the rows you're filling, [[front], [middle], [back]].
let G = null;
let selected = new Set();
let flash = '';           // a message that shows until the next tap
const SAVE = 'thirteen-save';
const save = () => store.setJson(SAVE, G);
let help = store.get('thirteen-help') === '1'; // 💡: the tips line
const nameOf = s => U.nameOf(G.names, s);
const signed = n => (n > 0 ? '+' + n : String(n));
const sign = n => (n > 0 ? 'pos' : n < 0 ? 'neg' : '');
const byRank = (a, b) => T.hi(a) - T.hi(b) || D.suit(a) - D.suit(b);
const placed = () => G.mine.flat();
const unplaced = () => G.hands[0].filter(c => !placed().includes(c)).sort(byRank);
const mineSet = () => ({ front: G.mine[0], middle: G.mine[1], back: G.mine[2] });
const catName = key => t('cats')[T.CATS[T.catOf(key)]];

// ---------- layout ----------
const OV = 0.58;
function fit() {
  const wrap = $('#boardWrap'), tb = $('#table'), W = wrap.clientWidth, H = wrap.clientHeight;
  if (!W || !H || !G) return 0;
  const rem = U.remPx();
  if (G.phase === 'reveal') {
    let best = { rw: 0 };
    for (const cols of [1, 2, 4]) {
      const pw = (W - (cols - 1) * 0.5 * rem) / cols - 1.2 * rem;
      const ph = (H - 4.2 * rem - (4 / cols - 1) * 0.5 * rem) / (4 / cols) - 2.6 * rem;
      // Height may run over a little (the showdown scrolls) rather than make the cards tiny.
      const rw = Math.min((pw - 8.5 * rem) / 5.2, Math.max(ph / 4.4, 2.2 * rem), 6 * rem);
      if (rw > best.rw) best = { rw, cols };
    }
    tb.style.setProperty('--rw', Math.max(18, best.rw).toFixed(1) + 'px');
    $('#reveal').style.gridTemplateColumns = `repeat(${best.cols}, minmax(0, auto))`;
    tb.className = 'reveal';
    return best.rw;
  }
  // Your hand: 13 across, or two rows of 7, whichever is bigger; then rows above it (tall) or beside it (wide).
  // The bar's height as last drawn (its message can wrap above the buttons on narrow screens).
  const barH = Math.max(3.8 * rem, $('#bar').offsetHeight), oppH = Math.max(2.8 * rem, $('#opps').offsetHeight);
  const handOne = W / (1 + 12 * OV), handTwo = W / (1 + 6 * OV);
  const tallW = (two) => Math.min(W / 5.6, two ? handTwo : handOne,
    (H - oppH - barH - 3 * 1.5 * rem - 1.6 * rem) / (3 * 1.4 + 0.36 + (two ? 2.9 : 1.4) + 0.3));
  const t1 = tallW(false), t2 = tallW(true);
  const tall = Math.max(t1, t2);
  const wide = Math.min((W - 7 * rem) / 9.9, (H - oppH - 1.6 * rem) / 4.6, (H - oppH - barH - 0.8 * rem) / 3.3);
  const useWide = wide > tall * 1.05, cw = Math.max(20, Math.min(useWide ? wide : tall, 7 * rem));
  tb.style.setProperty('--cw', cw.toFixed(1) + 'px');
  tb.className = 'arrange ' + (useWide ? 'wide' : 'tall');
  tb.dataset.handRows = useWide || t2 > t1 ? 2 : 1;
  return cw;
}
// After drawing: if your hand or the rows still run past the bottom (labels and gaps the estimate missed),
// make the cards smaller until they fit.
function shrinkToFit() {
  const tb = $('#table'), bottom = tb.getBoundingClientRect().bottom;
  for (let i = 0; i < 6; i++) {
    const last = [$('#hand').lastElementChild, $('#rows')].filter(Boolean).map(e => e.getBoundingClientRect().bottom);
    const over = Math.max(...last) - bottom;
    if (over <= 1) return;
    const cw = parseFloat(tb.style.getPropertyValue('--cw'));
    tb.style.setProperty('--cw', Math.max(20, cw - Math.max(2, over / 4)).toFixed(1) + 'px');
  }
}

// ---------- help (💡): the tips line ----------
function tipHTML() {
  if (!G || G.phase === 'reveal') return '';
  const out = [], keys = G.mine.map((r, i) => (r.length === SIZES[i] ? T.evalRow(r) : null));
  const sp = T.special(G.hands[0]);
  if (sp) out.push(t('tipSpecial', { name: t('specials')[sp.type], n: T.SPECIAL[sp.type] }));
  if (!placed().length) { out.push(t('tipStart')); out.push(t('tipFrontNote')); }
  else {
    if (keys[0] != null && keys[1] != null && !(keys[0] < keys[1])) out.push(`<span class="neg">${t('tipFrontMiddle')}</span>`);
    if (keys[1] != null && keys[2] != null && !(keys[1] <= keys[2])) out.push(`<span class="neg">${t('tipMiddleBack')}</span>`);
    if (keys.every(k => k != null) && !T.fouled(mineSet())) {
      out.push(t('tipOk'));
      const bonus = keys.map((k, r) => [r, T.royalty(r, k)]).filter(([, v]) => v > 1);
      if (bonus.length) out.push(t('tipBonus', { list: bonus.map(([r, v]) => `${t('rowNames')[r]} ${catName(keys[r])} +${v}`).join(' · ') }));
    }
  }
  return out.map(x => `<span class="tipLine">${x}</span>`).join('');
}
function showHelp() {
  $('#hintBtn').classList.toggle('on', help);
  const el = $('#tip');
  el.classList.toggle('hidden', !help);
  el.innerHTML = help ? tipHTML().replace('<span class="tipLine">', '<span class="tipLine">💡 ') : '';
}

// ---------- drawing ----------
function render() {
  if (!G) return;
  fit();
  if (G.phase === 'reveal') return renderReveal();
  $('#opps').innerHTML = [1, 2, 3].map(s => `<div class="opp"><div class="badge"><b>${nameOf(s)}</b>` +
    `<span class="pts ${sign(G.scores[s])}">${signed(G.scores[s])}</span></div></div>`).join('') +
    `<div class="opp"><div class="badge turn"><b>${t('you')}</b><span class="pts ${sign(G.scores[0])}">${signed(G.scores[0])}</span></div></div>`;
  const full = placed().length === 13, foul = full && T.fouled(mineSet());
  const keys = G.mine.map((r, i) => (r.length === SIZES[i] ? T.evalRow(r) : null));
  const bad = [false, false, false];
  if (foul) { if (!(keys[0] < keys[1])) bad[0] = bad[1] = true; if (!(keys[1] <= keys[2])) bad[1] = bad[2] = true; }
  $('#rows').innerHTML = G.mine.map((row, r) => {
    const places = Array.from({ length: SIZES[r] }, (_, i) =>
      `<div class="place"><div class="slot"></div>${row[i] != null ? U.cardH(row[i]) : ''}</div>`).join('');
    const what = keys[r] != null ? catName(keys[r]) : '';
    return `<div class="trow${selected.size ? ' target' : ''}${bad[r] ? ' bad' : ''}" data-row="${r}"><div class="lab"><b>${t('rowNames')[r]}</b><span>${what}</span></div>` +
      `<div class="slots">${places}</div></div>`;
  }).join('');
  const hand = unplaced(), two = +$('#table').dataset.handRows === 2 && hand.length > 7;
  const split = two ? [hand.slice(0, Math.ceil(hand.length / 2)), hand.slice(Math.ceil(hand.length / 2))] : [hand];
  $('#hand').innerHTML = split.map(cs => '<div class="row">' + cs.map(c => U.cardH(c, selected.has(c) ? 'sel' : '')).join('') + '</div>').join('');
  let msg = flash;
  if (!msg) msg = selected.size ? t('moveTo', { n: selected.size }) : foul ? t('foulMsg') : full ? t('complete') : placed().length ? t('takeBack') : t('start');
  $('#msg').textContent = msg;
  $('#msg').classList.toggle('neg', !!foul && !selected.size && !flash);
  $('#buttons').innerHTML = `<button class="act blue" data-act="auto">${t('auto')}</button>` +
    (placed().length ? `<button class="act" data-act="clear">${t('clear')}</button>` : '') +
    `<button class="act go" data-act="done"${full ? '' : ' disabled'}>${t('done')}</button>`;
  showHelp();
  fit(); // again, now the bar's real height is known
  shrinkToFit();
}
function renderReveal() {
  const r = G.result;
  const order = [0, 1, 2, 3];
  $('#reveal').innerHTML = order.map(s => {
    const set = G.sets[s], rows = [set.front, set.middle, set.back];
    let banner = '';
    if (set.special) banner = `<span class="banner">${t('specials')[set.special]}</span>`;
    else if (r.foul[s]) banner = `<span class="banner bad">${t('fouled')}</span>`;
    const head = `<div class="head"><b>${nameOf(s)}</b>${banner}<span class="pts ${sign(r.pay[s])}">${signed(r.pay[s])}</span></div>`;
    const vs = s ? r.vs[0][s] : null;
    const prows = rows.map((cs, i) => {
      let mark = '';
      if (vs && vs.rows) { const u = vs.rows[i]; mark = u > 0 ? `<span class="mark pos">✓${u > 1 ? u : ''}</span>` : u < 0 ? `<span class="mark neg">✗${u < -1 ? -u : ''}</span>` : '<span class="mark">=</span>'; }
      const sorted = cs.slice().sort((a, b) => byRank(b, a));
      return `<div class="prow"><div class="cards">${sorted.map(c => U.cardH(c)).join('')}</div>` +
        `<span class="what">${t('rowNames')[i]}<br>${catName(r.keys[s][i])}</span>${mark}</div>`;
    }).join('');
    return `<div class="panel${s === 0 ? ' me' : ''}">${head}${prows}</div>`;
  }).join('');
  $('#msg').textContent = `${t('youGot', { n: signed(r.pay[0]) })} · ${t('total', { n: signed(G.scores[0]) })}`;
  $('#msg').classList.remove('neg');
  $('#buttons').innerHTML = `<button class="act" data-act="log">${t('log')}</button><button class="act go" data-act="next">${t('next')}</button>`;
}

// ---------- the deal's log (📝) ----------
// The deal as English text: your cards and rows, everyone else's, how each row compared, and what the
// "Arrange for me" rows would have scored against the same hands.
const logName = s => (s === 0 ? 'You' : U.en('pool')[G.names[s - 1]]);
const cardsText = cs => cs.slice().sort((a, b) => byRank(b, a)).map(D.label).join(' ');
function setText(set, keys) {
  if (set.special) return [`special hand: ${U.en('specials')[set.special]}`];
  return [set.front, set.middle, set.back].map((cs, i) => `  ${U.en('rowNames')[i]}: ${cardsText(cs)} (${U.en('cats')[T.CATS[T.catOf(keys[i])]]})`);
}
function logText() {
  const r = G.result, out = [`${U.en('title')} (十三張, Hong Kong rules), deal ${G.dealNo}.`,
    'Rows: front 3 cards, middle 5, back 5; back must be strongest, then middle, then front, or the hand is fouled.', '',
    `Your 13 cards: ${cardsText(G.hands[0])}`, ''];
  for (let s = 0; s < 4; s++) {
    out.push(`${logName(s)}${r.foul[s] ? ' (FOULED)' : ''}: ${r.pay[s] > 0 ? '+' : ''}${r.pay[s]} this deal, total ${G.scores[s]}`, ...setText(G.sets[s], r.keys[s]));
    if (s) {
      const v = r.vs[0][s];
      out.push(`  You against ${logName(s)}: ${v.rows ? v.rows.map((u, i) => `${U.en('rowNames')[i]} ${u > 0 ? '+' : ''}${u}`).join(', ') : 'special hand'} = ${v.total > 0 ? '+' : ''}${v.total}`);
    }
  }
  if (!G.sets[0].special) {
    const a = T.bestArrangement(G.hands[0]), alt = T.settle([a, ...G.sets.slice(1)]);
    out.push('', `"Arrange for me" would have set (and scored ${alt.pay[0] > 0 ? '+' : ''}${alt.pay[0]} against the same hands):`, ...setText(a, alt.keys[0]));
  }
  return out.join('\n');
}

// ---------- playing ----------
function deal(fresh) {
  if (fresh) { G = { names: U.pickNames(), level: store.get('thirteen-level') === 'easy' ? 'easy' : 'normal' }; }
  T.newDeal(G);
  G.phase = 'arrange'; G.mine = [[], [], []];
  for (let s = 1; s < 4; s++) G.sets[s] = T.cpuSet(G.hands[s], G.level);
  selected.clear(); flash = '';
  save(); SFX.deal(); render();
  offerSpecial();
}
function offerSpecial() {
  const sp = T.special(G.hands[0]);
  if (!sp || G.phase !== 'arrange') return;
  U.showModal(t('specialQ'), `<p>${t('specialBody', { name: t('specials')[sp.type], n: T.SPECIAL[sp.type] })}</p>`,
    [[t('setNormally'), null], [t('declare'), () => { G.sets[0] = { ...sp.arr, special: sp.type }; reveal(); }, true]]);
}
function reveal() {
  if (!G.sets[0]) G.sets[0] = mineSet();
  T.finish(G);
  G.phase = 'reveal';
  save();
  render();
  (G.result.pay[0] > 0 ? SFX.win : G.result.pay[0] < 0 ? SFX.lose : SFX.card)();
}
function putInRow(r) {
  const cards = [...selected];
  if (G.mine[r].length + cards.length > SIZES[r]) {
    flash = t('tooMany', { row: t('rowNames')[r], n: SIZES[r] }); SFX.bad(); render(); return;
  }
  G.mine[r].push(...cards);
  G.mine[r].sort(byRank);
  selected.clear(); flash = '';
  SFX.card(); save(); render();
}
function newGame(level) {
  store.set('thirteen-level', level);
  deal(true);
}

// ---------- input ----------
$('#hand').addEventListener('click', e => {
  const c = e.target.closest('.pc'); if (!c || G.phase !== 'arrange') return;
  U.audio();
  const k = +c.dataset.c;
  if (selected.has(k)) selected.delete(k); else selected.add(k);
  flash = ''; SFX.tap(); render();
});
$('#rows').addEventListener('click', e => {
  const row = e.target.closest('.trow'); if (!row || G.phase !== 'arrange') return;
  U.audio();
  const r = +row.dataset.row, c = e.target.closest('.pc');
  if (selected.size) return putInRow(r);
  if (c) { G.mine[r] = G.mine[r].filter(x => x !== +c.dataset.c); flash = ''; SFX.tap(); save(); render(); }
});
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
  U.audio();
  const act = b.dataset.act;
  if (act === 'auto') {
    const a = T.bestArrangement(G.hands[0]);
    G.mine = [a.front, a.middle, a.back].map(r => r.sort(byRank));
    selected.clear(); flash = ''; SFX.deal(); save(); render();
  } else if (act === 'clear') { G.mine = [[], [], []]; selected.clear(); flash = ''; SFX.tap(); save(); render(); }
  else if (act === 'done') {
    if (T.fouled(mineSet())) U.showModal(t('foulQ'), `<p>${t('foulBody')}</p>`, [[t('change'), null], [t('playAnyway'), reveal, true]]);
    else reveal();
  }
  else if (act === 'next') deal(false);
  else if (act === 'log' && G.phase === 'reveal') U.showLog(logText());
  else if (act === 'help') { help = !help; store.set('thirteen-help', help ? '1' : '0'); render(); }
  else if (act === 'rules') U.info(t('rules'), t('rulesBody'));
  else if (act === 'new') U.showModal(t('newQ'), `<p>${t('newBody')}</p>`, [[t('cancel'), null], [t('easy'), () => newGame('easy')], [t('normal'), () => newGame('normal'), true]]);
});
U.setupMute($('#muteBtn'));

// ---------- boot ----------
U.applyText();
U.layout(() => { if (!G) return 0; render(); return parseFloat($('#table').style.getPropertyValue(G.phase === 'reveal' ? '--rw' : '--cw')) || 0; });
const Q = new URLSearchParams(location.search);
const saved = store.json(SAVE);
if (Q.has('debug') && Q.get('deal')) {
  // ?debug&deal=N: a seeded deal; &auto arranges your hand; &reveal shows the result (for screenshots).
  G = { names: [0, 1, 2], level: 'normal' };
  T.newDeal(G, D.rng(+Q.get('deal')));
  G.phase = 'arrange'; G.mine = [[], [], []];
  for (let s = 1; s < 4; s++) G.sets[s] = T.cpuSet(G.hands[s], G.level);
  if (Q.has('auto') || Q.has('reveal')) { const a = T.bestArrangement(G.hands[0]); G.mine = [a.front, a.middle, a.back]; }
  if (Q.has('part')) { const a = T.bestArrangement(G.hands[0]); G.mine = [[], a.middle, []]; }
  render();
  if (Q.has('reveal')) reveal();
  window.T13 = { get G() { return G; }, T, render };
} else if (saved && saved.hands && saved.mine && saved.phase) {
  G = saved; render();
} else deal(true);
