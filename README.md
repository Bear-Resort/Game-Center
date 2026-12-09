# Bear Resort: Game Center

**小熊樂園：游戏中心**

Online multiplayer board games for Bear Resort. Create a room, share a code, play together even when you are not in the same place.

UI Chinese is Simplified; the brand name 小熊樂園 remains Traditional.

## Stack

- Frontend: React 19 + Vite + Tailwind CSS 4 + shadcn/ui
- Backend: [Convex](https://convex.dev) (realtime rooms + game state)
- UI language: English / 中文
- Visual system: aligned with [Bear-Resort/religion](https://github.com/Bear-Resort/religion)

## Quick start

```bash
pnpm install
npx convex dev          # terminal 1 — backend + codegen
pnpm dev                # terminal 2 — Vite at http://localhost:5173
```

Open two browser profiles (or one normal + one private window), create a Go room in one, join with the code in the other.

## Games

| Game | Status |
|------|--------|
| Go (围棋) | Playable (2 players) |
| Naval Strategy (军舰棋) | Coming soon |

## Documentation

Detailed docs live in [`docs/`](docs/README.md):

- [Architecture](docs/architecture.md)
- [Rooms](docs/rooms.md)
- [Guest identity](docs/guest-identity.md)
- [i18n & UI](docs/i18n-and-ui.md)
- [Go rules & API](docs/games/go.md)
- [Adding a game](docs/adding-a-game.md)
- [Local development](docs/local-dev.md)
- [Roadmap](docs/roadmap.md)
