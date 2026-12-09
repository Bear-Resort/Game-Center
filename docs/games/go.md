# Go (围棋)

First playable game in Game Center. Two players, shared Convex state, server-validated moves.

## MVP rules

| Feature | Behavior |
|---------|----------|
| Board sizes | 9×9, 13×13, 19×19 (chosen at room create; default 19) |
| Color assign | Host chooses: host Black / host White / random flip at start |
| Turns | Black starts; alternate after each play or pass |
| Hover | Ghost stone in the color about to play |
| Capture | Groups with zero liberties are removed |
| Suicide | Illegal (unless the play captures and gains liberties) |
| Ko | Simple ko — cannot immediately recapture the single stone just taken |
| Pass | Resets ko; two consecutive passes end the game and run Chinese scoring |
| Resign | Opponent wins immediately |
| End & score | One player **requests**; the other must **accept** (or decline). On accept: Chinese area scoring (stones + territory; dame unscored; White +7.5 komi). |
| Draw (和棋) | One player offers a draw; the other must accept. No winner. |
| Offers | Playing a move / passing clears a pending offer. |
| Illegal moves | Server returns codes (`KO`, `SUICIDE`, …); UI shows short readable messages |

## Board encoding

`goGames.board` is a flat string of length `boardSize²`:

- `.` empty
- `B` black
- `W` white

Index: `y * boardSize + x` (0-based, top-left origin for SVG).

Pure rules live in [`convex/goLogic.ts`](../../convex/goLogic.ts) (`tryPlay`, `emptyBoard`). Mutations in [`convex/go.ts`](../../convex/go.ts) never trust a client-supplied board.

## Schema

### `goGames`

| Field | Meaning |
|-------|---------|
| `roomId` | Owning room |
| `boardSize` | 9 / 13 / 19 |
| `board` | Flat string |
| `nextColor` | `"B"` \| `"W"` |
| `blackCaptures` / `whiteCaptures` | Stones captured |
| `koPoint` | Flat index forbidden next, or `null` |
| `passCount` | Consecutive passes |
| `moveCount` | Total moves logged |
| `winner` | `"B"` \| `"W"` \| `null` |
| `endReason` | `"resign"` \| `"double_pass"` \| `null` |

Index: `by_room`.

### `goMoves`

Append-only log for replay/debug:

`moveIndex`, `color`, `x`/`y` (null for pass/resign), `isPass`, `isResign`, `createdAt`.

## Mutations

### `go.startGoGame`

Host only; requires 2 seated players; room `waiting` → `playing`; inserts empty `goGames`.

### `go.playMove`

```ts
{ roomId, playerId, x, y }
```

Checks seat color, turn, then `tryPlay`. Updates board, captures, ko, clears `passCount`, appends `goMoves`.

### `go.pass`

Increments `passCount`. At 2 → set winner by captures, `endReason: "double_pass"`, room `finished`.

### `go.resign`

Opponent becomes winner; `endReason: "resign"`; room `finished`.

### `go.getGame`

Query by `roomId` for the Play page subscription.

## UI

- [`src/games/go/GoBoard.tsx`](../../src/games/go/GoBoard.tsx) — SVG grid, star points, hover intersections when interactive.
- [`src/pages/Play.tsx`](../../src/pages/Play.tsx) — turn banner, captures, pass/resign.

Only the seated player whose color matches `nextColor` can place stones.

## Known v2 gaps

- Chinese/Japanese territory scoring and dead-stone marking
- Komi
- Superko (positional / situational)
- Clocks / byo-yomi
- Undo / takeback
- SGF export
- Spectators as first-class role
