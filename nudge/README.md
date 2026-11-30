# Nudge

An original sliding-tile merge game in plain HTML, CSS and JavaScript — no
framework, build step or dependencies. Two rule sets share one board:

- **Step** (in the style of Threes): each swipe moves every tile **one cell**.
  1 + 2 make 3; from 3 up, equal tiles merge (3+3=6, 6+6=12…). The new tile
  slides in from the edge you swiped away from, in a line that moved, and is
  shown in advance. 1s, 2s and 3s are dealt from a shuffled deck of twelve;
  once a 48 exists, one draw in 21 is a bonus tile (6 up to an eighth of the
  largest). Score: each tile of 3+ is worth 3^(doublings from 3, plus one).
- **Glide** (in the style of 2048): tiles slide as far as they can; equal tiles
  merge once per move and add their value to the score; a 2 (or, one time in
  ten, a 4) appears in a random empty cell. Reaching 2048 is celebrated once;
  play continues.

The game in progress is saved per mode in `localStorage` (resume from the
menu), along with the best score per mode.

## Play locally

Open `index.html` directly (works from `file://`), or serve the folder:
`python3 -m http.server 8000` → http://localhost:8000/.

## Code

- `logic.js` — the rules, with no DOM (`NudgeLogic` in the page,
  `module.exports` in Node). Each move returns the new board plus what to
  animate (`anims`, `merges`, `movedLines`).
- `game.js` — the page: DOM tiles moved with CSS transforms, swipes (touch,
  pen or mouse drag) and arrow keys/WASD (up to 3 moves queue during an
  animation), saving, sound (WebAudio, no files), English and Traditional
  Chinese (`STRINGS`; `?lang=en` / `?lang=zh-Hant`).
- Deep links: `#step`, `#glide`. `?debug` exposes `window.NG`.

## Tests

`node --test` runs the rules tests in `tests/`.

Headless Chrome doesn't advance CSS transitions under `--virtual-time-budget`,
so screenshots taken that way show tiles mid-slide; check layout in a real
browser.

## Deployment

Served at https://games.lckhk.dev/nudge/ by GitHub Pages, from this folder of
the `games` repo. Pushing to `main` puts it live; there's no build step.

- All URLs in the page are relative, so it works under `/nudge/`. `localStorage`
  keys start with `nudge` because all the games share one origin.
