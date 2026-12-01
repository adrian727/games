# Cards

Card games with a standard 52-card deck, in plain HTML, CSS and JavaScript
(no framework, build step or dependencies), in English and Traditional
Chinese. `index.html` lists them; each game is a folder:

| Game | Folder | What it is |
|---|---|---|
| Big Two (鋤大D) | `bigtwo/` | Hong Kong style, against 3 computer players |
| Thirteen (十三張) | `thirteen/` | Chinese poker, Hong Kong rules, against 3 computer players |
| Solitaire (接龍) | `solitaire/` | Klondike: turn 1 or 3, limit on times through the deck |

## The common module

`common/` is shared by every game (and the list page):

- `deck.js` (`Deck`): cards as numbers 0..51 (`suit * 13 + rank - 1`; suits
  ♦ ♣ ♥ ♠, ranks A = 1 … K = 13), shuffling, a seeded random source (`rng`),
  dealing, subsets (`combos`) and card notation for tests (`parse('3D TS AH')`).
  No DOM, so the tests use it in Node.
- `ui.js` (`CardUI`): card faces (SVG drawn at load, no image files; `cardH(c)`),
  text (`i18n`, `t`; the language choice is shared by all the games),
  `localStorage` (every key starts with `cards-`), sound (WebAudio, no files),
  the modal, and `layout(fit)`, which picks the top bar above the board or
  beside it (`#game.side`), whichever makes the cards bigger.
- `cards.css`: the root font size, cards, buttons, top bar, side layout, menus
  and the modal.

Each game has `logic.js` (its rules and computer players, no DOM, also loaded
by the tests) and `game.js` (its page).

## Rules

**Big Two.** 3 is low and 2 high; within a rank ♦ < ♣ < ♥ < ♠. Singles,
pairs, three of a kind and five-card hands (straight < flush < full house <
four of a kind < straight flush). Straights run up to 10-J-Q-K-A, then
A-2-3-4-5, then 2-3-4-5-6 (highest); no wrapping past K-A-2. The 3♦ starts.
Passing doesn't stop you playing on a later turn. The winner gets a point a
card from each other player, doubled with 10 or more cards left, tripled with
all 13. Computer players (`cpuMove`) split their hand into as few plays as
they can (`plan`), lead their lowest play, keep aces and twos back early, and
block with their highest single when the next player has one card left.
**Easy** ones play the lowest thing that works.

**十三張, Hong Kong rules**, following the 香港一般玩法 section of the Chinese
Wikipedia article (house rules vary a lot). Front 3 cards, middle 5, back 5;
the back must be at least as strong as the middle, and the middle stronger
than the front, or the hand is fouled (倒水) and loses every row to everyone.
The front only counts high card, pair or three of a kind (no straights or
flushes). A is high; A-2-3-4-5 is the lowest straight. Suits never count, so
equal hands tie. Each pair of players is compared row by row: a row wins 1
unit, or 3 for three of a kind in the front, 2 for a full house in the
middle, 4 / 8 for four of a kind at the back / in the middle, and 5 / 10 for
a straight flush. Special hands (報到) win without comparing: three
straights (三順), three flushes (三花) and six pairs (六對半) take 3 from each
player, a dragon (一條龍, A to K) 13; between two special hands the bigger
wins and equal ones cancel. No 打槍 / 全壘打 sweep bonus (that section has
none). Computer players (`cpuSet`) try every legal setting (about 70,000) and
keep the one with the best estimated result per row (`rowValue`). **Easy**
ones take the strongest back, then the strongest middle.

**Solitaire.** Klondike. Tap a card to send it where it fits (a foundation
first), or drag it. Undo, auto-finish once every card is face up, and a
message when nothing can move.

## Saving

Big Two and 十三張 save the game and the running scores as you play
(`cards-bigtwo-save`, `cards-thirteen-save`) and pick up where you left off.
↻ starts again from 0 and asks how good the computer players should be.
Solitaire saves the game in progress (`cards-solitaire-save`; Continue on its
menu) and counts games played and won.

## Debug

`?debug&deal=N` starts a seeded deal: in Big Two `&auto=N` lets the computer
make your first N moves; in 十三張 `&auto` arranges your hand and `&reveal`
shows the showdown; in Solitaire `&taps=N` turns over N cards from the stock.

## Tests

`node --test` here runs the rules tests in `tests/`, including whole Big Two
games between computer players and computer-played Solitaire deals (a few
seconds).
