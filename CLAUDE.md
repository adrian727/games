# CLAUDE.md

The whole of https://games.lckhk.dev/: a list page (`index.html`) and one
folder per game (`prism/`, `hexwhirl/`, `nudge/`, `mahjong/`, `cards/`, `dominoes/`).
`mahjong/` holds Hong Kong (`hongkong/`), Taiwanese (`taiwan/`) and Riichi (`riichi/`)
mahjong, which share `mahjong/common/` (tiles, faces, text, and `table.js`, the
four-player table page), and Mahjong Solitaire (`solitaire/`, a 3D board in three.js).
`cards/` holds four card games (`bigtwo/`, `thirteen/`, `bridge/`, `solitaire/`) that
share `cards/common/` (deck, card faces, text, layout). `dominoes/` holds
Tien Gow (`tiengow/`), sharing `dominoes/common/` (the 32 Chinese dominoes,
tile faces, text, layout) with later tile games such as 牌九. Plain
HTML/CSS/JS, no build step, no dependencies except one: three.js for Mahjong
Solitaire, vendored as a single classic script in `mahjong/solitaire/vendor/`
(made by `make-three.py` there; never load it from a CDN). `GAMES.md` is the catalog and the
rules every game follows; each game's `README.md` covers that game.

## Deploying is pushing

GitHub Pages serves `main` as it is (`CNAME`, `.nojekyll`). A push to `main`
is live in a minute or two; the Actions tab shows the "pages build and
deployment" run. Browsers may keep the old files for up to 10 minutes
(GitHub's fixed `max-age=600`). There is no deploy script and no Cloudflare
Pages project any more; Cloudflare only holds the `games` DNS record
(CNAME `adrian727.github.io`, DNS only, not proxied, or GitHub's HTTPS
certificate breaks).

## The repo is public

Everything committed is public, history included. Never commit secrets,
`.wrangler/` caches, or the user's email address. Commits here use the GitHub
no-reply address, set in this repo's git config; leave it that way.

## Rules for every game

- Follow the layout rules in `GAMES.md`: `rem` sizing off
  `html { font-size: clamp(17px, calc(12px + 1.6vmin), 30px) }`, no width cap
  on the game screen, the board fills `#boardWrap` (measured with a
  `ResizeObserver`), and `pickLayout()` in `game.js` picks the top bar and HUD
  above the board or beside it (`#game.side`), whichever gives the bigger
  board. The players include older people: keep text and buttons big.
- Relative URLs only (each game is served under `/<folder>/`).
- `localStorage` keys start with the game's name; all games share one origin.
  The exception is `games-lang`: the language choice, shared by every game and
  the list page (read it first, write it when the player switches).
- English and Traditional Chinese for all text (`STRINGS` or the game's
  equivalent); `?lang=en` / `?lang=zh-Hant` force one.
- Every game's menu links back to the list above it (`<a class="home" href="../">`).
- Every game has a Look picker (root `looks.js`, see `GAMES.md`). New colours go in
  as CSS variables switched by `html[data-<option>="..."]`, not hard-coded.
- Portrait-only on phones, for games too cramped on a phone on its side:
  `<html class="portrait-only">` and a link to the root `portrait.css`. Use it
  only where landscape really doesn't work; the side layout is the default.
- Original games only: no names, art or sounds from existing games.
- Adding or removing a game: see `GAMES.md` (folder, card in `index.html`,
  row in `GAMES.md`, same commit).

## Checking changes

- `node --test` inside `nudge/`, `mahjong/`, `cards/` and `dominoes/` runs their rules
  tests. Mahjong's play whole games of all three table games and take about half a minute.
- Mahjong Solitaire needs WebGL: for headless screenshots add
  `--use-angle=swiftshader --enable-unsafe-swiftshader`.
- `node --check <game>/game.js` catches syntax errors in the others.
- Layout: screenshot with headless Chrome
  (`"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --window-size=W,H --virtual-time-budget=3000 --screenshot=out.png file://…/index.html#<mode>`).
  Check a desktop size, a tablet, a phone in portrait and one on its side.
  Headless Chrome won't go narrower than 500px, so for a phone in portrait
  put the page in a 390×844 `<iframe>` (needs `--allow-file-access-from-files`).
  It also freezes CSS transitions, so Nudge's tiles can look tiny or
  mid-slide in screenshots; that isn't a bug.
- After pushing, compare a live file with the repo, e.g.
  `curl -s "https://games.lckhk.dev/prism/game.js?v=$RANDOM" | cmp - prism/game.js`.

## History

The games came from their own repos (`adrian727/prism`, `hexwhirl`, `nudge`,
`mahjong`) and an earlier private `games` repo (later `adrian727/games-archive`).
All were deleted on 2026-12-01; their history is gone and this repo is the
only copy.
