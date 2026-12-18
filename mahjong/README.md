# Mahjong

Mahjong games in plain HTML, CSS and JavaScript, with no build step, in English and Traditional Chinese.
`index.html` lists them; each game is a folder:

| Game | Folder | What it is |
|---|---|---|
| Hong Kong Mahjong (香港麻雀) | `hongkong/` | 13 tiles, 3 faan minimum, half-spicy payouts, against 3 computer players |
| Taiwanese Mahjong (台灣麻將) | `taiwan/` | 16 tiles, paid by tai (底 300, 台 100), against 3 computer players |
| Riichi Mahjong (日本麻將) | `riichi/` | Japanese rules: riichi, yaku, han and fu, dora, furiten, against 3 computer players |
| Mahjong Solitaire (麻將對對碰) | `solitaire/` | Take away matching pairs of free tiles from a 3D stack (three.js) |

The old address `/mahjong/#play` (when Hong Kong was the only game) is sent on to `hongkong/#play`, and
its saved game, stats and settings (`mahjong-save` and so on) move to `mahjong-hongkong-*` the first time
the page opens.

## The common module

`common/` is shared by every game (and the list page):

- `tiles.js` (`MahjongTiles`): tile kinds 0–41, walls, a seeded random source, tile notation for tests
  (`parse('123m 55p 789s 111z 1f')`), melds, splitting a hand into sets (`decompose`), waits (`waitsOf`),
  seven pairs, thirteen orphans, nine gates, and "tiles still needed" for the computer players
  (`needStd`, `needPung`, `needOrphans`, `needPairs`). No DOM.
- `ui.js` (`MahjongUI`): tile faces (SVG drawn at load, no image files; `.k0`…`.k41`, `faceSVG`), text
  (`i18n`, `t`), `localStorage` (every key starts with `mahjong-`), sound (WebAudio, no files), the modal
  (`showModal`; `dismiss`: a tap outside or Esc closes it), the hand's log box (`showLog`, with `inEnglish`,
  `htmlToText` and `tileText` to write it) and the stacked or side layout.
- `table.js` (`MahjongTable.start(cfg)`): the page of the three four-player games: menu, table, your
  input (including riichi and discards you may not make), the computer players' timing, saving at every
  phase (Continue on the menu), hints, and the end-of-hand and end-of-game boxes. Each game's `game.js`
  passes its logic, its text and its score tables.
- `mahjong.css`: the root font size, tiles, menus, the table, the side layout and the modal.

Every mahjong page is portrait-only on phones (`class="portrait-only"` and the site's `../portrait.css`):
on a phone on its side the tiles are too small, so the page asks for the phone to be turned upright.

Each table game has `logic.js` (its rules, the flow of a hand as plain JSON in phases `deal`, `draw`,
`act`, `claim`, `rob`, `end`, and its computer players; no DOM, also loaded by the tests) and `game.js`.

## Rules

**Hong Kong.** All 144 tiles with flowers; play runs until the wall is empty. A win needs 3 faan, capped
at 10. Half-spicy payouts (3 faan = 8 … 10 = 128): the discarder pays all, or on a self-draw each other
player pays half. Win beats pung/kong, which beats chow (left player only); several winners: first in turn
order (截糊). The last discard can only be won. Robbing a kong is allowed. The dealer deals again after
winning or a draw. Some house points: Small Three Dragons (5), Great Three Dragons (8) and Small Four
Winds (6) replace the dragon or wind pungs' faan; 門前清 counts with a self-draw too; a full set of
flowers or seasons is 2 faan on top of your own flower.

**Taiwanese.** 144 tiles; everyone holds 16, a win is 17 (five sets and a pair) and needs no minimum.
The last 16 tiles are never drawn (留牌): when only they are left the hand is drawn. Each payer pays 300
plus 100 a tai; the discarder pays alone, on a self-draw all three pay. When the dealer wins or pays, the
dealer's tai are added: 1, plus 2 for each hand dealt again (連莊拉莊). Tai: 門清 1, 自摸 1, 門清自摸 3,
dragon pungs 1 each, seat and round wind 1, own flower 1 each, a full set of flowers or seasons 2, 平胡 2
(five chows, no honours or flowers, two-sided wait, won on a discard), 全求人 2, 獨聽 1, 三暗刻 2, 四暗刻
5, 五暗刻 8, 碰碰胡 4, 混一色 4, 清一色 8, 字一色 16, 小三元 4, 大三元 8, 小四喜 8, 大四喜 16, 海底撈月 /
河底撈魚 / 槓上開花 / 搶槓 1, 天胡 24, 地胡 and 人胡 16. (What's left out, and why, is under
"Rules not included" below.)

**Riichi.** 136 tiles, no flowers and no red fives; a 14-tile dead wall gives kan replacements and dora
indicators (a new one after each kan, shown at once). Everyone starts with 25,000; East round only or
East and South. A win needs a yaku: riichi (closed, ready, 1,000 points, at least 4 tiles in the wall;
after it the hand is fixed and no more kans), ippatsu, double riichi, menzen tsumo, pinfu, tanyao (open
too), iipeikou, dragon and value wind pons, haitei, houtei, rinshan, chankan, sanshoku, ittsu, chanta,
chiitoitsu, toitoi, sanankou, sanshoku doukou, sankantsu, shousangen, honroutou, honitsu, junchan,
ryanpeikou, chinitsu, and the yakuman (counted once each, 13+ han is a counted yakuman). Fu as usual (20,
+10 closed ron, +2 tsumo except pinfu, sets, pair, closed waits; open pinfu shape 30). Ura dora for
riichi wins. Furiten: no ron while a wait is in your own discards, or after letting a winning tile go
until your next discard (for the rest of the hand after riichi). No swap-calling (喰い替え). One winner per
discard (head bump, 頭跳ね). Repeat counters add 300 per win; riichi sticks go to the next winner, or the
leader at the end. A draw pays 3,000 from not-ready to ready hands; the dealer stays when winning or
ready. The game ends early if anyone drops below zero. (What's left out, and why, is under
"Rules not included" below.)

**Solitaire.** Five layouts of our own (Cross 70 tiles, Pyramid 82, Twin Towers 88, Butterfly 80, Mountain
144). A tile is free when nothing is on it and its left or right side is open; two free tiles of the same
kind make a pair, as do any two flowers or any two seasons. Every new board can be cleared: `fill` takes
away random free pairs from the full layout and puts the tiles back in that order. 🔀 reshuffles what's
left the same way (when what's left can be cleared in some order at all; otherwise it says to undo). Undo
takes back pairs and shuffles. Layouts are turned a quarter on tall screens when that makes the tiles
bigger.

## Rules not included

Both games follow the common core of their rules. These parts are left out on purpose: they are rare,
house rules that tables disagree on, or they would add buttons and exceptions that make the game harder
to follow for the players these games are for (including older people) without changing much how it
plays.

**Taiwanese**

- **Instant flower wins (八仙過海, 七搶一).** Holding all eight flowers, or seven when someone else draws
  the eighth, wins at once. It happens perhaps once in thousands of hands, and 七搶一 needs a claim on
  another player's flower, a kind of claim nothing else in the game has. Flowers still score their tai.
- **嚦咕嚦咕 (seven pairs and a pung).** A special hand that only some tables play, and the computer
  players would need a whole extra plan for it.
- **Several winners on one discard (一炮多響).** Tables differ: many let only the first player in turn
  order win (截胡), which is what this game does, the same as Hong Kong. One winner also keeps the
  end-of-hand box simple.
- **過水** (after letting a winning tile go, you can't win on the same tile until your next turn). Some
  tables play it and some don't; here you can always win when the tile comes.

**Riichi**

- **Red fives (aka dora).** Common in online play, but not in the classic rules or in tournament sets
  such as the EMA's. They need a separate tile face for each red five, and a fifth kind of "5" everywhere
  the rules count tiles. Without them hands score a little lower, but nothing else changes.
- **Abortive draws (九種九牌, 四風連打, 四家立直, 四槓散了, 三家和).** Each ends a hand early with no
  winner in a rare situation. 九種九牌 would also need a button that shows up once in many games and asks a
  question most players wouldn't know how to answer. The one limit kept: no fifth kan is allowed.
- **Several winners on one discard (double and triple ron).** Rule sets differ: some allow two winners,
  some none. Here the first player in turn order after the discarder wins (頭跳ね), as in Hong Kong.
- **Nagashi mangan.** Only some rule sets have it, and it's a draw-time bonus for discarding only
  terminals and honours: rare, and hard to explain.
- **Double yakuman, and stacking yakuman.** Rule sets disagree on which hands count double (thirteen-way
  thirteen orphans, single-wait four concealed pungs, pure nine gates, big four winds), so every yakuman
  counts once.
- **Liability (pao).** Who pays when a player feeds the last dragon or wind pon for big three dragons or
  big four winds: rare, and it only moves who pays a yakuman.
- **A kan after riichi.** Real rules allow a concealed kan after riichi only when it doesn't change your
  waits. Checking that, and offering the button only then, is fiddly, so after riichi your hand is simply
  fixed.
- **When new dora appear.** Some rules reveal the dora for an open kan only after the next discard; here
  every kan shows its new indicator at once, so you can always see what's in play.
- **The end of the game: West round, uma and oka, stopping early.** Some rule sets play on into West when
  nobody has 30,000, give placement bonuses (uma, oka), or let the leading dealer stop in the last hand.
  Here the game ends after the last round you chose (or when someone drops below zero), places go by
  points, and any riichi sticks left go to the leader.
- **Robbing a concealed kan for thirteen orphans.** Only that one hand may rob a concealed kan, and only in
  some rule sets; robbing an added kan (chankan) is in.

## Computer players

Every table game uses the same idea: for several target hands (any hand, all pungs, one suit with or
without honours, and the game's own: thirteen orphans and a 3-faan penalty in Hong Kong; seven pairs,
all simples and value-honour hands in Riichi, where an open hand must keep a yaku), estimate how many
tiles are still missing, and discard to keep that lowest, breaking ties by how many unseen tiles would
help. A ready hand prefers waits that pay. They defend against players who look close to winning (in
Riichi: against riichi with tiles that player discarded, suji and honours already seen). They claim when
that brings them clearly closer (giving up a concealed hand counts against it in Taiwan and Riichi).
**Easy** players add noise, don't defend and sometimes pass on good claims.

## Mahjong Solitaire in 3D

`solitaire/game.js` draws the board with three.js: tiles are rounded boxes with the SVG faces drawn on
canvases, under a soft light with shadows. The camera starts in an isometric view (turned 45°, 30° or
20°, whichever shows the board biggest), dragging turns it, and 👁 switches to looking straight down,
where the faces are easiest to read. A tap (moving less than 10 px) picks the tile under it.

`solitaire/vendor/three.js` is three.js 0.187.0 (MIT, `vendor/LICENSE`) made into one classic script
(`window.THREE`) by `vendor/make-three.py`, because ES modules don't load from `file://` and there is no
build step. It's 2.1 MB (about 425 KB as GitHub Pages sends it, gzipped). To update it:
`npm pack three && tar xzf three-*.tgz && python3 make-three.py package > three.js`.

## Help (💡)

💡 turns help on or off (`mahjong-<game>-hints`). It lights up the move the computer would make, and a
tips line between the discards and your bar explains your hand: how many tiles from ready, the discard
that leaves it ready and what it then waits for (each wait marked: wins, self-drawn only, or can't win,
with how many are still out), why a complete hand or a claimable tile can't win (Hong Kong: fewer than
3 faan; Riichi: no yaku, or furiten), and what a claim would cost (the concealed hand's faan or tai; in
Riichi, riichi, or every yaku the hand could still make). `table.js` builds the line; each game's
`game.js` gives `help.judge` (could this hand win, and why not) and `help.claimWarn`.

## The hand's log (📝)

The end-of-hand box has 📝: the hand as English text to copy into an AI chat and ask how you could have
played better. `table.js` writes it as the hand goes (`G.log`, kept in the save): the seats, winds and
scores, your starting hand, every discard, claim, kong, flower and riichi, and at each of your decisions
your hand, what you could do, what 💡 would have done and what you chose (lines starting `>`). At the
end it adds the result box as text and everyone's tiles and discards. Tiles are written `1m`-`9m`,
`1p`-`9p`, `1s`-`9s`, then winds and dragons by name.

## Look

🎨 (or "Look" on the menus) picks the table colour and the tile backs, shared by every mahjong game
(`mahjong-look`), through the site's `looks.js`. Solitaire adds the lighting of its 3D board: daylight,
a warm lamp, evening (low sun, long shadows) or bright (soft, almost no shadows). Because its top bar
had no room for a seventh button, Solitaire's sound switch is on its menu instead of ♪.

## Spoken calls

In the table games, pon, chi, kan, riichi, ron and tsumo are called out loud in a cartoon child's voice:
Cantonese in Hong Kong, Mandarin in Taiwanese and Japanese in Riichi mahjong, whatever the page's language.
The clips are in `common/voice/<game>/`: slow, normal
voices that `sayCall` in `ui.js` plays 1.6 to 1.9 times as fast, which raises the whole voice like helium,
a little differently for each player. If a clip doesn't load, the device's own speech voice for that
language says the word; without one you hear the old chime. 🎨 switches to the chime only; ♪ turns off everything.

The clips were made with open-licensed (Apache 2.0) speech models: Kokoro-82M for Japanese (`jf_nezumi`)
and Mandarin (`zf_xiaoyi`), CosyVoice-300M-SFT for Cantonese. Kokoro adds a stray sound before very short
words, so each was made after a lead-in word that was then cut off. CosyVoice misreads some Cantonese
words, so 槓 was made from 降 (gong3) and 食糊 from 食滸 (sik6 wu2).

## Saving

`mahjong-hongkong-save`, `mahjong-taiwan-save`, `mahjong-riichi-save` and `mahjong-solitaire-save` hold
the game in progress (Continue on each menu); `-stats`, `-level` and `-hints` beside them. The language is
the site-wide `games-lang`; `mahjong-muted` is shared by all the mahjong games.

## Debug

Table games: `?debug` exposes `window.MJ`; `&start=N` starts a game of N rounds, `&auto=N` lets the
computer make your first N decisions, `&hints` turns hints on. Solitaire: `?debug&layout=NAME` starts a
board, `&take=N` takes N pairs, `&view=top` looks straight down; `window.MS` has the board and camera.

## Tests

`node --test` here runs the rules tests in `tests/` (about half a minute): scoring for each game, claims,
furiten, payouts, whole games between computer players (no tile lost, points balance, every win
valid), and solitaire layouts, free tiles and boards played out to the end.
