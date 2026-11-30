# Hexwhirl

An original hex-grid puzzle in plain HTML5 canvas + JavaScript — no framework,
build step or dependencies. A sibling of Prism Drop (`../prism`), in the
spirit of rotate-the-hexes games (Hexic and friends) but with its own rules,
art and sound; no assets from any other game are used.

## Play locally

Open `index.html` directly (works from `file://`), or serve the folder:
`python3 -m http.server 8000` → http://localhost:8000/.

## Rules

- **Turn:** click/tap where three hexes meet. The turn steps 120° at a time
  (up to a full circle) and stops as soon as something clears; a turn that
  clears nothing costs nothing. Mouse: left = the ↻/↺ direction, right = the
  other way. Touch: first tap selects, second tap turns.
- **Clear:** three same-colour hexes that all touch (a triangle). Touching
  triangles merge into one group; score is `5·n²` × chain × level (Classic).
- **Nova:** a group of 5+ leaves a nova; when a nova clears it blasts its six
  neighbours (chains into other novas).
- **Pivot:** six of one colour around any hex clear and turn the centre into a
  colourless pivot. Tap a pivot to turn its ring (60° steps). Three pivots in a
  triangle → supernova (clears everything within two hexes).
- **Bombs** (Classic only): spawn every few scoring turns and count down once
  per scoring turn; clear one before it hits 0 or the game ends.

Modes: **Classic** (bombs, levels; a 6th colour from level 4), **Zen** (no
bombs, endless), **Rush** (3 minutes). A board with no moves reshuffles. Best
scores per mode in `localStorage`.

## Details

- **Languages:** English and Traditional Chinese (`STRINGS` in `game.js`),
  auto-detected, toggled on the menu, or forced with `?lang=en` / `?lang=zh-Hant`.
- **Deep links:** `#classic`, `#zen`, `#rush`.
- **Keys:** `H` hint, `R` flip turn direction, `Esc` menu.
- **Debug:** `?debug` exposes the game state and helpers as `window.HW`.
- **Grid:** 10 columns × 8 flat-top hexes, odd columns offset down half a hex;
  cell index `k = c * ROWS + r`. Change `COLS`/`ROWS` at the top of `game.js`.

## Deployment

Served at https://games.lckhk.dev/hexwhirl/ by GitHub Pages, from this folder of
the `games` repo. Pushing to `main` puts it live; there's no build step.

- All URLs in the page are relative, so it works under `/hexwhirl/`. `localStorage`
  keys start with `hexwhirl` because all the games share one origin.
