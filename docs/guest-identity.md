# Guest identity

OAuth is **out of scope for MVP**. Players are identified by a client-generated id stored in the browser.

## What is stored

| Key | Storage | Purpose |
|-----|---------|---------|
| `bear-game-center-player-id` | `localStorage` | Stable UUID for this browser profile |
| `bear-game-center-display-name` | `localStorage` | Nickname shown in lobby / seats |

Helpers live in [`src/lib/guest.ts`](../src/lib/guest.ts).

## How it is used

Every mutation that affects a room or game takes `playerId` (and usually `displayName` on join/create):

```ts
createRoom({ gameType, displayName, playerId, boardSize })
joinRoom({ code, displayName, playerId })
playMove({ roomId, playerId, x, y })
```

The server trusts the string `playerId` for turn and seat checks. It does **not** cryptographically verify the caller.

## Security limits (today)

- Anyone who learns another player's `playerId` could impersonate them for that room.
- Clearing site data creates a new guest; old seat is orphaned until room ends.
- No ban / rate limit beyond Convex defaults.

This is acceptable for friends sharing a room code; **not** for ranked / public matchmaking.

## Planned OAuth migration

When auth lands (Convex Auth or similar):

1. Map authenticated `userId` → seat ownership.
2. Keep `displayName` as a profile field (editable).
3. Migrate or abandon anonymous `playerId` rooms.
4. Stop accepting bare `playerId` as sole authority; require auth identity on mutations.

Until then, treat guest ids as a temporary trust model. See [roadmap.md](./roadmap.md).
