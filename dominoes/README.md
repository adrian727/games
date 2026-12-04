# Dominoes

Games with the 32 Chinese dominoes (骨牌), in plain HTML, CSS and JavaScript
(no framework, build step or dependencies), in English and Traditional
Chinese. `index.html` lists them; each game is a folder:

| Game | Folder | What it is |
|---|---|---|
| Tien Gow (天九) | `tiengow/` | Hong Kong style, against 3 computer players |

## The common module

`common/` is shared by every game (and the list page), so a later game such as
牌九 gets the same tiles:

- `tiles.js` (`Tiles`): tiles as numbers 0..31 (0..21 civil, two of each of 11
  kinds; 22..31 military, one of each of 10), each kind's pips, civil/military
  and rank (`KINDS`), shuffling, a seeded random source (`rng`) and subsets
  (`combos`). No DOM, so the tests use it in Node.
- `ui.js` (`TileUI`): tile faces (SVG drawn at load: black tiles, white pips,
  1s and 4s red, the smaller number on top; `tileH`, and `namedH` with the
  tile's name under it, yellow for civil and blue for military), text (`i18n`,
  `t`, the tile names; the language choice is shared by the domino games),
  `localStorage` (every key starts with `dominoes-`), sound, the modal (a tap
  outside closes the information boxes), the deal's log box (`showLog`), and
  `layout(fit)`, which picks the top bar above the board or beside it.
- `dominoes.css`: the root font size, tiles, buttons, top bar, side layout,
  menus and the modal.

Each game has `logic.js` (its rules and computer players, no DOM, also loaded
by the tests) and `game.js` (its page).

## Tien Gow (天九)

Following the Chinese Wikipedia article (天九), checked against tin9club.com,
which agrees on play but has no scoring. 8 tiles each. Civil (文) tiles 天 地 人
和 梅 長三 板凳 斧頭 紅頭十 高腳七 伶冧六; military (武) groups 九 八 七 六 (二四) 五
三 (丁三), tiles in a group equal (the first played stays best).

Plays: a tile; a civil pair; a military pair (九 八 七 五); a civil-military pair
(天九 地八 人七 和五); 至尊 (丁三 + 二四: unbeatable, and only when led; the
others pay 2 at once, 4 to or from the banker); and 天天九 (三文), 天九九 (三武),
天天九九 (四文武) down to 和. A play only beats a higher one of the same kind.
Each follower beats it or discards as many tiles face down, never forced to
beat; the trick's winner counts its tiles (支) and leads.

The banker leads first (the first banker is chosen at random); play goes
round to the right (counter-clockwise). The last trick wins the deal (結), and
its winner is the next banker. Someone who has won nothing can't win a
one-tile last trick. Losers pay 4 less their tiles (5 with none); 5 or 6 tiles
get 1 or 2 back; the winner taking 7 tiles (七支) gets 10 from each, all 8
(八支) 20. Payments to or from the banker are doubled, and doubled again for
winning the last trick by leading 至尊 (包尊結). Left out: consecutive-banker
multipliers, 賀四, 么雙結, 文尊 and the 例牌 special hands.

Computer players: **easy** ones (`heur`) weigh tiles won now against keeping a
tile nobody can beat for the last trick (`safety`, from the tiles they haven't
seen); **normal** ones (`cpuMove`) try each play and a few discards on 24
guesses at the hidden tiles, play each out with the easy player, and keep
what wins most (as a pair against two easy players they win about 4 deals in 5).

💡 turns help on or off (`dominoes-tiengow-help`): it lights up the move a normal computer player would
make, and a tips line says which of your tiles can beat the play (or that you must discard, and why a
lone tile can't win the last trick), when a play of yours can't be beaten by any tile you haven't seen,
when it's the last trick, and what you'd pay with the tiles you've won so far.

📝 on the end-of-deal box shows the deal as English text to copy into an AI chat: everyone's starting
tiles, every play and discard and who won each trick, your turns with what 💡 would have done
(`G.log`, kept in the save), and the payments.

The game and the running scores are saved as you play (`dominoes-tiengow-save`);
↻ starts again from 0 and asks how good the computer players should be.

## Debug

`tiengow/?debug&deal=N` starts a seeded deal; `&auto=N` lets the computer make
your first N moves.

## Tests

`node --test` here runs the rules tests in `tests/`, including whole Tien Gow
deals between computer players (a few seconds).
