# Mahjong

Hong Kong mahjong (香港麻雀) against three computer players, in plain HTML, CSS
and JavaScript, with no framework, build step or dependencies. English and
Traditional Chinese.

## Rules

- All 144 tiles, including the 8 flowers and seasons, which are put aside and
  replaced from the back of the wall. Play runs until the wall is empty; there
  is no dead wall.
- A win needs **3 faan**, capped at **10** (limit hands score 10). Win buttons
  only appear for hands that qualify.
- Payouts are half-spicy (半辣): 3 faan = 8, 4 = 16, 5 = 24, 6 = 32, 7 = 48,
  8 = 64, 9 = 96, 10 = 128. The discarder of the winning tile pays all of it;
  on a self-draw, each of the other three pays half.
- Claims: win beats pung/kong, which beats chow (from the player on your left
  only). When several players can win on one discard, the first in turn order
  after the discarder takes it (截糊). The last discard can only be won.
  Robbing a kong (搶槓) is allowed when someone adds a tile to a pung.
- The game **waits for you** whenever you can claim a discard or rob a kong:
  there's no timer.
- The dealer deals again after winning or a drawn hand. After all four players
  have dealt, the round wind moves on. Choose one round (East) or four.
- The full faan list is in `scoreHand` in `logic.js` and in the game's
  "Faan table". Some points other tables vary on: Small Three Dragons (5),
  Great Three Dragons (8) and Small Four Winds (6) replace the faan for their
  dragon or wind pungs. 門前清 (concealed, 1) counts with a self-draw too.
  A full set of flowers or of seasons is 2 faan, on top of your own flower.

## Computer players

`logic.js` estimates, for several target hands (any hand, all pungs, one suit
with or without honours, thirteen orphans), how many tiles are still missing,
plus a penalty when an ordinary hand wouldn't reach 3 faan. Each discard is
chosen to keep that lowest. Ties go to the discard that leaves more unseen
tiles to draw that would help. A ready hand prefers waits that win with 3 faan
or more. A player discards safer tiles when an opponent has three melds
showing or the wall is nearly empty. It claims a discard when that brings it
closer to winning. **Easy** players add noise to their discards, don't
defend, and sometimes pass on good claims. Normal players win about three
times as often as Easy ones.

## Play locally

Open `index.html` directly (works from `file://`), or serve the folder:
`python3 -m http.server 8000`, then open http://localhost:8000/.

## Code

- `logic.js` has the rules, with no DOM (`MahjongLogic` in the page,
  `module.exports` in Node): tiles, winning hands and faan (`scoreHand`),
  payouts, the flow of a game (`playPhase`: deal, draw, act, claim, rob, end)
  and the computer players (`cpuAct`, `cpuClaim`). The whole game is one
  plain-JSON object.
- `game.js` is the page. It draws the tiles (SVG faces generated at load) and
  the table, and sizes the tiles to fill the screen (`fitTable`). It handles
  your input, saves the game at the start of every phase (`mahjong-save` in
  `localStorage`; Continue from the menu), plays sound (WebAudio, no files) and
  has the English and Traditional Chinese text (`STRINGS`;
  `?lang=en` / `?lang=zh-Hant`).
- Debug: `?debug` exposes `window.MJ`. Adding `&start=1` (or `4`) starts a new
  game, `&auto=N` lets the computer make your next N decisions, and `&hints`
  turns hints on.

## Tests

`node --test` runs the rules tests in `tests/`. These include whole games
between four computer players, which check that no tile is lost and that
every win has at least 3 faan.

## Deployment

Served at https://games.lckhk.dev/mahjong/ by GitHub Pages, from this folder of
the `games` repo. Pushing to `main` puts it live; there's no build step.

- All URLs in the page are relative, so it works under `/mahjong/`. `localStorage`
  keys start with `mahjong` because all the games share one origin.
