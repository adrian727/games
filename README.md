# games

Everything at https://games.lckhk.dev/: the front page and every game, one
folder each (`prism/`, `hexwhirl/`, `nudge/`, `mahjong/`). GitHub Pages serves
this repo's `main` branch as it is, so pushing is deploying.

- `GAMES.md` — every game: path, folder, what it is; the layout rules every
  game follows; how to add or remove one.
- `index.html` — the games list page, served at `/`. One card per game; keep
  it in step with `GAMES.md`.
- `404.html` — the not-found page for the whole site.
- `CNAME`, `.nojekyll` — the custom domain, and "serve files as they are".
- `CLAUDE.md` — notes for Claude Code: deploying, the public repo, the rules
  every game follows, and how to check changes.
