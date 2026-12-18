'use strict';
// Hong Kong mahjong: the page. Rules, the flow of a hand and the computer players live in logic.js
// (HongKong); the table, input and saving in ../common/table.js; tile faces, text and sound in
// ../common/ui.js. This file has the game's text and its faan table.
(function () {
  const L = window.HongKong, U = window.MahjongUI, { t } = U;

  const STRINGS = {
    en: {
      title: 'Hong Kong Mahjong', tagline: 'Hong Kong rules · you and 3 computer players',
      east: 'One round', eastDesc: 'East round only: four hands or more',
      full: 'Full game', fullDesc: 'Four rounds: East, South, West, North', scoreTable: 'Faan table',
      pool: ['Ming', 'Fong', 'Keung', 'Chun', 'Wah', 'Ling', 'Kit', 'Mei', 'Fai', 'Sze', 'Wai', 'Yan', 'Ho', 'Kei', 'Shan', 'Lun'],
      win: 'Win', selfWin: 'Win (self-drawn)', pung: 'Pung', kong: 'Kong', chow: 'Chow',
      call_pung: 'Pung!', call_kong: 'Kong!', call_chow: 'Chow!', call_win: 'Win!', call_self: 'Self-drawn!',
      drawBody: 'The tiles ran out with no winner. The dealer deals again.',
      faanN: '{n} faan', limitN: 'Limit hand: {n} faan', limit: 'Limit', faanCol: 'Faan',
      payTitle: 'Points paid', payDiscard: 'By the discarder', paySelf: 'Each, if self-drawn', limitHands: 'Limit hands (10 faan)',
      whyFaan: 'it scores only {n} faan, and a win needs 3', whyShape: 'it isn’t four sets and a pair',
      warnOpen: 'Claiming opens your hand: you lose the 1 faan for a concealed hand.',
      faanSoFar: 'Faan so far: {n} ({list}). A win needs 3.', faanSoFar0: 'No faan yet: a win needs 3.',
      faanAim: 'One suit so far: {name} would add {n}.', faanShort: '{n} faan',
      howBody: `<p><b>Goal:</b> be first to make a complete hand of 14 tiles: <b>four sets and a pair</b>. A set is a <b>pung</b> (three alike), a <b>kong</b> (four alike) or a <b>chow</b> (three in a row in one suit). A winning hand must be worth at least <b>3 faan</b> (see the faan table): the Win button only appears when it is.</p>
<p><b>Your turn:</b> your new tile appears on the right of your hand. Tap a tile to pick it up, then tap it again (or press Discard) to throw it out.</p>
<p><b>Claiming:</b> when someone throws out a tile you can use, the game <b>stops and waits</b> for you. <b>Pung</b> and <b>Kong</b> work on anyone’s tile; <b>Chow</b> only on the tile of the player on your left. <b>Win</b> beats them all. Press <b>Pass</b> to let it go.</p>
<p><b>Flowers</b> are put aside and replaced for you. Your own flower and season (East 1, South 2, West 3, North 4) are 1 faan each; no flowers at all is also 1 faan.</p>
<p><b>Points:</b> whoever discards your winning tile pays the full amount; if you draw it yourself, each of the others pays half. 3 faan is 8 points; 10 faan is 128.</p>
<p>The dealer (gold circle) deals again after winning or a drawn hand. Press 💡 for help: it lights up a good move and explains your hand: how far it is from ready, which tiles would win, and why a tile can’t. The game is saved as you play.</p>`,
      faan: {
        thirteenOrphans: 'Thirteen Orphans', nineGates: 'Nine Gates', allHonors: 'All Honours', allTerminals: 'All Terminals',
        greatWinds: 'Great Four Winds', fourConcealed: 'Four Concealed Pungs', fourKongs: 'Four Kongs',
        heavenly: 'Heavenly Hand (dealer wins on the deal)', earthly: 'Earthly Hand (win on the dealer’s first discard)',
        greatDragons: 'Great Three Dragons', pureFlush: 'Pure One Suit', smallWinds: 'Small Four Winds', smallDragons: 'Small Three Dragons',
        allPungs: 'All Pungs', halfFlush: 'Mixed One Suit', kongBloom: 'Win on a kong’s replacement tile',
        flowerSet: 'All four flowers', seasonSet: 'All four seasons', red: 'Red dragon pung', green: 'Green dragon pung', white: 'White dragon pung',
        dragon: 'Dragon pung (each)', seatWind: 'Your seat wind pung', roundWind: 'Round wind pung', concealed: 'Concealed hand (nothing claimed)',
        selfDrawn: 'Self-drawn', noFlowers: 'No flowers', ownFlower: 'Own flower or season', ownFlowerEach: 'Own flower or season (each)',
        allChows: 'All chows', mixedTerminals: 'Only 1s, 9s and honours', lastTile: 'Win on the last tile', robKong: 'Robbing a kong', chicken: 'Chicken hand',
      },
    },
    'zh-Hant': {
      title: '香港麻雀', tagline: '港式規則・你對三位電腦玩家',
      east: '一圈', eastDesc: '只打東風圈，最少四局',
      full: '四圈', fullDesc: '東南西北，打足四圈', scoreTable: '番數表',
      pool: ['阿明', '阿芳', '阿強', '阿珍', '阿華', '阿玲', '阿傑', '阿美', '阿輝', '阿詩', '阿偉', '阿欣', '阿豪', '阿琪', '阿珊', '阿倫'],
      win: '食糊', selfWin: '自摸', pung: '碰', kong: '槓', chow: '上',
      call_pung: '碰！', call_kong: '槓！', call_chow: '上！', call_win: '食糊！', call_self: '自摸！',
      youWin: '你食糊！', winsTitle: '{name} 食糊', fromLine: '{name} 出銃',
      drawBody: '牌摸完了，沒有人食糊。莊家連莊。',
      faanN: '{n} 番', limitN: '爆棚：{n} 番', limit: '爆棚', faanCol: '番',
      payTitle: '每番分數', payDiscard: '出銃者付', paySelf: '自摸每家付', limitHands: '爆棚（10 番）',
      whyFaan: '只有 {n} 番，要 3 番才可以食糊', whyShape: '不是四組加一對眼',
      warnOpen: '上、碰或槓之後就不是門前清，會少 1 番。',
      faanSoFar: '現有 {n} 番（{list}）。食糊要 3 番。', faanSoFar0: '現在未有番：食糊要 3 番。',
      faanAim: '現在只有一門：做{name}可以加 {n} 番。', faanShort: '{n} 番',
      tipWin: '現在可以食糊：{v}。', tipComplete: '你的牌已經齊了，但不能食糊：{why}。', tipReadyNone: '叫糊了，但這些都不能食糊：{why}。',
      tipReady: '叫糊！等：', tipDiscard: '打出 {tile} 就叫糊：', tipNeed1: '差一張就叫糊。', tipNeedN: '差 {n} 張才叫糊。',
      tipClaimWin: '這張可以食糊：{v}。', tipBlocked: '這張令你的牌齊了，但不能食糊：{why}。', legendOk: '可食糊', legendBad: '不能食糊',
      howBody: `<p><b>目標：</b>最先砌成一副 14 張的牌：<b>四組加一對眼</b>。一組可以是<b>碰</b>（三張相同）、<b>槓</b>（四張相同）或<b>順子</b>（同一門三張相連）。食糊最少要有 <b>3 番</b>（見番數表）：夠番時才會出現「食糊」按鈕。</p>
<p><b>輪到你：</b>新摸的牌放在最右邊。點一下選牌，再點一下（或按「打出」）把它打出。</p>
<p><b>上碰槓：</b>有人打出你用得着的牌時，遊戲會<b>停下來等你</b>。<b>碰</b>和<b>槓</b>任何人的牌都可以；<b>上</b>只限上家（你左邊的玩家）的牌。<b>食糊</b>最優先。不要的話按<b>過</b>。</p>
<p><b>花牌</b>會自動放在一旁並補牌。正花（東 1、南 2、西 3、北 4）每隻 1 番；完全無花也有 1 番。</p>
<p><b>計分：</b>出銃者全付；自摸則其餘三家各付一半。3 番 8 分，10 番 128 分。</p>
<p>莊家（金色圓圈）食糊或流局都會連莊。按 💡 開啟提示：會亮起好的出法，並說明你的牌差多少張聽牌、哪些牌可以胡、為甚麼某張牌不能胡。遊戲會自動儲存。</p>`,
      faan: {
        thirteenOrphans: '十三么', nineGates: '九子連環', allHonors: '字一色', allTerminals: '清么九',
        greatWinds: '大四喜', fourConcealed: '坎坎糊', fourKongs: '十八羅漢', heavenly: '天糊', earthly: '地糊',
        greatDragons: '大三元', pureFlush: '清一色', smallWinds: '小四喜', smallDragons: '小三元',
        allPungs: '對對糊', halfFlush: '混一色', kongBloom: '槓上開花',
        flowerSet: '一台花（梅蘭菊竹）', seasonSet: '一台花（春夏秋冬）', red: '紅中', green: '發財', white: '白板',
        dragon: '三元牌（每組）', seatWind: '門風', roundWind: '圈風', concealed: '門前清',
        selfDrawn: '自摸', noFlowers: '無花', ownFlower: '正花', ownFlowerEach: '正花（每隻）',
        allChows: '平糊', mixedTerminals: '混么九', lastTile: '海底撈月', robKong: '搶槓', chicken: '雞糊',
      },
    },
  };
  const faanName = k => t('faan')[k] || k;

  function scoreTable() {
    const row = (k, f) => `<tr><td>${faanName(k)}</td><td>${f}</td></tr>`;
    let h = `<table class="faan"><tr><th colspan="2">${t('limitHands')}</th></tr>` +
      ['thirteenOrphans', 'nineGates', 'allHonors', 'allTerminals', 'greatWinds', 'fourConcealed', 'fourKongs', 'heavenly', 'earthly'].map(k => row(k, 10)).join('') +
      `<tr><th colspan="2">${t('faanCol')}</th></tr>` +
      [['greatDragons', 8], ['pureFlush', 7], ['smallWinds', 6], ['smallDragons', 5], ['allPungs', 3], ['halfFlush', 3], ['kongBloom', 2],
        ['flowerSet', 2], ['seasonSet', 2], ['dragon', 1], ['seatWind', 1], ['roundWind', 1], ['concealed', 1], ['selfDrawn', 1],
        ['noFlowers', 1], ['ownFlowerEach', 1], ['allChows', 1], ['mixedTerminals', 1], ['lastTile', 1], ['robKong', 1]].map(([k, f]) => row(k, f)).join('') +
      '</table>';
    h += `<table class="faan"><tr><th colspan="3">${t('payTitle')}</th></tr><tr><td>${t('faanCol')}</td><td>${t('payDiscard')}</td><td>${t('paySelf')}</td></tr>` +
      [3, 4, 5, 6, 7, 8, 9, 10].map(f => `<tr><td>${f}</td><td>${L.payment(f, false)}</td><td>${L.payment(f, true)}</td></tr>`).join('') + '</table>';
    return h;
  }
  function scoreDetail(G, r) {
    const rows = r.score.items.map(([k, f]) => {
      const name = k === 'ownFlower' && f > 1 ? `${faanName('ownFlower')} ×${f}` : faanName(k);
      return `<tr><td>${name}</td><td>${f === null ? t('limit') : f}</td></tr>`;
    }).join('');
    return `<table class="faan">${rows}<tr class="total"><td>${r.score.limit ? t('limitN', { n: r.score.faan }) : t('faanN', { n: r.score.faan })}</td><td></td></tr></table>`;
  }
  // Before the games moved into folders this one used "mahjong-save" and so on: carry them over once.
  function migrate() {
    for (const k of ['save', 'stats', 'level', 'hints']) {
      const v = U.store.get(k);
      if (v != null && U.store.get('hongkong-' + k) == null) U.store.set('hongkong-' + k, v);
      U.store.del(k);
    }
  }

  // Help (💡): whether a hand could win (3 faan), and what claiming costs.
  const help = {
    sets: 4, special: melds => ({ orphans: !melds.length }), label: sc => t('faanN', { n: sc.faan }),
    judge(G, s, tiles, win, selfDraw) {
      const sc = L.scoreHand({ tiles, melds: G.melds[s], flowers: G.flowers[s] }, { seatWind: L.seatWind(G, s), roundWind: G.round, win, selfDraw });
      if (!sc) return { ok: false, why: t('whyShape') };
      const short = t('faanShort', { n: sc.faan });
      return sc.faan >= L.MIN_FAAN ? { ok: true, label: t('faanN', { n: sc.faan }), short } : { ok: false, short, why: t('whyFaan', { n: sc.faan }) };
    },
    // The faan the hand has as it stands: flowers (or none), a concealed hand, dragon and wind pungs (claimed,
    // or three alike in hand), and whether it's on course for one suit.
    handNote(G) {
      const s = 0, melds = G.melds[s], flowers = G.flowers[s], hand = G.hands[s], sw = L.seatWind(G, s), rw = G.round;
      const items = [], add = (k, n) => items.push([k, n]);
      if (!flowers.length) add('noFlowers', 1);
      else {
        const own = flowers.filter(f => L.flowerNum(f) === sw + 1).length;
        if (own) add('ownFlower', own);
        if ([34, 35, 36, 37].every(f => flowers.includes(f))) add('flowerSet', 2);
        if ([38, 39, 40, 41].every(f => flowers.includes(f))) add('seasonSet', 2);
      }
      if (!melds.some(L.isExposed)) add('concealed', 1);
      const c = L.countsOf(hand), pungs = melds.filter(m => m.type !== 'chow').map(m => m.tile);
      for (let k = 27; k < 34; k++) if (c[k] >= 3) pungs.push(k);
      for (const k of pungs) {
        if (L.isDragon(k)) add(['red', 'green', 'white'][k - 31], 1);
        if (k === 27 + sw) add('seatWind', 1);
        if (k === 27 + rw) add('roundWind', 1);
      }
      const n = items.reduce((a, x) => a + x[1], 0);
      const name = ([k, f]) => (k === 'ownFlower' && f > 1 ? `${faanName(k)} ×${f}` : faanName(k)) + ` ${f}`;
      const out = [n ? t('faanSoFar', { n, list: items.map(name).join(', ') }) : t('faanSoFar0')];
      const all = hand.concat(...melds.map(L.meldTiles)), suits = new Set(all.filter(L.isSuit).map(L.suitOf));
      if (suits.size === 1 && all.length >= 8) {
        const pure = !all.some(L.isHonor);
        out.push(t('faanAim', { name: faanName(pure ? 'pureFlush' : 'halfFlush'), n: pure ? 7 : 3 }));
      }
      return out.join(' ');
    },
    claimWarn: (G, o) => (!G.melds[0].some(L.isExposed) && (o.pung || o.kong || o.chows.length) ? t('warnOpen') : ''),
  };

  // Spoken calls, in Cantonese whatever the page's language. 鋼 and 食壺 are spelled for their sound:
  // speech voices misread 槓 and 食糊.
  const calls = { clips: 'hongkong', langs: ['zh-hk', 'yue'], words: { pung: '碰！', kong: '鋼！', chow: '上！', win: '食壺！', self: '自摸！' } };
  MahjongTable.start({ L, calls, key: 'hongkong', strings: STRINGS, handMax: 14, scoreTable, scoreDetail, migrate, help });
})();
