# 糖豆游戏 (Tangdou)

2-player candy-line game in Game Center.

## Player count

Exactly **2** seats (host + guest).

## Rules

- Colors: red, green, yellow, blue, purple (`R|G|Y|B|P`).
- Lobby candy pool: **10 / 15 / 20**. System generates that many for **each** player (each color ≥ 1).
- Attack line is always **10** candies — each player picks 10 from their pool onto a vertical line (top → bottom). Leftovers stay on the tray unused.
- Guest **attacks first** on the opponent’s line: pick any color. Hit → prefix through first match is marked. Miss (color absent) is allowed and silent — turn passes with no reveal.
- Owner must **select and drag** all marked candies to the tray (drag speed/count shakes the attacker’s screen). Must clear marks before attacking.
- **Win:** empty the opponent’s entire sequence. Attacker who forced the final clear wins. Mid-game leave resigns. Rematch → lobby (15s auto-reject).

## Schema

- `rooms.gameType`: `"tangdou"`; `settings.bagSize`
- `tangdouGames` — `seats[]` (generated/bag/initial/arranged), phase (`arrange|playing|removing|finished`), pendingRemoval, shake
- `tangdouMoves` — append-only pick log

## API

| Function | Role |
| --- | --- |
| `tangdou.getGame` | Subscribe by `roomId` |
| `tangdou.startTangdou` | Host starts → dual generated bags, arrange |
| `tangdou.arrangeBag` | Player submits line (permutation of generated) |
| `tangdou.pickColor` | Attack → mark prefix, `removing` phase |
| `tangdou.discardCandies` | Remover drags marked colors to tray |
| `tangdou.reportShake` | Live shake pulse while dragging |
| `tangdou.resign` | Forfeit |
| Rematch helpers | Lobby return |

## UI

- `src/games/tangdou/` — `ArrangeBag`, `BagLine`, `ColorPicker`, `CandyDisc`
- `src/pages/TangdouPlay.tsx` — play shell; `Play.tsx` branches on `gameType`
