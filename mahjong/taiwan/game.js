'use strict';
// Taiwanese 16-tile mahjong: the page. Rules and the computer players live in logic.js (Taiwan); the table,
// input and saving in ../common/table.js. This file has the game's text and its tai table.
(function () {
  const L = window.Taiwan, U = window.MahjongUI, { t } = U;

  const STRINGS = {
    en: {
      title: 'Taiwanese Mahjong', tagline: '16 tiles, Taiwan rules · you and 3 computer players',
      east: 'One round', eastDesc: 'East round only: four hands or more',
      full: 'Full game', fullDesc: 'Four rounds: East, South, West, North', scoreTable: 'Tai table',
      pool: ['Ming', 'Mei', 'Hui', 'Jie', 'Ting', 'Wei', 'Hao', 'Yu', 'Zhen', 'Kai', 'Ling', 'Hsin', 'Chun', 'Yi', 'Fang', 'Hua'],
      win: 'Win', selfWin: 'Win (self-drawn)', pung: 'Pung', kong: 'Kong', chow: 'Chow',
      call_pung: 'Pung!', call_kong: 'Kong!', call_chow: 'Chow!', call_win: 'Win!', call_self: 'Self-drawn!',
      left: '{n} tiles to draw', streak: 'Dealer again ×{n}',
      drawBody: 'Only the last 16 tiles are left and nobody has won. The dealer deals again.',
      taiN: '{n} tai', taiCol: 'Tai', dealerLine: 'Dealer: 1 tai, +2 for each hand dealt again ({n} tai)',
      payLine: '{name} pays {tai} tai: {amount}', payTitle: 'Points', payBody: 'Each payer pays 300 plus 100 for each tai. The discarder pays alone; on a self-draw all three pay.',
      bigHands: 'Big hands', whyShape: 'it isn’t five sets and a pair',
      warnOpen: 'Claiming gives up 門清 (a concealed hand): 1 tai, or 3 with a self-draw.',
      howBody: `<p><b>Goal:</b> everyone holds <b>16 tiles</b>. Be first to make <b>17</b>: <b>five sets and a pair</b>. A set is a <b>pung</b> (three alike), a <b>kong</b> (four alike) or a <b>chow</b> (three in a row in one suit). Any complete hand wins: more tai just pays more.</p>
<p><b>Your turn:</b> your new tile appears on the right of your hand. Tap a tile to pick it up, then tap it again (or press Discard) to throw it out.</p>
<p><b>Claiming:</b> when someone throws out a tile you can use, the game <b>stops and waits</b> for you. <b>Pung</b> and <b>Kong</b> work on anyone’s tile; <b>Chow</b> only on the tile of the player on your left. <b>Win</b> beats them all.</p>
<p><b>Flowers</b> are put aside and replaced for you. Your own flower and season (East 1, South 2, West 3, North 4) are 1 tai each.</p>
<p><b>The wall:</b> the last 16 tiles are never drawn. When only they are left, the hand is a draw.</p>
<p><b>Points:</b> 300 plus 100 a tai. Whoever discards your winning tile pays; if you draw it yourself, all three pay. When the dealer wins or pays, add the dealer’s tai: 1, plus 2 for each time they have dealt again.</p>
<p>The dealer (gold circle) deals again after winning or a drawn hand. Press 💡 for help: it lights up a good move and explains your hand: how far it is from ready, which tiles would win, and why a tile can’t. The game is saved as you play.</p>`,
      tai: {
        heavenly: 'Heavenly hand (dealer wins on the deal)', earthly: 'Earthly hand (self-drawn on your first draw)', human: 'Win on the dealer’s first discard',
        closedSelf: 'Concealed and self-drawn', closed: 'Concealed hand (nothing claimed)', selfDrawn: 'Self-drawn',
        allHonors: 'All honours', pureFlush: 'Pure one suit', halfFlush: 'Mixed one suit', allPungs: 'All pungs',
        fiveConcealed: 'Five concealed pungs', fourConcealed: 'Four concealed pungs', threeConcealed: 'Three concealed pungs',
        greatDragons: 'Great three dragons', smallDragons: 'Small three dragons', red: 'Red dragon pung', green: 'Green dragon pung', white: 'White dragon pung',
        dragon: 'Dragon pung (each)', greatWinds: 'Great four winds', smallWinds: 'Small four winds', seatWind: 'Your seat wind pung', roundWind: 'Round wind pung',
        allChows: 'All chows (no honours or flowers, two-sided wait, won on a discard)', allClaimed: 'Every set claimed, won on the pair',
        single: 'Only one tile could win', ownFlower: 'Own flower or season', ownFlowerEach: 'Own flower or season (each)',
        flowerSet: 'All four flowers', seasonSet: 'All four seasons', lastTile: 'Self-drawn on the last tile', lastDiscard: 'Won on the last discard',
        kongBloom: 'Win on a kong’s replacement tile', robKong: 'Robbing a kong', chicken: 'No tai',
      },
    },
    'zh-Hant': {
      title: '台灣麻將', tagline: '十六張・台灣規則・你對三位電腦玩家',
      east: '一圈', eastDesc: '只打東風圈，最少四局',
      full: '一將', fullDesc: '東南西北，打足四圈', scoreTable: '台數表',
      pool: ['阿明', '小美', '阿輝', '阿傑', '小婷', '阿偉', '阿豪', '小玉', '阿珍', '阿凱', '小玲', '阿欣', '阿春', '小怡', '阿芳', '阿華'],
      win: '胡', selfWin: '自摸', pung: '碰', kong: '槓', chow: '吃',
      call_pung: '碰！', call_kong: '槓！', call_chow: '吃！', call_win: '胡了！', call_self: '自摸！',
      youWin: '你胡了！', winsTitle: '{name} 胡了', fromLine: '{name} 放槍',
      left: '可摸 {n} 張', streak: '連莊 {n}',
      drawBody: '只剩最後 16 張，沒有人胡牌。莊家連莊。',
      taiN: '{n} 台', taiCol: '台', dealerLine: '莊家 1 台，連莊每次加 2 台（共 {n} 台）',
      payLine: '{name} 付 {tai} 台：{amount}', payTitle: '計分', payBody: '每家付 300 底，每台 100。放槍者獨付；自摸三家都付。',
      bigHands: '大牌', whyShape: '不是五組加一對眼',
      warnOpen: '吃、碰或槓之後就不是門清：少 1 台（門清自摸則少 3 台）。',
      howBody: `<p><b>目標：</b>每人手上 <b>16 張</b>。最先湊成 <b>17 張</b>：<b>五組加一對眼</b>。一組可以是<b>碰</b>（三張相同）、<b>槓</b>（四張相同）或<b>順子</b>（同一門三張相連）。任何完整的牌都可以胡，台數越多付得越多。</p>
<p><b>輪到你：</b>新摸的牌放在最右邊。點一下選牌，再點一下（或按「打出」）把它打出。</p>
<p><b>吃碰槓：</b>有人打出你用得著的牌時，遊戲會<b>停下來等你</b>。<b>碰</b>和<b>槓</b>任何人的牌都可以；<b>吃</b>只限上家（你左邊的玩家）的牌。<b>胡</b>最優先。</p>
<p><b>花牌</b>會自動放在一旁並補牌。正花（東 1、南 2、西 3、北 4）每張 1 台。</p>
<p><b>牌牆：</b>最後 16 張不摸。只剩它們時就流局。</p>
<p><b>計分：</b>底 300，每台 100。放槍者付；自摸三家都付。莊家胡牌或付錢時，加莊家台：1 台，連莊每次加 2 台（連一拉一）。</p>
<p>莊家（金色圓圈）胡牌或流局都會連莊。按 💡 開啟提示：會亮起好的出法，並說明你的牌差多少張聽牌、哪些牌可以胡、為甚麼某張牌不能胡。遊戲會自動儲存。</p>`,
      tai: {
        heavenly: '天胡', earthly: '地胡', human: '人胡',
        closedSelf: '門清自摸', closed: '門清', selfDrawn: '自摸',
        allHonors: '字一色', pureFlush: '清一色', halfFlush: '混一色', allPungs: '碰碰胡',
        fiveConcealed: '五暗刻', fourConcealed: '四暗刻', threeConcealed: '三暗刻',
        greatDragons: '大三元', smallDragons: '小三元', red: '紅中', green: '青發', white: '白板',
        dragon: '三元牌（每組）', greatWinds: '大四喜', smallWinds: '小四喜', seatWind: '門風', roundWind: '圈風',
        allChows: '平胡', allClaimed: '全求人', single: '獨聽', ownFlower: '正花', ownFlowerEach: '正花（每張）',
        flowerSet: '花槓（梅蘭菊竹）', seasonSet: '花槓（春夏秋冬）', lastTile: '海底撈月', lastDiscard: '河底撈魚',
        kongBloom: '槓上開花', robKong: '搶槓', chicken: '無台',
      },
    },
  };
  const taiName = k => t('tai')[k] || k;

  function scoreTable() {
    const row = (k, f) => `<tr><td>${taiName(k)}</td><td>${f}</td></tr>`;
    return `<p>${t('payBody')}</p><p>${t('dealerLine', { n: '1, 3, 5…' })}</p>` +
      `<table class="faan"><tr><th colspan="2">${t('bigHands')}</th></tr>` +
      [['heavenly', 24], ['earthly', 16], ['human', 16], ['allHonors', 16], ['greatWinds', 16], ['pureFlush', 8], ['greatDragons', 8],
        ['smallWinds', 8], ['fiveConcealed', 8], ['fourConcealed', 5]].map(([k, f]) => row(k, f)).join('') +
      `<tr><th colspan="2">${t('taiCol')}</th></tr>` +
      [['halfFlush', 4], ['allPungs', 4], ['smallDragons', 4], ['closedSelf', 3], ['threeConcealed', 2], ['allChows', 2], ['allClaimed', 2],
        ['flowerSet', 2], ['seasonSet', 2], ['closed', 1], ['selfDrawn', 1], ['dragon', 1], ['seatWind', 1], ['roundWind', 1],
        ['ownFlowerEach', 1], ['single', 1], ['lastTile', 1], ['lastDiscard', 1], ['kongBloom', 1], ['robKong', 1]].map(([k, f]) => row(k, f)).join('') +
      '</table>';
  }
  function scoreDetail(G, r, { nameOf }) {
    const rows = r.score.items.map(([k, f]) => {
      const name = k === 'ownFlower' && f > 1 ? `${taiName('ownFlower')} ×${f}` : taiName(k);
      return `<tr><td>${name}</td><td>${f}</td></tr>`;
    }).join('');
    const lines = r.lines.map(l => `<li>${t('payLine', { name: nameOf(l.seat), tai: l.tai, amount: l.amount })}</li>`).join('');
    return `<table class="faan">${rows}<tr class="total"><td>${t('taiN', { n: r.score.tai })}</td><td></td></tr></table>` +
      `<p class="small">${t('dealerLine', { n: r.dealerTai })}</p><ul class="pays">${lines}</ul>`;
  }
  const info = G => `<span>${t('handN', { n: G.handNo })}</span>` + (G.repeat ? `<span>${t('streak', { n: G.repeat })}</span>` : '');

  // Help (💡): any complete hand wins here; claiming costs the concealed hand's tai.
  const help = {
    sets: 5, special: () => ({}), label: sc => t('taiN', { n: sc.tai }),
    judge(G, s, tiles, win, selfDraw) {
      const sc = L.scoreHand({ tiles, melds: G.melds[s], flowers: G.flowers[s] }, { seatWind: L.seatWind(G, s), roundWind: G.round, win, selfDraw });
      return sc ? { ok: true, label: t('taiN', { n: sc.tai }), short: t('taiN', { n: sc.tai }) } : { ok: false, why: t('whyShape') };
    },
    claimWarn: (G, o) => (!G.melds[0].some(L.isExposed) && (o.pung || o.kong || o.chows.length) ? t('warnOpen') : ''),
  };

  // Spoken calls, in Mandarin whatever the page's language.
  const calls = { clips: 'taiwan', langs: ['zh-tw', 'cmn-tw', 'cmn-hant', 'zh-cn', 'cmn'], words: { pung: '碰！', kong: '槓！', chow: '吃！', win: '胡了！', self: '自摸！' } };
  MahjongTable.start({ L, calls, key: 'taiwan', strings: STRINGS, handMax: 17, scoreTable, scoreDetail, info, help });
})();
