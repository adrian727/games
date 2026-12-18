# Games

Every game served at https://games.lckhk.dev/ (public, on GitHub Pages from
this repo's `main` branch). Each game is a folder of this repo, served at
`/<folder>/`. There's no deploy step: a push to `main` goes live within a
minute or two (the repo's Actions tab shows each Pages build).

| Game | Path | Folder | What it is |
|---|---|---|---|
| Prism Drop | [`/prism/`](https://games.lckhk.dev/prism/) | [`prism/`](prism/) | Match-three: Classic (endless, options) and 12 puzzle levels |
| Hexwhirl | [`/hexwhirl/`](https://games.lckhk.dev/hexwhirl/) | [`hexwhirl/`](hexwhirl/) | Turn three hexes to make triangles: Classic (bombs), Zen, Rush |
| Nudge | [`/nudge/`](https://games.lckhk.dev/nudge/) | [`nudge/`](nudge/) | Sliding-tile merge: Step (Threes-like) and Glide (2048-like) |
| Mahjong | [`/mahjong/`](https://games.lckhk.dev/mahjong/) | [`mahjong/`](mahjong/) | Hong Kong (3 faan minimum), Taiwanese (16 tiles, tai) and Riichi (Japanese) mahjong against 3 computer players, and Mahjong Solitaire in 3D; one shared tile and table module |
| Cards | [`/cards/`](https://games.lckhk.dev/cards/) | [`cards/`](cards/) | Big Two and 十三張 (Hong Kong rules) against 3 computer players, contract bridge with a computer partner, and Solitaire (turn 1 or 3, limited passes); one shared card module |
| Dominoes | [`/dominoes/`](https://games.lckhk.dev/dominoes/) | [`dominoes/`](dominoes/) | 天九 (Tien Gow, Hong Kong style) against 3 computer players; one shared tile module for later games such as 牌九 |

This repo is public, and so is everything in it. All games are plain
HTML/CSS/JS with no build step, in English and Traditional Chinese, with
`localStorage` keys prefixed with the game's name (they share one origin).
The one exception is `games-lang`, the language choice, which every game and
the list page read and write, so choosing a language anywhere sets it for all.
Every game's menu has a link back to the list it came from (`../`).

A game that doesn't work on a phone on its side can be made portrait-only:
`<html class="portrait-only">` plus a link to the site's `portrait.css`
(`../../portrait.css` from a game two folders down). On a phone in landscape
it covers the page with "turn your phone upright"; tablets and desktops are
unaffected. Mahjong (all of it), Bridge, Big Two and 十三張 use it.

Every game has a **Look** (外觀) picker: 🎨 in the top bar or a "Look" link on
the menu. The root `looks.js` draws it and saves the choice per game (or
family: all card games share one, all mahjong games another), setting
`<html data-table="blue" ...>` for the CSS; canvas and 3D games redraw from
`Looks.get()`. What each offers:

| Game | Look options |
|---|---|
| Prism Drop | Gems (jewels, bold, candy), background |
| Hexwhirl | Pieces (jewels, bold, candy), background |
| Nudge | Tile colours (sunset, ocean, garden, bold), background |
| Cards | Table (green, blue, wine, wood, charcoal), card backs |
| Dominoes | Table, tiles (black or ivory), tile backs |
| Mahjong | Table, tile backs, spoken calls (cartoon kids or chime); Solitaire also lighting (daylight, warm lamp, evening, bright) |

The one library is three.js, for Mahjong Solitaire's 3D board: a single
vendored file (`mahjong/solitaire/vendor/three.js`, see that game's README),
not loaded from a CDN.

The players include older people, so every game fills the screen and keeps text
and buttons big. Size the CSS in `rem` with
`html { font-size: clamp(17px, calc(12px + 1.6vmin), 30px) }`, and don't cap the
game screen's width. Make the board fill whatever space is left: a `#boardWrap`
that the script measures with a `ResizeObserver`. Also give the game a side
layout (`#game.side`: top bar, HUD and buttons in a column left of the board).
On every resize, `pickLayout()` in `game.js` tries both layouts and keeps the one
with the bigger board.

Boxes that only tell you something (how to play, Look, score tables) close with
a tap outside them or Esc as well as their button. Boxes that need an answer
(the end of a hand, starting over) close only with their buttons.

The games against computer players (mahjong, Big Two, 十三張, Bridge, Tien Gow)
put a 📝 button on the end-of-hand box: the hand as plain English text (your
cards, every play, your choices beside what 💡 would have done, everyone's
cards at the end), with Copy, to paste into an AI chat and ask how to play
better. `showLog(text, back)` in each family's `common/ui.js` shows it.

## Adding a game

1. Make a folder named after its path, with its `index.html`. Use only
   relative URLs in the page, and prefix its `localStorage` keys with its name.
2. Add its card to `index.html` and its row above, in the same commit.
3. Push to `main`.

## Removing a game

Delete its folder, its card and its row, and push.

## Rebuilding

Everything lives in this repo. GitHub Pages serves it (Settings → Pages:
deploy from branch `main`, folder `/`, custom domain `games.lckhk.dev`), and
the `CNAME` file holds the domain. `.nojekyll` makes Pages serve the files
as they are. To go back to an earlier version, revert the commit and push.
