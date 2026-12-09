# Architecture

## Goal

A multiplayer game hub where two (or more) people create/join a **room** and play a board game in realtime, even when they are not co-located.

## Stack

| Layer | Choice |
|-------|--------|
| SPA | React 19 + Vite |
| Styling | Tailwind CSS 4 + shadcn (new-york) |
| State (UI) | nanostores (`$language`, `$theme`, router) |
| Backend | Convex (schema, queries, mutations, live subscriptions) |
| Auth (MVP) | Guest identity in `localStorage` — see [guest-identity.md](./guest-identity.md) |

## High-level flow

```mermaid
flowchart LR
  subgraph client [React SPA]
    Hub[Hub]
    Lobby[Lobby]
    GoUI[Go board]
  end
  subgraph convex [Convex]
    Rooms[rooms + players]
    GoState[goGames + goMoves]
  end
  Hub -->|createRoom / joinRoom| Rooms
  Lobby -->|getRoomByCode subscribe| Rooms
  Lobby -->|startGoGame| GoState
  GoUI -->|playMove / pass / resign| GoState
  GoState -->|getGame subscribe| GoUI
```

1. Player A creates a room → gets a 6-character `code`.
2. Player B joins with that code → seats fill.
3. Host starts the game → room `status` becomes `playing`, game-specific state is created.
4. Both clients subscribe to room + game documents; mutations update the shared board.

## Folder layout

```text
convex/
  schema.ts          # tables + indexes
  rooms.ts           # create / join / presence / getRoomByCode
  go.ts              # Go mutations + getGame
  goLogic.ts         # pure Go rules (server-side)
  _generated/        # Convex codegen (do not edit)
src/
  components/        # TopBar + shadcn ui/
  games/go/          # GoBoard UI
  pages/             # Hub, Lobby, Play
  lib/               # guest, i18n, router, theme
docs/                # this documentation set
```

## Frontend routing

[`src/lib/router.ts`](../src/lib/router.ts) uses `@nanostores/router`:

| Route | Path | Page |
|-------|------|------|
| `home` | `/` | Hub — pick game, create/join |
| `room` | `/room/:code` | Lobby — seats, start |
| `play` | `/play/:code` | Active / finished game |

## Extensibility

Rooms are **game-agnostic**. Each game adds:

- a `gameType` literal in `convex/schema.ts`
- a Convex module (`convex/<game>.ts` + optional pure logic file)
- a frontend folder `src/games/<game>/`
- hub card + route wiring in Play
- a doc under `docs/games/`

See [adding-a-game.md](./adding-a-game.md).

## Trust boundary

All legality checks for moves run on the **server** (Convex mutations). The client may hide illegal clicks for UX, but the board string in `goGames` is authoritative.
