'use strict';
// Japanese (riichi) mahjong: the page. Rules and the computer players live in logic.js (Riichi); the
// table, input and saving in ../common/table.js. This file has the game's text, its yaku list and the
// score boxes.
(function () {
  const L = window.Riichi, U = window.MahjongUI, { t, tileH } = U;

  const STRINGS = {
    en: {
      title: 'Riichi Mahjong', tagline: 'Japanese rules · you and 3 computer players',
      east: 'East round', eastDesc: 'Four hands or more · the quick game',
      full: 'Half game', fullDesc: 'East and South rounds · the usual game', scoreTable: 'Yaku list',
      pool: ['Sato', 'Suzuki', 'Takahashi', 'Tanaka', 'Ito', 'Watanabe', 'Yamamoto', 'Nakamura', 'Kobayashi', 'Kato', 'Yoshida', 'Yamada', 'Sasaki', 'Yamaguchi', 'Matsumoto', 'Inoue'],
      win: 'Ron', selfWin: 'Tsumo', pung: 'Pon', kong: 'Kan', chow: 'Chi', riichi: 'Riichi', riichiPick: 'Now tap the tile to discard',
      call_pung: 'Pon!', call_kong: 'Kan!', call_chow: 'Chi!', call_win: 'Ron!', call_self: 'Tsumo!', call_riichi: 'Riichi!',
      left: '{n} left', dora: 'Dora', honba: '{n} repeat', sticksN: '{n} riichi', inRiichi: 'riichi',
      drawBody: 'The wall ran out. Ready hands share 3,000 points from the others.', readyHand: 'Ready', notReady: 'Not ready',
      hanFu: '{han} han {fu} fu', hanOnly: '{han} han', points: '{p} points',
      limits: { mangan: 'Mangan', haneman: 'Haneman', baiman: 'Baiman', sanbaiman: 'Sanbaiman', yakuman: 'Yakuman', kazoe: 'Counted yakuman' },
      whyFuriten: 'furiten (one of your waits is in your own discards, or you let one go): self-draw only',
      whyNoYaku: 'no yaku', whyNoYakuRiichi: 'no yaku yet: declare riichi, or draw it yourself',
      noteRiichi: 'Concealed and ready: Riichi gives you a yaku (it costs 1,000).',
      warnNoYaku: 'If you {what}, your hand will have no possible yaku, so it can’t win.',
      warnOpenRiichi: 'Claiming opens your hand: you can’t declare riichi after it.',
      indicators: 'Dora indicators', uraIndicators: 'Ura dora indicators', extra: 'Repeat counters and riichi sticks: +{n}',
      oneHan: '1 han', twoHan: '2 han', threeHan: '3 han', sixHan: '6 han', yakumanH: 'Yakuman', openLess: '(one less if open)', closedOnly: '(concealed only)',
      listNote: 'A win needs at least one yaku. Dora add han but aren’t a yaku. Mangan is 8,000 (12,000 for the dealer), haneman 12,000, baiman 16,000, sanbaiman 24,000, yakuman 32,000.',
      howBody: `<p><b>Goal:</b> make a hand of 14 tiles: <b>four sets and a pair</b> (or seven pairs). A set is a <b>pon</b> (three alike), a <b>kan</b> (four alike) or a <b>chi</b> (three in a row in one suit). The hand also needs at least one <b>yaku</b> (see the yaku list): the Ron and Tsumo buttons only appear when it has one.</p>
<p><b>Riichi:</b> with nothing claimed and one tile from winning, press <b>Riichi</b> and choose your discard. It costs 1,000 points and is a yaku. After it your hand is fixed: each new tile is thrown out for you unless it wins.</p>
<p><b>Claiming:</b> the game <b>waits for you</b> when you can claim a discard. <b>Pon</b> and <b>Kan</b> work on anyone’s tile; <b>Chi</b> only on the player on your left. Claiming makes your hand open: riichi and some yaku are then gone.</p>
<p><b>Furiten:</b> you can’t win on a discard if one of the tiles you are waiting for is in your own discards. You can still win on a tile you draw.</p>
<p><b>Dora:</b> the tile after each indicator in the middle is a bonus: one han for each you hold. Riichi wins also count the hidden <b>ura dora</b>.</p>
<p><b>Points:</b> everyone starts with 25,000. The discarder pays a win; on a self-draw everyone pays. When the wall runs out, ready hands collect 3,000 from the rest. The game ends early if anyone drops below zero.</p>
<p>The dealer (gold circle) deals again after winning, or when ready at a draw. Press 💡 for help: it lights up a good move and explains your hand: how far it is from ready, which tiles would win, and why a tile can’t. The game is saved as you play.</p>`,
      yaku: {
        riichi: 'Riichi', doubleRiichi: 'Double riichi (on your first turn)', ippatsu: 'Ippatsu (win within a turn of riichi)', tsumo: 'Concealed self-draw',
        pinfu: 'Pinfu (all chi, two-sided wait, no points in the pair)', tanyao: 'All simples (no 1s, 9s or honours)', iipeikou: 'Two identical chi',
        chun: 'Red dragon pon', hatsu: 'Green dragon pon', haku: 'White dragon pon', yakuhai: 'Dragon pon', seatWind: 'Seat wind pon', roundWind: 'Round wind pon',
        haitei: 'Self-drawn on the last tile', houtei: 'Won on the last discard', rinshan: 'Win on a kan’s replacement tile', chankan: 'Robbing a kan',
        sanshoku: 'Same chi in all three suits', ittsu: 'Straight 1–9 in one suit', chanta: '1, 9 or honour in every set and the pair',
        chiitoitsu: 'Seven pairs', toitoi: 'All pon', sanankou: 'Three concealed pon', sanshokuDoukou: 'Same pon in all three suits', sankantsu: 'Three kan',
        shousangen: 'Small three dragons', honroutou: 'Only 1s, 9s and honours', honitsu: 'One suit with honours', junchan: '1 or 9 in every set and the pair',
        ryanpeikou: 'Two pairs of identical chi', chinitsu: 'One suit only',
        kokushi: 'Thirteen orphans', suuankou: 'Four concealed pon', daisangen: 'Big three dragons', shousuushii: 'Small four winds', daisuushii: 'Big four winds',
        tsuuiisou: 'All honours', chinroutou: 'All 1s and 9s', ryuuiisou: 'All green', chuuren: 'Nine gates', suukantsu: 'Four kan',
        tenhou: 'Dealer wins on the deal', chiihou: 'Self-drawn on your first draw', dora: 'Dora', ura: 'Ura dora',
      },
    },
    'zh-Hant': {
      title: '日本麻將', tagline: '立直麻將・你對三位電腦玩家',
      east: '東風戰', eastDesc: '最少四局・快速一局',
      full: '半莊戰', fullDesc: '東風圈和南風圈・一般玩法', scoreTable: '役種表',
      pool: ['佐藤', '鈴木', '高橋', '田中', '伊藤', '渡邊', '山本', '中村', '小林', '加藤', '吉田', '山田', '佐佐木', '山口', '松本', '井上'],
      win: '榮和', selfWin: '自摸', pung: '碰', kong: '槓', chow: '吃', riichi: '立直', riichiPick: '請點選要打出的牌',
      call_pung: '碰！', call_kong: '槓！', call_chow: '吃！', call_win: '榮和！', call_self: '自摸！', call_riichi: '立直！',
      youWin: '你和了！', winsTitle: '{name} 和了', fromLine: '{name} 放銃',
      left: '餘 {n} 張', dora: '寶牌', honba: '{n} 本場', sticksN: '供託 {n}', inRiichi: '立直',
      drawBody: '牌摸完了。聽牌的玩家從未聽牌的玩家得到共 3,000 點。', readyHand: '聽牌', notReady: '未聽牌',
      hanFu: '{han} 番 {fu} 符', hanOnly: '{han} 番', points: '{p} 點',
      limits: { mangan: '滿貫', haneman: '跳滿', baiman: '倍滿', sanbaiman: '三倍滿', yakuman: '役滿', kazoe: '累計役滿' },
      whyFuriten: '振聽（你聽的牌在自己的捨牌中，或者剛放過可和的牌）：只可自摸',
      whyNoYaku: '沒有役', whyNoYakuRiichi: '未有役：要先立直，或者自摸',
      noteRiichi: '門前清聽牌：立直就有役（要付 1,000 點）。',
      warnNoYaku: '如果{what}，你的牌就不可能有役，不能和牌。',
      warnOpenRiichi: '吃碰之後就不是門前清，不能再立直。',
      tipWin: '現在可以和：{v}。', tipComplete: '你的牌已經齊了，但不能和：{why}。', tipReadyNone: '聽牌了，但這些都不能和：{why}。',
      tipClaimWin: '這張可以和：{v}。', tipBlocked: '這張令你的牌齊了，但不能和：{why}。', legendOk: '可和', legendBad: '不能和',
      indicators: '寶牌指示牌', uraIndicators: '裏寶牌指示牌', extra: '本場及供託：+{n}',
      oneHan: '1 番', twoHan: '2 番', threeHan: '3 番', sixHan: '6 番', yakumanH: '役滿', openLess: '（副露減 1 番）', closedOnly: '（只限門前清）',
      listNote: '和牌最少要有一個役。寶牌可以加番，但不算役。滿貫 8,000 點（莊家 12,000），跳滿 12,000，倍滿 16,000，三倍滿 24,000，役滿 32,000。',
      howBody: `<p><b>目標：</b>砌成 14 張的和牌：<b>四組加一對雀頭</b>（或七對子）。一組可以是<b>碰</b>（三張相同）、<b>槓</b>（四張相同）或<b>吃</b>（同一門三張相連）。和牌最少要有一個<b>役</b>（見役種表）：有役時才會出現「榮和」和「自摸」按鈕。</p>
<p><b>立直：</b>沒有吃碰、只差一張就和牌時，按<b>立直</b>再選要打出的牌。立直要付 1,000 點，本身就是一個役。立直後不能換牌：摸到的牌如果不能和，會自動打出。</p>
<p><b>吃碰槓：</b>可以吃碰別人打出的牌時，遊戲會<b>停下來等你</b>。<b>碰</b>和<b>槓</b>任何人的牌都可以；<b>吃</b>只限上家（你左邊的玩家）。吃碰後就不是門前清：不能立直，部分役也會沒有。</p>
<p><b>振聽：</b>如果你聽的牌之中有一張在你自己打出的牌裏，就不能榮和別人的牌，但仍然可以自摸。</p>
<p><b>寶牌：</b>中間指示牌的下一張是寶牌，手上每張加 1 番。立直和牌時還會翻開<b>裏寶牌</b>。</p>
<p><b>計分：</b>每人起始 25,000 點。榮和由放銃者付；自摸三家都付。流局時聽牌的玩家從未聽牌的玩家得到共 3,000 點。有人點數低於零時遊戲提早結束。</p>
<p>莊家（金色圓圈）和牌或流局時聽牌都會連莊。按 💡 開啟提示：會亮起好的出法，並說明你的牌差多少張聽牌、哪些牌可以胡、為甚麼某張牌不能胡。遊戲會自動儲存。</p>`,
      yaku: {
        riichi: '立直', doubleRiichi: '雙立直', ippatsu: '一發', tsumo: '門前清自摸和',
        pinfu: '平和', tanyao: '斷么九', iipeikou: '一盃口',
        chun: '役牌：中', hatsu: '役牌：發', haku: '役牌：白', yakuhai: '役牌（三元牌）', seatWind: '役牌：自風', roundWind: '役牌：場風',
        haitei: '海底摸月', houtei: '河底撈魚', rinshan: '嶺上開花', chankan: '搶槓',
        sanshoku: '三色同順', ittsu: '一氣通貫', chanta: '混全帶么九',
        chiitoitsu: '七對子', toitoi: '對對和', sanankou: '三暗刻', sanshokuDoukou: '三色同刻', sankantsu: '三槓子',
        shousangen: '小三元', honroutou: '混老頭', honitsu: '混一色', junchan: '純全帶么九',
        ryanpeikou: '二盃口', chinitsu: '清一色',
        kokushi: '國士無雙', suuankou: '四暗刻', daisangen: '大三元', shousuushii: '小四喜', daisuushii: '大四喜',
        tsuuiisou: '字一色', chinroutou: '清老頭', ryuuiisou: '綠一色', chuuren: '九蓮寶燈', suukantsu: '四槓子',
        tenhou: '天和', chiihou: '地和', dora: '寶牌', ura: '裏寶牌',
      },
    },
  };
  const yakuName = k => t('yaku')[k] || k;
  const num = n => n.toLocaleString('en-US');
  const fmtDelta = n => (n > 0 ? '+' : n < 0 ? '−' : '') + num(Math.abs(n));

  function scoreTable() {
    const row = (k, note = '') => `<tr><td>${yakuName(k)}${note ? ` <small>${t(note)}</small>` : ''}</td></tr>`;
    const sec = (head, rows) => `<tr><th>${t(head)}</th></tr>` + rows.map(r => (Array.isArray(r) ? row(...r) : row(r))).join('');
    return `<p>${t('listNote')}</p><table class="faan">` +
      sec('oneHan', [['riichi', 'closedOnly'], ['ippatsu'], ['tsumo', 'closedOnly'], ['pinfu', 'closedOnly'], 'tanyao', ['iipeikou', 'closedOnly'],
        'yakuhai', 'seatWind', 'roundWind', 'haitei', 'houtei', 'rinshan', 'chankan']) +
      sec('twoHan', ['doubleRiichi', ['sanshoku', 'openLess'], ['ittsu', 'openLess'], ['chanta', 'openLess'], 'chiitoitsu', 'toitoi', 'sanankou',
        'sanshokuDoukou', 'sankantsu', 'shousangen', 'honroutou']) +
      sec('threeHan', [['honitsu', 'openLess'], ['junchan', 'openLess'], ['ryanpeikou', 'closedOnly']]) +
      sec('sixHan', [['chinitsu', 'openLess']]) +
      sec('yakumanH', ['kokushi', 'suuankou', 'daisangen', 'shousuushii', 'daisuushii', 'tsuuiisou', 'chinroutou', 'ryuuiisou', 'chuuren', 'suukantsu', 'tenhou', 'chiihou']) +
      '</table>';
  }
  const tilesH = ks => ks.map(k => tileH(k)).join('');
  function scoreDetail(G, r) {
    const sc = r.score;
    const rows = sc.items.map(([k, f]) => `<tr><td>${yakuName(k)}</td><td>${sc.yakuman ? t('limits').yakuman : f}</td></tr>`).join('');
    const label = sc.yakuman ? t('limits').yakuman : (sc.han >= 5 || sc.limit ? t('hanOnly', { han: sc.han }) : t('hanFu', { han: sc.han, fu: sc.fu }));
    const total = r.pay[r.winner];
    const head = `${label}${sc.limit && !sc.yakuman ? ' · ' + t('limits')[sc.limit] : ''} · ${t('points', { p: num(total) })}`;
    let h = `<table class="faan">${rows}<tr class="total"><td>${head}</td><td></td></tr></table>`;
    const n = L.indicators(G);
    h += `<p class="small">${t('indicators')} <span class="dora">${tilesH(n)}</span>`;
    if (G.riichi[r.winner] >= 0) h += ` · ${t('uraIndicators')} <span class="dora">${tilesH(G.dead.slice(9, 9 + G.doraCount))}</span>`;
    h += '</p>';
    const extra = 300 * r.honba + 1000 * r.sticks;
    if (extra) h += `<p class="small">${t('extra', { n: num(extra) })}</p>`;
    return h;
  }
  function drawBody(G, r, { nameOf }) {
    return `<p>${t('drawBody')}</p><ul class="pays">` +
      [0, 1, 2, 3].map(s => `<li>${nameOf(s)}: ${t(r.ready[s] ? 'readyHand' : 'notReady')}</li>`).join('') + '</ul>';
  }
  const info = G => `<span>${t('dora')} <span class="dora">${tilesH(L.indicators(G))}</span></span>` +
    (G.repeat ? `<span>${t('honba', { n: G.repeat })}</span>` : '') + (G.sticks ? `<span>${t('sticksN', { n: G.sticks })}</span>` : '');
  const badgeExtra = (G, s) => (G.riichi && G.riichi[s] >= 0 ? `<span class="rtag">${t('inRiichi')}</span>` : '');
  const pondClass = (G, s, i) => (G.riichi && G.riichi[s] === i ? 'rd' : '');

  // Help (💡): a win needs a yaku and, on someone's discard, no furiten; claiming can leave a hand with no
  // yaku it could still make.
  const label = sc => (sc.yakuman ? t('limits').yakuman : sc.limit ? `${t('hanOnly', { han: sc.han })} · ${t('limits')[sc.limit]}` : t('hanFu', { han: sc.han, fu: sc.fu }));
  const help = {
    sets: 4, special: melds => ({ sevenPairs: !melds.length, orphans: !melds.length }), label,
    judge(G, s, tiles, win, selfDraw, gone = []) {
      const melds = G.melds[s], riichi = G.riichi[s] >= 0, menzen = !melds.some(L.isExposed);
      if (!selfDraw) {
        const rest = tiles.slice(); L.removeN(rest, win, 1);
        const skipped = G.skipped[s] && (riichi || G.phase !== 'act');
        if (skipped || L.waitsFor(rest, melds).some(k => gone.includes(k))) return { ok: false, why: t('whyFuriten') };
      }
      const sc = L.scoreHand({ tiles, melds }, { seatWind: L.seatWind(G, s), roundWind: G.round, riichi, double: G.double[s],
        dora: L.doraList(G), ura: [], win, selfDraw });
      if (sc) return { ok: true, label: label(sc), short: sc.yakuman ? t('limits').yakuman : t('hanOnly', { han: sc.han }) };
      return { ok: false, why: t(menzen && !riichi ? 'whyNoYakuRiichi' : 'whyNoYaku') };
    },
    actNote: (G, o) => (o.riichi && o.riichi.length ? t('noteRiichi') : ''),
    claimWarn(G, o, tile) {
      const P = L.playerView(G, 0), c = L.countsOf(G.hands[0]), calls = [];
      if (o.pung) calls.push(['pung', { type: 'pung', tile }, [tile, tile]]);
      if (o.kong) calls.push(['kong', { type: 'kong', tile }, [tile, tile, tile]]);
      for (const st of o.chows) calls.push(['chow', { type: 'chow', tile: st }, [st, st + 1, st + 2].filter(k => k !== tile)]);
      if (!calls.length) return '';
      const dead = calls.filter(([, meld, used]) => {
        for (const k of used) c[k]--;
        const v = L.bestAfterDiscard(c, { ...P, melds: P.melds.concat(meld), menzen: false });
        for (const k of used) c[k]++;
        return v === Infinity;
      });
      if (dead.length) return t('warnNoYaku', { what: [...new Set(dead.map(d => t(d[0])))].join(' / ') });
      return P.menzen ? t('warnOpenRiichi') : '';
    },
  };

  // Spoken calls, in Japanese whatever the page's language.
  const calls = { clips: 'riichi', langs: ['ja'], words: { pung: 'ポン！', kong: 'カン！', chow: 'チー！', win: 'ロン！', self: 'ツモ！', riichi: 'リーチ！' } };
  MahjongTable.start({ L, calls, key: 'riichi', help, strings: STRINGS, handMax: 14, scoreTable, scoreDetail, drawBody, info, badgeExtra, pondClass,
    fmt: num, fmtDelta });
})();
