'use strict';
// Contract bridge (橋牌): the page. Rules, scoring and the computer players live in logic.js (Bridge);
// card faces, text, sound and the modal in ../common/ui.js (CardUI).
const L = window.Bridge, U = window.CardUI, D = window.Deck;
const { $, t, store, SFX } = U;
const BID_MS = 900;    // a computer player's call
const CARD_MS = 800;   // a computer player's card
const TRICK_MS = 1400; // a finished trick stays on the table
const SHOW_MS = 2600;  // the final auction stays up before play starts

U.i18n({
  en: {
    title: 'Bridge', hint: 'Hint', play: 'Play', pass: 'Pass', double: 'Double', redouble: 'Redouble', bid: 'Bid', bidX: 'Bid {b}',
    nt: 'NT', passShort: 'Pass', xShort: 'X', xxShort: 'XX', partner: 'partner', dummy: 'dummy', declarer: 'declarer',
    dealN: 'Deal {n} of 4', vulNone: 'Nobody vulnerable', vulUs: 'We are vulnerable', vulThem: 'They are vulnerable', vulBoth: 'Both vulnerable',
    score: 'We {a} · They {b}', contractBy: '{c} by {name} · needs {n}', tricks: 'Tricks: we {a} · they {b}',
    yourCall: 'Your call: pick a number and a suit', thinking: '{name} is thinking…',
    yourCard: 'Your turn: tap a card', partnerCard: 'Your partner’s turn: tap one of their cards (top)',
    follow: 'Follow suit: play a {s}', suitName: ['club', 'diamond', 'heart', 'spade'],
    final: 'The contract is {c}, played by {name}.', youDeclare: 'Your side won the bidding: you play your partner’s cards as well as yours.',
    theyDeclare: 'You and your partner defend: take {n} tricks to beat it.',
    passedOut: 'All four passed', passedOutBody: 'Nobody opened the bidding, so the cards are dealt again.',
    made: 'Made it!', madeBy: '{name} made it', down: 'Down {n}', beat: 'You beat it!',
    resContract: 'Contract', resTricks: 'Tricks taken', we: 'We', they: 'They', resDeal: 'This deal', resTotal: 'Total',
    roundDone: 'That was deal 4 of 4: a new round of four starts.', hands: 'The cards', auctionTitle: 'The bidding',
    suggest: 'Suggested: {b}', newQ: 'New game', newBody: 'Scores go back to 0. How well should the computer players play their cards?',
    easy: 'Easy', normal: 'Normal',
    rulesBody: `<p><b>Teams:</b> you (bottom) and your partner (top) play against the two at the sides.</p>
<p><b>Bidding:</b> starting with the dealer, each player bids or passes. A bid is a number and a suit or NT (no trumps), and promises that your side will win that many tricks <b>plus six</b>: 2♥ means 8 tricks with hearts as trumps. Each bid must be higher than the last: a bigger number, or the same number in a higher suit (♣ &lt; ♦ &lt; ♥ &lt; ♠ &lt; NT). <b>Double</b> raises the stakes on the other side’s bid; <b>Redouble</b> raises them again. Three passes in a row end the bidding, and the last bid is the <b>contract</b>.</p>
<p><b>Play:</b> the player who first bid the contract’s suit for the winning side is the <b>declarer</b>; their partner is the <b>dummy</b>, whose cards are laid face up after the first card. The player left of the declarer leads. Everyone must play the suit led if they can; if not, any card, a trump if you like. The highest trump wins the trick, or else the highest card of the suit led. The winner leads next. When your side has the contract, you play both your cards and your partner’s.</p>
<p><b>Scoring</b> (Chicago, rounds of four deals): a contract made scores 20 a trick for ♣ ♦, 30 for ♥ ♠, and for NT 40 for the first trick and 30 after, counting the tricks over six you bid. 100 or more (3NT, 4♥, 4♠, 5♣, 5♦) is a <b>game</b>: a bonus of 300, or 500 vulnerable; less is 50. Bidding and making 6 or 7 adds a slam bonus. Extra tricks score too. When a contract fails, the other side gets 50 a trick short (100 vulnerable), more if doubled.</p>
<p><b>Vulnerable</b> (red in the bidding): deal 1 nobody, deals 2 and 3 the dealer’s side, deal 4 both. Bonuses and penalties are bigger.</p>
<p><b>What the computer’s bids mean</b> (a simple standard system; count A 4, K 3, Q 2, J 1): one of a suit opens with 12–21 points, 1♥ and 1♠ with five or more cards; 1NT is 15–17 with no short suit, 2NT 20–21; 2♣ is 22 or more. 2♦, 2♥, 2♠ and three-level openings are weak with a long suit. After 1NT, 2♣ asks for four hearts or spades.</p>
<p>💡 suggests a bid or a card. Tap the contract at the bottom to see the bidding again. The game is saved as you play.</p>`,
  },
  'zh-Hant': {
    title: '橋牌', hint: '提示', play: '出牌', pass: '不叫', double: '加倍', redouble: '再加倍', bid: '叫牌', bidX: '叫 {b}',
    nt: '無將', passShort: '不叫', xShort: '加倍', xxShort: '再加倍', partner: '夥伴', dummy: '夢家', declarer: '莊家',
    dealN: '第 {n} 局（共 4 局）', vulNone: '雙方無局', vulUs: '我方有局', vulThem: '對方有局', vulBoth: '雙方有局',
    score: '我方 {a}・對方 {b}', contractBy: '{name} 主打 {c}・要 {n} 墩', tricks: '墩數：我方 {a}・對方 {b}',
    yourCall: '輪到你叫牌：揀數字和花色', thinking: '{name} 想緊…',
    yourCard: '輪到你：點一張牌', partnerCard: '輪到夥伴：點夥伴（上方）的一張牌',
    follow: '要跟出同一花色：出{s}', suitName: ['梅花', '階磚', '紅心', '葵扇'],
    final: '定約是 {c}，由 {name} 主打。', youDeclare: '我方贏得叫牌：你要打自己和夥伴兩手牌。',
    theyDeclare: '你和夥伴防守：贏 {n} 墩就擊敗定約。',
    passedOut: '四家都不叫', passedOutBody: '沒有人開叫，重新發牌。',
    made: '完成定約！', madeBy: '{name} 完成定約', down: '倒 {n} 墩', beat: '擊敗定約！',
    resContract: '定約', resTricks: '莊家贏得', we: '我方', they: '對方', resDeal: '今局', resTotal: '總分',
    roundDone: '四局完成，開始新一輪。', hands: '四家的牌', auctionTitle: '叫牌過程',
    suggest: '建議：{b}', newQ: '新遊戲', newBody: '分數會重新計算。電腦玩家打牌要多厲害？', easy: '容易', normal: '普通',
    rulesBody: `<p><b>隊伍：</b>你（下方）和夥伴（上方）一隊，對左右兩家。</p>
<p><b>叫牌：</b>由發牌的人開始，每人輪流叫牌或「不叫」。叫牌是一個數字加一個花色或「無將」（沒有王牌），承諾你方會贏得該數字<b>加六</b>墩：2♥ 即是以紅心做王牌贏 8 墩。每次叫牌要比上一個高：數字更大，或數字相同而花色更高（♣ &lt; ♦ &lt; ♥ &lt; ♠ &lt; 無將）。<b>加倍</b>令對方的叫牌輸贏加大，<b>再加倍</b>再加大。連續三家不叫，叫牌結束，最後的叫牌就是<b>定約</b>。</p>
<p><b>打牌：</b>贏得定約一方之中，最先叫出定約花色的人是<b>莊家</b>，莊家的夥伴是<b>夢家</b>，夢家的牌在第一張牌出後攤開。莊家左邊的人首先出牌。每人必須跟出同一花色；沒有的話可以出任何牌，包括王牌。有王牌的話最大的王牌贏，否則所出花色最大的牌贏。贏的人下一墩先出。我方做莊時，你要打自己和夥伴兩手牌。</p>
<p><b>計分</b>（芝加哥制，四局一輪）：完成定約，叫牌中超過六墩的每墩得分：♣ ♦ 20，♥ ♠ 30，無將第一墩 40、之後 30。合共 100 或以上（3 無將、4♥、4♠、5♣、5♦）是<b>成局</b>，獎 300，有局 500；不足 100 獎 50。叫到並完成 6 或 7 有滿貫獎分。超額的墩也計分。定約失敗，對方每墩得 50（有局 100），加倍更多。</p>
<p><b>有局</b>（叫牌表中紅色）：第 1 局雙方無局，第 2、3 局發牌一方有局，第 4 局雙方有局。獎分和罰分都較大。</p>
<p><b>電腦叫牌的意思</b>（簡單的標準制；A 4 點、K 3、Q 2、J 1）：開叫一階花色有 12–21 點，1♥、1♠ 至少五張；1 無將 15–17 點、牌型平均；2 無將 20–21 點；2♣ 22 點或以上。2♦、2♥、2♠ 和三階開叫是長套弱牌。1 無將之後，2♣ 問有沒有四張紅心或葵扇。</p>
<p>💡 建議叫甚麼或出哪張牌。點下方的定約可以再看叫牌過程。遊戲會自動儲存。</p>`,
  },
});

// ---------- state ----------
let G = null;              // the game (see logic.js), plus G.names and G.level
let waiting = null;        // resolves your call or card when it's your turn
let token = 0;             // bumps to stop a running game loop
let sel = null;            // the card you've picked
let selLv = 0, selSt = -1; // the bid you're building
let hintCall = null;       // a suggested call to light up
let showLast = false;      // the finished trick stays on the table
let showAuction = false;   // the final bidding stays up a moment
let banner = '';           // the contract, until the first trick is over
let note = '';             // a short-lived message (follow suit, a hint)
const SAVE = 'bridge-save';
const save = () => store.setJson(SAVE, G);
const nameOf = s => U.nameOf(G.names, s);
const SYM = ['♣', '♦', '♥', '♠'];
const COLS = [1, 2, 3, 0]; // the auction's columns: West, North, East, South

const strainH = s => (s === 4 ? t('nt') : `<span class="${s === 1 || s === 2 ? 'r' : 'k'}">${SYM[s]}</span>`);
function callH(c) {
  if (c === 'P') return t('passShort');
  if (c === 'X') return t('xShort');
  if (c === 'XX') return t('xxShort');
  return L.lvl(c) + strainH(L.stn(c));
}
const contractH = ct => ct.level + strainH(ct.strain) + (ct.dbl ? ' ' + t(ct.dbl === 2 ? 'xxShort' : 'xShort') : '');
const ours = () => !!G.contract && L.side(G.contract.decl) === 0;
// The seats you play: your own, and your partner's when your side has the contract.
const human = s => s === 0 || (s === 2 && ours());
function faceUp(s) {
  if (s === 0) return true;
  if (G.phase !== 'play' || !L.dummyShown(G)) return false;
  return s === L.dummyOf(G) || (s === 2 && ours());
}

// ---------- rows of cards ----------
const OVH = 0.5, OVN = 0.45, OVS = 0.42, SG = 0.2; // how much of each card shows; the extra gap between suits
function groups(hand) {
  const g = [[], [], [], []];
  for (const c of L.sortHand(hand)) g[L.DISPLAY.indexOf(L.bsuit(c))].push(c);
  return g.filter(a => a.length);
}
const units = (gs, ov) => { const n = gs.reduce((a, g) => a + g.length, 0); return n ? 1 + (n - 1) * ov + (gs.length - 1) * SG : 0; };
// Your hand in two rows, split between suits as evenly as it goes.
function split(gs) {
  let best = null;
  for (let i = 1; i < gs.length; i++) {
    const rows = [gs.slice(0, i), gs.slice(i)], w = Math.max(units(rows[0], OVH), units(rows[1], OVH));
    if (!best || w < best.w) best = { rows, w };
  }
  return best && best.rows;
}
function cardCls(s, c) {
  let k = '';
  if (c === sel) k += ' sel';
  if (G.phase === 'play' && waiting && G.turn === s && !L.legalCards(G.hands[s], G.trick).includes(c)) k += ' dim';
  return k;
}
const rowH = (gs, s) => '<div class="crow">' + gs.map((g, gi) => g.map((c, j) => U.cardH(c, (gi && !j ? 'gap' : '') + cardCls(s, c))).join('')).join('') + '</div>';

// ---------- layout ----------
// Your hand fills the width (one row, or two if that makes the cards clearly bigger); the rest goes to
// the middle (the auction and bidding box, or the trick) and the other seats.
let lay = { split: false }, drawnSplit = null;
function fit() {
  const wrap = $('#boardWrap'), tb = $('#table'), W = wrap.clientWidth, H = wrap.clientHeight;
  if (!W || !H || !G) return 0;
  const rem = U.remPx(), gap = 0.4 * rem;
  tb.classList.toggle('short', H < 26 * rem);
  const barH = Math.max(3.2 * rem, $('#bar').offsetHeight);
  const gs = groups(G.hands[0]), sp = split(gs);
  const bidView = tb.classList.contains('bidding');
  if (bidView) tb.classList.toggle('wide', W >= 42 * rem);
  let best = null;
  for (const rows of sp ? [[gs], sp] : [[gs]]) {
    const wU = Math.max(1, ...rows.map(r => units(r, OVH)));
    const hU = rows.length * 1.4 + (rows.length - 1) * 0.1 + 0.3;
    const tW = (W - 8) / wU;
    let r;
    if (bidView) {
      const a = Math.min($('#auction').scrollHeight, 13 * rem), b = $('#bidbox').offsetHeight;
      const midH = tb.classList.contains('wide') ? Math.max(a, b) : a + b + 0.6 * rem;
      r = { t: Math.max(16, Math.min(tW, (H - midH - barH - 2 * gap) / hU, 7 * rem)), d: 0, p: 0 };
    } else r = playFit(W, H, rem, gap, barH, tW, hU);
    if (!best || r.t > best.t * 1.1) best = { ...r, split: rows.length === 2 };
  }
  tb.style.setProperty('--t', best.t.toFixed(1) + 'px');
  tb.style.setProperty('--d', best.d.toFixed(1) + 'px');
  tb.style.setProperty('--p', best.p.toFixed(1) + 'px');
  lay = best;
  if (drawnSplit !== null && drawnSplit !== lay.split) renderHand();
  return best.t;
}
function playFit(W, H, rem, gap, barH, tW, hU) {
  const box = s => $('#seat' + s + ' .badge');
  const bw = s => (box(s) ? box(s).offsetWidth : 5 * rem), bh = s => (box(s) ? box(s).offsetHeight : 2.6 * rem);
  const up2 = faceUp(2) && G.hands[2].length > 0;
  const ds = [1, 3].find(s => faceUp(s) && G.hands[s].length);
  const k = ds ? Math.max(...groups(G.hands[ds]).map(g => g.length)) : 0;
  // Partner's face-up cards go beside their name, or under it on a narrow screen.
  const stack = W < 36 * rem;
  $('#seat2').classList.toggle('stack', stack);
  const dCap = Math.min(up2 ? (W - (stack ? 0 : bw(2) + 1.4 * rem) - 8) / units(groups(G.hands[2]), OVN) : Infinity,
    ds ? (W * 0.36) / (1 + (k - 1) * OVS) : Infinity);
  const sideBadge = Math.max(bh(1), bh(3));
  const need = tt => {
    const d = Math.min(tt * 0.75, dCap);
    const colW = s => (s === ds ? Math.max(bw(s), d * (1 + (k - 1) * OVS)) : bw(s));
    const p = Math.max(16, Math.min(tt * 0.8, (W - colW(1) - colW(3) - 2 * gap) / 3.4));
    const cardsH = d * (1.4 + (human(2) ? 0.28 : 0));
    const topH = up2 ? (stack ? bh(2) + 0.2 * rem + cardsH : Math.max(bh(2), cardsH)) : bh(2);
    const midH = Math.max(3.3 * p, ds ? sideBadge + 0.6 * rem + 3.5 * d : sideBadge);
    return { h: topH + midH + barH + hU * tt + 3 * gap, d, p };
  };
  let lo = 16, hi = Math.max(16, Math.min(tW, 7 * rem));
  if (need(hi).h <= H) lo = hi;
  else for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (need(m).h <= H) lo = m; else hi = m; }
  const r = need(lo);
  return { t: lo, d: r.d, p: r.p };
}

// ---------- drawing ----------
function render() {
  if (!G) return;
  const bidView = G.phase === 'bid' || showAuction;
  $('#table').classList.toggle('bidding', bidView);
  if (bidView) { $('#auction').innerHTML = auctionH(true); $('#auction').scrollTop = 1e6; renderBidBox(); }
  else { for (const s of [1, 2, 3]) renderSeat(s); renderTrick(); }
  renderBar();
  fit();
  renderHand();
}
function renderHand() {
  const gs = groups(G.hands[0]), rows = lay.split ? split(gs) || [gs] : [gs];
  $('#hand').innerHTML = rows.map(r => rowH(r, 0)).join('');
  $('#hand').classList.toggle('live', !!waiting && G.phase === 'play' && G.turn === 0);
  drawnSplit = lay.split;
}
function renderSeat(s) {
  const el = $('#seat' + s), ct = G.contract, n = G.hands[s].length, up = faceUp(s) && n > 0;
  const role = ct ? (s === ct.decl ? t('declarer') : s === L.dummyOf(G) ? t('dummy') : '') : '';
  const sub = [s === 2 ? t('partner') : '', role].filter(Boolean).join(' · ');
  const turn = G.phase === 'play' && G.turn === s;
  let h = `<div class="badge${turn ? ' turn' : ''}"><b>${nameOf(s)}</b>${sub ? `<small>${sub}</small>` : ''}` +
    (up ? '' : `<span class="left">${U.cardH(null)}${n}</span>`) + '</div>';
  if (up) {
    const gs = groups(G.hands[s]), live = !!waiting && turn && human(s);
    h += `<div class="cards${live ? ' live' : ''}">` + (s === 2 ? rowH(gs, s) : gs.map(g => rowH([g], s)).join('')) + '</div>';
  }
  el.innerHTML = h;
  el.classList.toggle('mine', s === 2 && ours());
}
let drawnTrick = '';
function renderTrick() {
  const last = !G.trick.length && showLast && G.lastTrick;
  const tr = last ? G.lastTrick.trick : G.trick, win = last ? G.lastTrick.win : -1;
  const h = tr.map(x => U.cardH(x.c, 'at' + x.s + (x.s === win ? ' win' : ''))).join('');
  if (h !== drawnTrick) { $('#trick').innerHTML = h; drawnTrick = h; } // redrawing would replay the cards landing
}
// The auction as a table: West, North, East, South; vulnerable seats in red.
function auctionH(live) {
  const head = COLS.map(s => `<th class="${G.vul[L.side(s)] ? 'vul' : ''}${live && G.phase === 'bid' && G.turn === s ? ' turn' : ''}">${nameOf(s)}` +
    `<small>${s === 2 ? t('partner') : '&nbsp;'}</small></th>`).join('');
  const cells = [];
  for (let i = 0; i < COLS.indexOf(G.dealer); i++) cells.push('<td class="e"></td>');
  for (const c of G.auction) cells.push(`<td class="${c === 'P' ? 'pass' : ''}">${callH(c)}</td>`);
  if (live && G.phase === 'bid') cells.push('<td class="now">?</td>');
  while (cells.length % 4) cells.push('<td class="e"></td>');
  let rows = '';
  for (let i = 0; i < cells.length; i += 4) rows += '<tr>' + cells.slice(i, i + 4).join('') + '</tr>';
  return `<table class="auc"><tr>${head}</tr>${rows}</table>`;
}
const legalNow = c => !!waiting && G.phase === 'bid' && L.legalCall(G.auction, G.dealer, 0, c);
function renderBidBox() {
  for (const b of document.querySelectorAll('#levels button')) {
    const lv = +b.dataset.lv;
    b.disabled = ![0, 1, 2, 3, 4].some(s => legalNow(L.mk(lv, s)));
    b.classList.toggle('on', lv === selLv);
  }
  for (const b of document.querySelectorAll('#strains button')) {
    const s = +b.dataset.st;
    b.disabled = selLv ? !legalNow(L.mk(selLv, s)) : ![1, 2, 3, 4, 5, 6, 7].some(lv => legalNow(L.mk(lv, s)));
    b.classList.toggle('on', s === selSt);
  }
  for (const b of document.querySelectorAll('#calls [data-call]')) {
    b.disabled = !legalNow(b.dataset.call);
    b.classList.toggle('hint', hintCall === b.dataset.call);
  }
  const b = selLv && selSt >= 0 ? L.mk(selLv, selSt) : null, ok = b != null && legalNow(b);
  $('#bidBtn').innerHTML = ok ? t('bidX', { b: callH(b) }) : t('bid');
  $('#bidBtn').disabled = !ok;
  $('#bidBtn').classList.toggle('hint', ok && hintCall === b);
}
const chip = (h, cls = '') => `<span class="chip ${cls}">${h}</span>`;
function renderBar() {
  let info = '';
  if (G.phase === 'bid' || !G.contract) {
    const [v0, v1] = G.vul;
    info = chip(t('dealN', { n: (G.dealNo - 1) % 4 + 1 })) +
      chip(t(v0 && v1 ? 'vulBoth' : v0 ? 'vulUs' : v1 ? 'vulThem' : 'vulNone'), v0 || v1 ? 'vul' : '') +
      chip(t('score', { a: G.scores[0], b: G.scores[1] }));
  } else {
    const ct = G.contract;
    info = `<button class="chip ct" data-act="auction">${t('contractBy', { c: contractH(ct), name: nameOf(ct.decl), n: ct.level + 6 })}</button>` +
      chip(t('tricks', { a: G.won[0], b: G.won[1] }));
  }
  $('#info').innerHTML = info;
  let m = '';
  if (G.phase === 'bid') m = waiting ? t('yourCall') : t('thinking', { name: nameOf(G.turn) });
  else if (G.phase === 'play' && !showAuction) {
    const who = G.turn === L.dummyOf(G) ? G.contract.decl : G.turn;
    m = waiting ? t(G.turn === 0 ? 'yourCard' : 'partnerCard') : t('thinking', { name: nameOf(who) });
  }
  $('#msg').innerHTML = [note || banner, note ? '' : m].filter(Boolean).join(' ');
  $('#bidBtn').classList.toggle('hidden', G.phase !== 'bid');
  $('#playBtn').classList.toggle('hidden', G.phase !== 'play' || showAuction);
  $('#playBtn').disabled = !(waiting && sel != null);
}

// ---------- the game loop ----------
async function loop() {
  const my = ++token;
  while (G && G.phase !== 'done' && my === token) {
    save(); render();
    if (G.phase === 'bid') {
      let call;
      if (G.turn === 0) {
        SFX.turn();
        call = await new Promise(res => { waiting = res; render(); });
        waiting = null;
      } else {
        await U.wait(BID_MS);
        if (my !== token) return;
        call = L.cpuBid(G, G.turn);
      }
      if (my !== token) return;
      selLv = 0; selSt = -1; hintCall = null; note = '';
      const r = L.bid(G, call);
      if (call === 'P') SFX.pass(); else SFX.tap();
      if (r === 'contract') {
        const ct = G.contract;
        banner = t('final', { c: contractH(ct), name: nameOf(ct.decl) }) + ' ' + (ours() ? t('youDeclare') : t('theyDeclare', { n: 8 - ct.level }));
        showAuction = true; render();
        await U.wait(SHOW_MS);
        showAuction = false;
        if (my !== token) return;
      }
    } else {
      const s = G.turn;
      let c;
      if (human(s)) {
        SFX.turn();
        c = await new Promise(res => { waiting = res; render(); });
        waiting = null;
      } else {
        await U.wait(CARD_MS);
        if (my !== token) return;
        c = L.cpuCard(G, s, G.level);
      }
      if (my !== token) return;
      sel = null; note = '';
      const r = L.play(G, c);
      SFX.card();
      if (r !== 'card') {
        showLast = true; render();
        await U.wait(TRICK_MS);
        showLast = false; banner = '';
        if (my !== token) return;
      }
    }
  }
  if (my === token && G.phase === 'done') { save(); render(); showResult(); }
}
// ---------- the deal's log (📝) ----------
// Everything about the deal as English text, from the saved game: the hands, the auction and every trick.
const DIR = ['South', 'West', 'North', 'East'];
const logName = s => `${DIR[s]} (${s === 0 ? 'you' : s === 2 ? 'your partner, ' + U.en('pool')[G.names[1]] : U.en('pool')[G.names[s - 1]]})`;
const cardText = c => D.RANKS[D.rank(c)] + SYM[L.bsuit(c)];
const strainText = st => (st === 4 ? 'NT' : SYM[st]);
const callText = c => (c === 'P' ? 'Pass' : c === 'X' ? 'Double' : c === 'XX' ? 'Redouble' : L.lvl(c) + strainText(L.stn(c)));
const handText = h => [3, 2, 1, 0].map(su => SYM[su] + ' ' + (L.sortHand(h).filter(c => L.bsuit(c) === su).map(c => D.RANKS[D.rank(c)]).join(' ') || '-')).join('   ');
function logText() {
  const r = G.result, out = [];
  const [v0, v1] = G.vul;
  out.push(`${U.en('title')} (Chicago scoring), deal ${(G.dealNo - 1) % 4 + 1} of 4. You are South; your partner is North.`,
    `Dealer: ${logName(G.dealer)}. Vulnerable: ${v0 && v1 ? 'both sides' : v0 ? 'North-South (you)' : v1 ? 'East-West' : 'nobody'}.`, '', 'Hands:');
  for (const s of [2, 1, 3, 0]) out.push(`${logName(s)}: ${handText(G.orig[s])}`);
  out.push('', 'Auction:');
  G.auction.forEach((c, i) => out.push(`${logName((G.dealer + i) % 4)}: ${callText(c)}`));
  if (r.passout) { out.push('', 'RESULT: passed out (everyone passed), so the deal is played again.'); return out.join('\n'); }
  const ct = r.contract;
  out.push('', `Contract: ${ct.level}${strainText(ct.strain)}${ct.dbl ? (ct.dbl === 2 ? ' redoubled' : ' doubled') : ''} by ${logName(ct.decl)}; dummy ${logName(L.dummyOf(G))}.`, '', 'Play (first card is the lead):');
  G.tricks.forEach((tr, i) => out.push(`Trick ${i + 1}: ` + tr.cards.map((c, j) => `${DIR[(tr.lead + j) % 4]} ${cardText(c)}`).join(', ') + ` → won by ${DIR[tr.win]}`));
  out.push('', `RESULT: declarer took ${r.tricks} tricks, needed ${r.need} (${r.tricks >= r.need ? 'made' + (r.tricks > r.need ? ', ' + (r.tricks - r.need) + ' over' : '') : 'down ' + (r.need - r.tricks)}).`,
    `Points this deal: North-South +${r.gain[0]}, East-West +${r.gain[1]}. Total: North-South ${G.scores[0]}, East-West ${G.scores[1]}.`);
  return out.join('\n');
}

function handsH() {
  const seat = s => `<div><b>${nameOf(s)}</b>` + [3, 2, 1, 0].map(su => `<span class="su">${strainH(su)} ` +
    (L.sortHand(G.orig[s]).filter(c => L.bsuit(c) === su).map(c => D.RANKS[D.rank(c)]).join(' ') || '–') + '</span>').join('') + '</div>';
  return `<p><b>${t('hands')}</b></p><div class="hands">${[2, 3, 1, 0].map(seat).join('')}</div>`;
}
function showResult(quiet) {
  const r = G.result;
  const again = () => U.showLog(logText(), () => showResult(true));
  if (r.passout) { if (quiet !== true) SFX.pass(); U.showModal(t('passedOut'), `<p>${t('passedOutBody')}</p>`, [[t('log'), again], [t('ok'), nextDeal, true]]); return; }
  const ct = r.contract, we = L.side(ct.decl) === 0, made = r.tricks >= r.need;
  if (quiet !== true) (we === made ? SFX.win : SFX.lose)();
  const title = we ? (made ? t('made') : t('down', { n: r.need - r.tricks })) : made ? t('madeBy', { name: nameOf(ct.decl) }) : t('beat');
  const g = n => (n ? '+' + n : '0');
  const body = `<table class="tbl"><tr><td>${t('resContract')}</td><td class="n">${contractH(ct)} · ${nameOf(ct.decl)}</td></tr>` +
    `<tr><td>${t('resTricks')}</td><td class="n">${r.tricks} / ${r.need}</td></tr></table>` +
    `<table class="tbl"><tr><th></th><th>${t('we')}</th><th>${t('they')}</th></tr>` +
    `<tr><td>${t('resDeal')}</td><td class="n${r.gain[0] ? ' pos' : ''}">${g(r.gain[0])}</td><td class="n">${g(r.gain[1])}</td></tr>` +
    `<tr class="me"><td>${t('resTotal')}</td><td class="n">${G.scores[0]}</td><td class="n">${G.scores[1]}</td></tr></table>` +
    (G.dealNo % 4 === 0 ? `<p>${t('roundDone')}</p>` : '') + handsH();
  U.showModal(title, body, [[t('log'), again], [t('next'), nextDeal, true]], { wide: true });
}
function resetUI() { sel = null; selLv = 0; selSt = -1; hintCall = null; note = ''; banner = ''; showLast = false; showAuction = false; }
function nextDeal() {
  L.nextDeal(G);
  resetUI(); SFX.deal();
  loop();
}
function newGame(level) {
  token++; waiting = null;
  G = L.newDeal({});
  G.names = U.pickNames(); G.level = level;
  store.set('bridge-level', level);
  resetUI(); SFX.deal();
  loop();
}

// ---------- input ----------
$('#levels').innerHTML = [1, 2, 3, 4, 5, 6, 7].map(lv => `<button data-lv="${lv}">${lv}</button>`).join('');
const drawStrains = () => { $('#strains').innerHTML = [0, 1, 2, 3, 4].map(s => `<button data-st="${s}">${strainH(s)}</button>`).join(''); };
drawStrains();
$('#table').addEventListener('click', e => {
  const el = e.target.closest('.cards .pc[data-c]');
  if (!el || !waiting || G.phase !== 'play') return;
  const c = +el.dataset.c, s = G.turn;
  if (!G.hands[s].includes(c) || !human(s)) return;
  U.audio();
  if (!L.legalCards(G.hands[s], G.trick).includes(c)) {
    SFX.bad(); note = t('follow', { s: t('suitName')[L.bsuit(G.trick[0].c)] }); render();
    return;
  }
  if (sel === c) { waiting(c); return; }
  sel = c; note = ''; SFX.tap(); render();
});
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act], [data-lv], [data-st], [data-call], #bidBtn');
  if (!b || b.disabled || !G) return;
  U.audio();
  if (b.dataset.lv) {
    selLv = +b.dataset.lv;
    if (selSt >= 0 && !legalNow(L.mk(selLv, selSt))) selSt = -1;
    SFX.tap(); render();
  } else if (b.dataset.st) {
    selSt = +b.dataset.st;
    if (!selLv || !legalNow(L.mk(selLv, selSt))) selLv = [1, 2, 3, 4, 5, 6, 7].find(lv => legalNow(L.mk(lv, selSt))) || 0;
    SFX.tap(); render();
  } else if (b.dataset.call) {
    if (legalNow(b.dataset.call)) waiting(b.dataset.call);
  } else if (b.id === 'bidBtn') {
    const c = L.mk(selLv, selSt);
    if (selLv && selSt >= 0 && legalNow(c)) waiting(c);
  } else {
    const act = b.dataset.act;
    if (act === 'play' && waiting && sel != null && G.phase === 'play') waiting(sel);
    else if (act === 'hint' && waiting) {
      if (G.phase === 'bid') {
        const c = L.cpuBid(G, 0);
        hintCall = c;
        if (L.isBid(c)) { selLv = L.lvl(c); selSt = L.stn(c); }
        note = t('suggest', { b: c === 'P' ? t('pass') : c === 'X' ? t('double') : c === 'XX' ? t('redouble') : callH(c) });
      } else if (G.phase === 'play') {
        sel = L.cpuCard(G, G.turn, 'normal');
        note = '';
      }
      render();
      if (G.phase === 'play') for (const el of document.querySelectorAll('.cards .pc.sel')) el.classList.add('hint');
    }
    else if (act === 'auction' && G.contract) U.info(t('auctionTitle'), auctionH(false));
    else if (act === 'rules') U.info(t('rules'), t('rulesBody'));
    else if (act === 'new') U.showModal(t('newQ'), `<p>${t('newBody')}</p>`, [[t('cancel'), null], [t('easy'), () => newGame('easy')], [t('normal'), () => newGame('normal'), true]]);
  }
});
U.setupMute($('#muteBtn'));
window.addEventListener('pagehide', () => { if (G) save(); });

// ---------- boot ----------
U.applyText();
const pickLayout = U.layout(fit);
const saved = store.json(SAVE);
const Q = new URLSearchParams(location.search);
if (Q.has('debug') && Q.get('deal')) {
  // ?debug&deal=N: a seeded deal (&no=K: deal K of the round); &auto=N lets the computer make your first
  // N calls and cards (for screenshots).
  G = L.newDeal({ dealNo: +Q.get('no') || 1 }, D.rng(+Q.get('deal'))); G.names = [0, 1, 2]; G.level = 'normal';
  let auto = +Q.get('auto') || 0;
  for (;;) {
    if (G.phase === 'bid') { if (G.turn === 0 && auto-- <= 0) break; L.bid(G, L.cpuBid(G, G.turn)); }
    else if (G.phase === 'play') { if (human(G.turn) && auto-- <= 0) break; L.play(G, L.cpuCard(G, G.turn, 'easy')); }
    else break;
  }
  window.BR = { get G() { return G; }, L, render };
  pickLayout(); loop();
} else if (saved && saved.hands && saved.names && saved.phase) {
  G = saved;
  pickLayout();
  if (G.phase === 'done') { render(); showResult(); } else loop();
} else {
  G = L.newDeal({}); G.names = U.pickNames(); G.level = store.get('bridge-level') === 'easy' ? 'easy' : 'normal';
  pickLayout(); loop();
}
