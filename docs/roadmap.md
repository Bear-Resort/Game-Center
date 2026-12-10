# Roadmap

Deferred beyond the current MVP.

## Auth and identity

- OAuth / Convex Auth
- Replace trusted guest `playerId` with authenticated users
- Profile display names tied to accounts

## Games

- **糖豆游戏** — dual bags, drag arrange/remove, empty-sequence win; see [games/tangdou.md](./games/tangdou.md)
- **Uno Pro** — 2–4p Normal/Hard decks, stackable draws, fog + auto-UNO; see [games/uno.md](./games/uno.md)
- **军舰棋** — full rules engine, hidden info, multi-seat if needed
- Additional Bear Resort titles as modules (see [adding-a-game.md](./adding-a-game.md))

## Go improvements

- Territory scoring (Chinese and/or Japanese) + dead stone marking
- Komi
- Superko
- Clocks / byo-yomi
- SGF export / move history UI
- Undo with mutual consent

## Platform

- Public lobby / matchmaking (not only private codes)
- First-class spectators + optional chat
- Presence cleanup cron for abandoned rooms
- Rankings / ELO
- Mobile polish / PWA
- Hosted production deploy (GitHub Pages + Convex prod, or similar)

## Ops

- Automated e2e multiplayer tests
- Rate limiting / abuse controls once public
