# Adding a game

Use this checklist when plugging in a new title (examples: [糖豆游戏](./games/tangdou.md), [Uno Pro](./games/uno.md), 军舰棋).

## 1. Register the type

In [`convex/schema.ts`](../convex/schema.ts):

```ts
export const gameType = v.union(
  v.literal("go"),
  v.literal("junjianqi"),
  v.literal("yourgame"), // add
);
```

Decide capacity in `maxSeats()` inside [`convex/rooms.ts`](../convex/rooms.ts) and any seat/side fields on `players` (or a dedicated seats table).

## 2. Convex module

Create `convex/yourgame.ts` (+ optional `yourgameLogic.ts` for pure rules):

- Table(s) for live state + optional move log
- `start…` mutation (host gates, set room `playing`)
- Move mutations that **validate on the server**
- `get…` query indexed by `roomId`

Push with `npx convex dev`.

## 3. Frontend module

```text
src/games/yourgame/
  Board.tsx
  …
```

Wire [`src/pages/Play.tsx`](../src/pages/Play.tsx) (or a dedicated page) to branch on `room.gameType`.

## 4. Hub card

In [`src/pages/Hub.tsx`](../src/pages/Hub.tsx):

- Add create/join entry (or enable the Coming soon card)
- Pass any create-time settings into `createRoom`

## 5. i18n

Add keys in [`src/lib/i18n.ts`](../src/lib/i18n.ts) for name, description, and in-game chrome (en + zh).

## 6. Documentation

Add `docs/games/yourgame.md` covering:

- Player count / seats
- Rules implemented vs deferred
- Schema + mutation API
- Board/state encoding

Update [roadmap.md](./roadmap.md) and this index if needed.

## Design rules

- Keep room create/join generic — do not fork a second lobby system.
- Prefer append-only move logs for debugging.
- Never trust client board/state blobs for legality.
- Keep UI tokens from [i18n-and-ui.md](./i18n-and-ui.md); avoid inventing a new palette.
