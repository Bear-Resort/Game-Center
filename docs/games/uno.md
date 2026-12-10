# Uno Pro

2–4 player shedding game in Game Center.

## Player count

Start with **2+** seated (max **4**). Extra joiners are observers; host can demote a seated player to observer from their avatar menu.

## Decks

- **Normal:** classic UNO mix (numbers, Skip, Reverse, +2, Wild, Wild+4).
- **Hard:** thicker mid cards; **+4 / +8 / +16** stay scarce.
- **Deck size:** host picks **50 / 100 / 200 / ∞**. Finite sizes scale the mix; **∞** starts with 200 and refills forever (draw pile never empties).

## Rules (v1)

- Match color or rank; Wild / Wild+4 always playable (then choose color).
- **Draw stacking:** any draw card (+2 / +4 / +8 / +16) may stack on a pending draw; amounts sum. If you cannot or will not stack, draw the total and end your turn.
- **Skip stacking:** after a Skip, the next player may only play another Skip (any color) or **Pass** (accept the skip). Reverse (2p Reverse acts as Skip-ahead).
- With no pending stack, **Draw** takes 1 card and **keeps the turn** — you may still play a legal card, or tap **Pass**. Paying a draw stack still ends the turn after drawing.
- Others see a draw animation (not how many cards you hold).
- **Win:** empty your hand.
- **Fog:** opponents’ hands and hand counts are hidden. System **auto-UNO** when a player reaches 1 card (no call/catch).
- Resign eliminates a seat; last remaining player wins if ≤1 active left.
- Rematch: mutual accept → lobby (15s auto-reject).

Out of scope: Wild+4 challenge, jump-in, scoring.

## Schema

- `rooms.gameType`: `"uno"`; `settings.unoDeck`, `settings.unoDeckSize`
- `unoGames` — hands, piles, direction, pendingDraw, phase, unoAnnounced
- `unoMoves` — append-only log

Card codes: `R5`, `R+2`, `R+8`, `R+16`, `RS`, `RR`, `W`, `W+4`.

## API

| Function | Role |
| --- | --- |
| `uno.getGame` | Subscribe (redacted hands) |
| `uno.startUno` | Host starts / deal |
| `uno.playCard` | Play by hand index |
| `uno.drawCard` | Draw 1 or pay pending stack |
| `uno.chooseColor` | After wild |
| `uno.resign` | Forfeit seat |
| Rematch helpers | Lobby return |

## UI

- `src/games/uno/` — `UnoCard`, `UnoColorPicker`, `cards`
- `src/pages/UnoPlay.tsx` — play shell; `Play.tsx` branches on `gameType`
