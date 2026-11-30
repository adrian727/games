# Prism Drop

An original match-three game in plain HTML5 canvas + JavaScript — no
framework, build step or dependencies. Live at
https://games.lckhk.dev/prism/.

## Play locally

Open `index.html` directly (works from `file://`), or serve the folder:
`python3 -m http.server 8000` → http://localhost:8000/.

## Modes

- **Classic** — endless; swap gems to match 3+, game ends when no moves remain.
  Filling the bar raises the level, which multiplies points. Menu switches:
  - **Power gems On/Off** — Off is the original style: 4/5-in-a-rows just
    clear, no special gems.
  - **Level-up bonus On/Off** — On reproduces the old Flash Bejeweled's
    `doBonus`: a full bar sets off 10 + levels-completed (max 32) explosions on
    random gems before the next level, with the clock paused.
  - **Timer Off / 1 min / 3 min** — score attack; a stuck board reshuffles
    instead of ending the game.

  Best scores are kept per combination of switches.
- **Puzzle** — 12 levels with a move limit and goals (reach a score, collect a
  gem colour, clear jelly, break crates). Earn 1–3 stars; leftover moves become
  bonus points. Progress is saved in `localStorage`.

Specials: match 4 → striped gem (clears its row/column), L/T shape → blast gem
(3×3), match 5 → prism (swap with a gem to clear that colour). Swapping two
specials together triggers a bigger combo.

## Details

- **Languages:** English and Traditional Chinese (`STRINGS` in `game.js`).
  Auto-detected from the browser (zh-TW/HK/MO/Hant → 繁中), toggled with the
  button on the menu, or forced with `?lang=en` / `?lang=zh-Hant`.
- **Deep links:** `#classic`, `#levels`, `#level-N`.
- **Levels:** the `LEVELS` array at the top of `game.js` (legend:
  `.` gem, `#` hole, `j`/`J` single/double jelly, `c`/`C` crate / strong crate).
- **Layout:** follows the games repo's rules (`GAMES.md`): sizes in `rem` off
  a root size that grows with the screen, and the board fills whatever space
  is left (`fitBoard()` measures `#boardWrap`). On every resize `pickLayout()`
  tries the HUD above the board and in a column beside it (`#game.side`), and
  keeps whichever gives the bigger board. Touch drag or tap-tap to swap.

## Deployment

Served at https://games.lckhk.dev/prism/ by GitHub Pages, from this folder of
the `games` repo. Pushing to `main` puts it live; there's no build step.

- All URLs in the page are relative, so it works under `/prism/`. `localStorage`
  keys start with `prismdrop` because all the games share one origin.
