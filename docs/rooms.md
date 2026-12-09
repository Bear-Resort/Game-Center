# Rooms

## Lifecycle

```mermaid
stateDiagram-v2
  [*] --> waiting: createRoom
  waiting --> waiting: joinRoom
  waiting --> playing: startGoGame
  playing --> finished: resign / double pass
  finished --> [*]
```

| Status | Meaning |
|--------|---------|
| `waiting` | Host created room; seats may be empty; host can start when full |
| `playing` | Game document exists; moves accepted |
| `finished` | Winner set; board is read-only |

## Schema

### `rooms`

| Field | Type | Notes |
|-------|------|-------|
| `code` | string | 6 chars from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (no `0/O/1/I`) |
| `gameType` | `"go"` \| `"junjianqi"` | Extensible union |
| `status` | `waiting` \| `playing` \| `finished` | |
| `hostPlayerId` | string | Guest id of creator |
| `createdAt` | number | `Date.now()` |
| `settings` | optional | Go: `{ boardSize?: 9\|13\|19 }` |

Indexes: `by_code`, `by_status`.

### `players`

| Field | Type | Notes |
|-------|------|-------|
| `roomId` | Id\<rooms\> | |
| `playerId` | string | Guest id |
| `displayName` | string | Max 32 chars |
| `side` | optional | Go: `"black"` \| `"white"` |
| `joinedAt` / `lastSeenAt` | number | Presence |

Indexes: `by_room`, `by_room_and_player`.

## API

### `rooms.createRoom`

```ts
args: {
  gameType: "go" | "junjianqi",
  displayName: string,
  playerId: string,
  boardSize?: number, // Go only; default 19
}
returns: { roomId, code, playerId }
```

Creates the room, seats the host (Go → black), returns the share code.

### `rooms.joinRoom`

```ts
args: { code: string, displayName: string, playerId: string }
returns: { roomId, code, playerId, rejoined: boolean }
```

- Rejoining the same `playerId` refreshes name/presence and succeeds even mid-game.
- New joiners only while `status === "waiting"` and seats remain.
- Go capacity: **2**. Second seat gets white.

### `rooms.getRoomByCode`

Reactive query used by Lobby and Play. Returns `{ room, players }` or `null`.

### `rooms.touchPresence`

Patches `lastSeenAt`. Clients call on mount and every ~20s.

## Seat assignment (Go)

1. Host → `black`
2. Next joiner → `white`
3. Room full → error `"Room is full"`

## Error cases

| Situation | Error message |
|-----------|---------------|
| Bad / missing code | `Room not found` / `Invalid room code` |
| Empty display name | `Display name required` |
| Join after start (new player) | `Game already started` |
| Join finished game | `Game already finished` |
| Capacity exceeded | `Room is full` |
| Non-host starts | `Only the host can start the game` |
| Start with \<2 players | `Need two players` |

## UX notes

- Opening `/room/:CODE` auto-calls `joinRoom` if the visitor is not seated yet (waiting rooms only).
- When status becomes `playing` or `finished`, Lobby navigates to `/play/:CODE`.
