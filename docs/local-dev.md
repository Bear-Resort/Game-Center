# Local development

## Prerequisites

- Node.js 20+
- pnpm
- Convex account (CLI will use the signed-in team)

## Install

```bash
pnpm install
```

## Backend

```bash
npx convex dev
```

This:

1. Links / uses the project deployment
2. Writes `.env.local` with `VITE_CONVEX_URL` (and related vars)
3. Regenerates `convex/_generated/`
4. Watches and pushes function changes

`.env.local` is gitignored. Do not commit deployment credentials.

## Frontend

In a second terminal:

```bash
pnpm dev
```

Open http://localhost:5173

Useful scripts from `package.json`:

| Script | Purpose |
|--------|---------|
| `pnpm dev` | Vite SPA |
| `pnpm dev:backend` | `convex dev` |
| `pnpm build` | `tsc -b` + production bundle |
| `pnpm lint` | oxlint |

## Two-browser multiplayer smoke test

1. Start Convex + Vite.
2. Window A (normal): set a nickname → Create Go room (try 9×9 for speed) → note the code.
3. Window B (private/incognito): set a different nickname → Join with the code.
4. Window A: Start game.
5. Place stones alternately; verify captures, illegal suicide/ko messages, pass, resign.
6. Refresh both windows mid-game — same `playerId` should rejoin seats and board state.

## Troubleshooting

| Symptom | Fix |
|---------|-----|
| `VITE_CONVEX_URL is missing` | Run `npx convex dev` so `.env.local` is written; restart Vite |
| Room not found | Codes are 6 chars, case-insensitive; confirm deployment matches `.env.local` |
| Type errors on `api.*` | Ensure codegen ran (`convex/_generated` present) |
| Styles missing | Confirm `@tailwindcss/vite` in `vite.config.ts` and `src/index.css` imports |
| Path alias `@/` fails | `vite.config.ts` alias + `tsconfig.app.json` `paths` |

## Typecheck / push verify

```bash
pnpm exec tsc -b
npx convex dev --once
```
