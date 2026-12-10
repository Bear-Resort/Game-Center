import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { internal } from "./_generated/api";
import {
  internalMutation,
  mutation,
  query,
  type MutationCtx,
} from "./_generated/server";
import { unoColor } from "./schema";
import {
  buildDeck,
  canPlay,
  dealHands,
  drawAmount,
  flipStarter,
  isDrawCard,
  isReverse,
  isSkip,
  isWild,
  nextSeat,
  shuffle,
  takeFromDraw,
  type UnoColor,
  type UnoDeckMode,
  type UnoDeckSize,
} from "./unoLogic";

const OFFER_TIMEOUT_MS = 15_000;

function normalizePlayerId(playerId: string): string {
  const trimmed = playerId.trim();
  if (!trimmed || trimmed.length > 80) throw new Error("Invalid player id");
  return trimmed;
}

async function requirePlayer(
  ctx: MutationCtx,
  roomId: Id<"rooms">,
  playerId: string,
) {
  const player = await ctx.db
    .query("players")
    .withIndex("by_room_and_player", (q) =>
      q.eq("roomId", roomId).eq("playerId", playerId),
    )
    .unique();
  if (!player || player.role === "observer") {
    throw new Error("No seat assigned");
  }
  return player;
}

async function getUnoGame(ctx: MutationCtx, roomId: Id<"rooms">) {
  return await ctx.db
    .query("unoGames")
    .withIndex("by_room", (q) => q.eq("roomId", roomId))
    .unique();
}

function activeSeats(game: {
  playerIds: string[];
  eliminated: string[];
}): number[] {
  const out: number[] = [];
  for (let i = 0; i < game.playerIds.length; i++) {
    if (!game.eliminated.includes(game.playerIds[i]!)) out.push(i);
  }
  return out;
}

function nextActiveSeat(
  game: {
    playerIds: string[];
    eliminated: string[];
    direction: 1 | -1;
  },
  from: number,
  skipExtra = 0,
): number {
  const n = game.playerIds.length;
  let seat = from;
  let skips = skipExtra;
  // Always advance at least once; then extra skips for Skip card.
  for (let guard = 0; guard < n * 4; guard++) {
    seat = nextSeat(seat, game.direction, n, 0);
    if (game.eliminated.includes(game.playerIds[seat]!)) continue;
    if (skips > 0) {
      skips -= 1;
      continue;
    }
    return seat;
  }
  return from;
}

async function appendMove(
  ctx: MutationCtx,
  roomId: Id<"rooms">,
  moveIndex: number,
  entry: {
    type: "play" | "draw" | "pass" | "color" | "resign" | "win";
    playerId: string;
    card?: string;
    color?: UnoColor;
    drawCount?: number;
  },
) {
  await ctx.db.insert("unoMoves", {
    roomId,
    moveIndex,
    type: entry.type,
    playerId: entry.playerId,
    card: entry.card,
    color: entry.color,
    drawCount: entry.drawCount,
    createdAt: Date.now(),
  });
}

function syncUnoAnnounced(hands: string[][], playerIds: string[]): string[] {
  const announced: string[] = [];
  for (let i = 0; i < playerIds.length; i++) {
    if (hands[i]!.length === 1) announced.push(playerIds[i]!);
  }
  return announced;
}

export const startUno = mutation({
  args: {
    roomId: v.id("rooms"),
    playerId: v.string(),
  },
  handler: async (ctx, args) => {
    const playerId = normalizePlayerId(args.playerId);
    const room = await ctx.db.get(args.roomId);
    if (!room) throw new Error("Room not found");
    if (room.gameType !== "uno") throw new Error("Not an Uno room");
    if (room.hostPlayerId !== playerId) {
      throw new Error("Only the host can start the game");
    }
    if (room.status !== "waiting") throw new Error("Game already started");

    const maxPlayers = 4;
    const deckMode = (room.settings?.unoDeck ?? "normal") as UnoDeckMode;
    const deckSize = (room.settings?.unoDeckSize ?? 100) as UnoDeckSize;
    if (
      deckSize !== 50 &&
      deckSize !== 100 &&
      deckSize !== 200 &&
      deckSize !== "inf"
    ) {
      throw new Error("Invalid Uno deck size");
    }

    const seated = (
      await ctx.db
        .query("players")
        .withIndex("by_room", (q) => q.eq("roomId", args.roomId))
        .collect()
    )
      .filter((p) => p.role !== "observer")
      .sort((a, b) => a.joinedAt - b.joinedAt);

    if (seated.length < 2) throw new Error("Need at least two players");
    if (seated.length > maxPlayers) throw new Error("Too many players");

    const existing = await getUnoGame(ctx, args.roomId);
    if (existing) throw new Error("Game already exists");

    const deck = shuffle(buildDeck(deckMode, deckSize));
    const { hands, drawPile: afterDeal } = dealHands(deck, seated.length, 7);
    const { top, drawPile, chosenColor } = flipStarter(afterDeal);

    const playerIds = seated.map((p) => p.playerId);
    // First non-host after host if possible; else seat 0
    const hostIdx = playerIds.indexOf(room.hostPlayerId);
    let currentSeat = hostIdx >= 0 ? nextSeat(hostIdx, 1, playerIds.length) : 0;

    await ctx.db.insert("unoGames", {
      roomId: args.roomId,
      deckMode,
      deckSize,
      infiniteDraw: deckSize === "inf",
      playerIds,
      hands,
      eliminated: [],
      drawPile,
      discardPile: [top],
      direction: 1,
      currentSeat,
      phase: chosenColor ? "choosingColor" : "playing",
      chosenColor,
      pendingDraw: 0,
      pendingSkip: false,
      drewThisTurn: false,
      moveCount: 0,
      winnerPlayerId: null,
      unoAnnounced: syncUnoAnnounced(hands, playerIds),
      colorChooserSeat: chosenColor ? currentSeat : null,
      lastFx: undefined,
    });

    await ctx.db.patch(args.roomId, {
      status: "playing",
      pendingRematch: null,
      lastActiveAt: Date.now(),
    });

    return { ok: true as const };
  },
});

export const getGame = query({
  args: {
    roomId: v.id("rooms"),
    playerId: v.string(),
  },
  handler: async (ctx, args) => {
    const playerId = normalizePlayerId(args.playerId);
    const game = await ctx.db
      .query("unoGames")
      .withIndex("by_room", (q) => q.eq("roomId", args.roomId))
      .unique();
    if (!game) return null;

    const top = game.discardPile[game.discardPile.length - 1] ?? null;
    const myIndex = game.playerIds.indexOf(playerId);
    const seats = game.playerIds.map((id, i) => ({
      playerId: id,
      eliminated: game.eliminated.includes(id),
      // Fog: never reveal opponent hand size
      handCount: id === playerId ? game.hands[i]!.length : null,
      hand: id === playerId ? game.hands[i] : null,
      uno: game.unoAnnounced.includes(id),
    }));

    return {
      roomId: game.roomId,
      deckMode: game.deckMode,
      deckSize: game.deckSize ?? 100,
      infiniteDraw: !!game.infiniteDraw,
      seats,
      myIndex: myIndex >= 0 ? myIndex : null,
      top,
      drawRemaining: game.infiniteDraw ? null : game.drawPile.length,
      direction: game.direction,
      currentSeat: game.currentSeat,
      currentPlayerId: game.playerIds[game.currentSeat] ?? null,
      phase: game.phase,
      chosenColor: game.chosenColor,
      pendingDraw: game.pendingDraw,
      pendingSkip: !!game.pendingSkip,
      drewThisTurn: !!game.drewThisTurn,
      winnerPlayerId: game.winnerPlayerId,
      colorChooserSeat: game.colorChooserSeat ?? null,
      moveCount: game.moveCount,
      lastFx: game.lastFx ?? null,
      isMyTurn:
        myIndex >= 0 &&
        game.phase !== "finished" &&
        !game.eliminated.includes(playerId) &&
        (game.phase === "choosingColor"
          ? game.colorChooserSeat === myIndex
          : game.currentSeat === myIndex),
    };
  },
});

export const playCard = mutation({
  args: {
    roomId: v.id("rooms"),
    playerId: v.string(),
    cardIndex: v.number(),
  },
  handler: async (ctx, args) => {
    const playerId = normalizePlayerId(args.playerId);
    const room = await ctx.db.get(args.roomId);
    if (!room || room.status !== "playing") {
      throw new Error("Game is not in progress");
    }
    await requirePlayer(ctx, args.roomId, playerId);
    const game = await getUnoGame(ctx, args.roomId);
    if (!game) throw new Error("Game not found");
    if (game.phase === "finished") throw new Error("Game already finished");
    if (game.phase === "choosingColor") {
      throw new Error("Choose a color first");
    }
    if (game.eliminated.includes(playerId)) throw new Error("Not your turn");

    const seat = game.playerIds.indexOf(playerId);
    if (seat < 0 || seat !== game.currentSeat) throw new Error("Not your turn");

    const hand = [...game.hands[seat]!];
    if (args.cardIndex < 0 || args.cardIndex >= hand.length) {
      throw new Error("Invalid card");
    }
    const card = hand[args.cardIndex]!;
    const top = game.discardPile[game.discardPile.length - 1]!;
    if (
      !canPlay(
        card,
        top,
        game.chosenColor,
        game.pendingDraw,
        !!game.pendingSkip,
      )
    ) {
      throw new Error("Illegal play");
    }

    hand.splice(args.cardIndex, 1);
    const hands = game.hands.map((h, i) => (i === seat ? hand : [...h]));
    const discardPile = [...game.discardPile, card];
    let direction = game.direction;
    let pendingDraw = game.pendingDraw;
    let pendingSkip = !!game.pendingSkip;
    let phase: "playing" | "choosingColor" | "finished" = game.phase;
    let colorChooserSeat: number | null = null;
    let currentSeat = seat;
    let moveCount = game.moveCount + 1;

    if (isDrawCard(card)) {
      pendingDraw += drawAmount(card);
      pendingSkip = false;
    }

    if (isWild(card)) {
      phase = "choosingColor";
      colorChooserSeat = seat;
      pendingSkip = false;
    } else if (isReverse(card)) {
      pendingSkip = false;
      if (activeSeats(game).length === 2) {
        currentSeat = nextActiveSeat({ ...game, direction }, seat, 1);
      } else {
        direction = direction === 1 ? -1 : 1;
        currentSeat = nextActiveSeat({ ...game, direction }, seat, 0);
      }
    } else if (isSkip(card)) {
      // Challenged player may stack another Skip (any color) or Pass.
      pendingSkip = true;
      currentSeat = nextActiveSeat({ ...game, direction }, seat, 0);
    } else {
      // Number or draw (+2/+8/+16): next seat responds / plays
      pendingSkip = false;
      currentSeat = nextActiveSeat({ ...game, direction }, seat, 0);
    }

    const unoAnnounced = syncUnoAnnounced(hands, game.playerIds);
    let winnerPlayerId: string | null = null;
    if (hand.length === 0) {
      phase = "finished";
      winnerPlayerId = playerId;
      pendingDraw = 0;
      pendingSkip = false;
      await ctx.db.patch(args.roomId, {
        status: "finished",
        lastActiveAt: Date.now(),
      });
    }

    const now = Date.now();
    await ctx.db.patch(game._id, {
      hands,
      discardPile,
      direction,
      currentSeat: winnerPlayerId ? seat : currentSeat,
      phase: winnerPlayerId ? "finished" : phase,
      chosenColor: null,
      colorChooserSeat: isWild(card) && !winnerPlayerId ? colorChooserSeat : null,
      pendingDraw: winnerPlayerId ? 0 : pendingDraw,
      pendingSkip: winnerPlayerId ? false : pendingSkip,
      drewThisTurn: false,
      moveCount,
      winnerPlayerId,
      unoAnnounced,
      lastFx: {
        type: "play" as const,
        playerId,
        at: now,
        card,
      },
    });

    await appendMove(ctx, args.roomId, moveCount, {
      type: winnerPlayerId ? "win" : "play",
      playerId,
      card,
    });

    await ctx.db.patch(args.roomId, { lastActiveAt: Date.now() });
    return { ok: true as const, uno: hand.length === 1 };
  },
});

export const chooseColor = mutation({
  args: {
    roomId: v.id("rooms"),
    playerId: v.string(),
    color: unoColor,
  },
  handler: async (ctx, args) => {
    const playerId = normalizePlayerId(args.playerId);
    const room = await ctx.db.get(args.roomId);
    if (!room || room.status !== "playing") {
      throw new Error("Game is not in progress");
    }
    await requirePlayer(ctx, args.roomId, playerId);
    const game = await getUnoGame(ctx, args.roomId);
    if (!game) throw new Error("Game not found");
    if (game.phase !== "choosingColor") throw new Error("Not choosing color");
    const seat = game.playerIds.indexOf(playerId);
    if (seat < 0 || game.colorChooserSeat !== seat) {
      throw new Error("Not your turn");
    }

    const top = game.discardPile[game.discardPile.length - 1]!;
    let direction = game.direction;
    let currentSeat = seat;
    // After color chosen, resolve wild effects and advance
    if (top === "W+4" || isDrawCard(top)) {
      // pendingDraw already increased on play
      currentSeat = nextActiveSeat(game, seat, 0);
    } else if (top === "W") {
      currentSeat = nextActiveSeat(game, seat, 0);
    } else {
      currentSeat = nextActiveSeat(game, seat, 0);
    }

    const moveCount = game.moveCount + 1;
    await ctx.db.patch(game._id, {
      phase: "playing",
      chosenColor: args.color,
      colorChooserSeat: null,
      currentSeat,
      direction,
      moveCount,
    });
    await appendMove(ctx, args.roomId, moveCount, {
      type: "color",
      playerId,
      color: args.color,
    });
    await ctx.db.patch(args.roomId, { lastActiveAt: Date.now() });
    return { ok: true as const };
  },
});

export const drawCard = mutation({
  args: {
    roomId: v.id("rooms"),
    playerId: v.string(),
  },
  handler: async (ctx, args) => {
    const playerId = normalizePlayerId(args.playerId);
    const room = await ctx.db.get(args.roomId);
    if (!room || room.status !== "playing") {
      throw new Error("Game is not in progress");
    }
    await requirePlayer(ctx, args.roomId, playerId);
    const game = await getUnoGame(ctx, args.roomId);
    if (!game) throw new Error("Game not found");
    if (game.phase !== "playing") throw new Error("Cannot draw now");
    if (game.eliminated.includes(playerId)) throw new Error("Not your turn");

    const seat = game.playerIds.indexOf(playerId);
    if (seat < 0 || seat !== game.currentSeat) throw new Error("Not your turn");
    if (game.pendingSkip) {
      throw new Error("Must resolve skip");
    }
    if (game.pendingDraw === 0 && game.drewThisTurn) {
      throw new Error("Already drew this turn");
    }

    const payingStack = game.pendingDraw > 0;
    const count = payingStack ? game.pendingDraw : 1;
    const taken = takeFromDraw(game.drawPile, game.discardPile, count, {
      infinite: !!game.infiniteDraw,
      mode: game.deckMode,
    });
    const hand = [...game.hands[seat]!, ...taken.cards];
    const hands = game.hands.map((h, i) => (i === seat ? hand : [...h]));
    const moveCount = game.moveCount + 1;
    const unoAnnounced = syncUnoAnnounced(hands, game.playerIds);
    const now = Date.now();

    // Paying a draw stack ends the turn; a voluntary draw keeps the turn
    // so the player may still play or Pass.
    const currentSeat = payingStack
      ? nextActiveSeat(game, seat, 0)
      : seat;

    await ctx.db.patch(game._id, {
      hands,
      drawPile: taken.drawPile,
      discardPile: taken.discardPile,
      pendingDraw: 0,
      pendingSkip: false,
      drewThisTurn: payingStack ? false : true,
      currentSeat,
      moveCount,
      unoAnnounced,
      lastFx: {
        type: "draw" as const,
        playerId,
        at: now,
      },
    });
    await appendMove(ctx, args.roomId, moveCount, {
      type: "draw",
      playerId,
      drawCount: taken.cards.length,
    });
    await ctx.db.patch(args.roomId, { lastActiveAt: now });
    return { ok: true as const, drawn: taken.cards.length, keepTurn: !payingStack };
  },
});

export const passTurn = mutation({
  args: {
    roomId: v.id("rooms"),
    playerId: v.string(),
  },
  handler: async (ctx, args) => {
    const playerId = normalizePlayerId(args.playerId);
    const room = await ctx.db.get(args.roomId);
    if (!room || room.status !== "playing") {
      throw new Error("Game is not in progress");
    }
    await requirePlayer(ctx, args.roomId, playerId);
    const game = await getUnoGame(ctx, args.roomId);
    if (!game) throw new Error("Game not found");
    if (game.phase !== "playing") throw new Error("Cannot pass now");
    if (game.eliminated.includes(playerId)) throw new Error("Not your turn");

    const seat = game.playerIds.indexOf(playerId);
    if (seat < 0 || seat !== game.currentSeat) throw new Error("Not your turn");
    if (game.pendingDraw > 0) {
      throw new Error("Must resolve draw stack");
    }
    const resolvingSkip = !!game.pendingSkip;
    if (!resolvingSkip && !game.drewThisTurn) {
      throw new Error("Draw before passing");
    }

    const moveCount = game.moveCount + 1;
    const now = Date.now();
    await ctx.db.patch(game._id, {
      currentSeat: nextActiveSeat(game, seat, 0),
      pendingSkip: false,
      drewThisTurn: false,
      moveCount,
      lastFx: {
        type: "pass" as const,
        playerId,
        at: now,
      },
    });
    await appendMove(ctx, args.roomId, moveCount, {
      type: "pass",
      playerId,
    });
    await ctx.db.patch(args.roomId, { lastActiveAt: now });
    return { ok: true as const };
  },
});

export const resign = mutation({
  args: {
    roomId: v.id("rooms"),
    playerId: v.string(),
  },
  handler: async (ctx, args) => {
    const playerId = normalizePlayerId(args.playerId);
    const room = await ctx.db.get(args.roomId);
    if (!room || (room.status !== "playing" && room.status !== "finished")) {
      throw new Error("Game is not in progress");
    }
    await requirePlayer(ctx, args.roomId, playerId);
    const game = await getUnoGame(ctx, args.roomId);
    if (!game) throw new Error("Game not found");
    if (game.phase === "finished") return { ok: true as const };
    if (game.eliminated.includes(playerId)) return { ok: true as const };

    const eliminated = [...game.eliminated, playerId];
    const remaining = game.playerIds.filter((id) => !eliminated.includes(id));
    const moveCount = game.moveCount + 1;
    let patch: Record<string, unknown> = { eliminated, moveCount };

    if (remaining.length <= 1) {
      patch = {
        ...patch,
        phase: "finished",
        winnerPlayerId: remaining[0] ?? null,
        pendingDraw: 0,
        pendingSkip: false,
        colorChooserSeat: null,
      };
      await ctx.db.patch(args.roomId, {
        status: "finished",
        pendingRematch: null,
        lastActiveAt: Date.now(),
      });
      // Vacate seat so rematch is not offered after a leave/resign win.
      const leaving = await ctx.db
        .query("players")
        .withIndex("by_room_and_player", (q) =>
          q.eq("roomId", args.roomId).eq("playerId", playerId),
        )
        .unique();
      if (leaving) await ctx.db.delete(leaving._id);
    } else if (
      game.playerIds[game.currentSeat] === playerId ||
      (game.phase === "choosingColor" &&
        game.playerIds[game.colorChooserSeat ?? -1] === playerId)
    ) {
      // Pass turn / color choice
      if (game.phase === "choosingColor") {
        // Force a color and advance
        const forced: UnoColor = "R";
        const seat = game.colorChooserSeat ?? game.currentSeat;
        patch = {
          ...patch,
          phase: "playing",
          chosenColor: forced,
          colorChooserSeat: null,
          currentSeat: nextActiveSeat(
            { ...game, eliminated },
            seat,
            0,
          ),
        };
      } else {
        patch = {
          ...patch,
          currentSeat: nextActiveSeat(
            { ...game, eliminated },
            game.currentSeat,
            0,
          ),
        };
      }
    }

    await ctx.db.patch(game._id, patch);
    await appendMove(ctx, args.roomId, moveCount, {
      type: "resign",
      playerId,
    });
    await ctx.db.patch(args.roomId, { lastActiveAt: Date.now() });
    return { ok: true as const };
  },
});

async function clearUnoState(ctx: MutationCtx, roomId: Id<"rooms">) {
  const game = await getUnoGame(ctx, roomId);
  if (game) await ctx.db.delete(game._id);
  const moves = await ctx.db
    .query("unoMoves")
    .withIndex("by_room", (q) => q.eq("roomId", roomId))
    .collect();
  for (const move of moves) {
    await ctx.db.delete(move._id);
  }
}

async function returnUnoToLobby(ctx: MutationCtx, roomId: Id<"rooms">) {
  await clearUnoState(ctx, roomId);
  await ctx.db.patch(roomId, {
    status: "waiting",
    colorFlip: undefined,
    pendingRematch: null,
  });
}

async function requireFinishedUnoPlayer(
  ctx: MutationCtx,
  roomId: Id<"rooms">,
  playerId: string,
) {
  const room = await ctx.db.get(roomId);
  if (!room || room.status !== "finished") {
    throw new Error("Game is not finished");
  }
  if (room.gameType !== "uno") throw new Error("Not an Uno room");
  await requirePlayer(ctx, roomId, playerId);
  return { room };
}

export const proposeRematch = mutation({
  args: {
    roomId: v.id("rooms"),
    playerId: v.string(),
  },
  handler: async (ctx, args) => {
    const { room } = await requireFinishedUnoPlayer(
      ctx,
      args.roomId,
      args.playerId,
    );
    const seated = (
      await ctx.db
        .query("players")
        .withIndex("by_room", (q) => q.eq("roomId", args.roomId))
        .collect()
    ).filter((p) => p.role !== "observer");
    if (seated.length < 2) {
      throw new Error("Opponent left — rematch unavailable");
    }
    if (room.pendingRematch) throw new Error("Rematch already pending");
    const at = Date.now();
    await ctx.db.patch(room._id, {
      pendingRematch: { byPlayerId: args.playerId, at },
    });
    await ctx.scheduler.runAfter(
      OFFER_TIMEOUT_MS,
      internal.uno.autoRejectRematch,
      { roomId: room._id, offerAt: at },
    );
    return { ok: true as const, at };
  },
});

export const cancelRematch = mutation({
  args: {
    roomId: v.id("rooms"),
    playerId: v.string(),
  },
  handler: async (ctx, args) => {
    const { room } = await requireFinishedUnoPlayer(
      ctx,
      args.roomId,
      args.playerId,
    );
    if (!room.pendingRematch) return { ok: true as const };
    if (room.pendingRematch.byPlayerId !== args.playerId) {
      throw new Error("Only the proposer can cancel");
    }
    await ctx.db.patch(room._id, { pendingRematch: null });
    return { ok: true as const };
  },
});

export const respondToRematch = mutation({
  args: {
    roomId: v.id("rooms"),
    playerId: v.string(),
    accept: v.boolean(),
  },
  handler: async (ctx, args) => {
    const { room } = await requireFinishedUnoPlayer(
      ctx,
      args.roomId,
      args.playerId,
    );
    const offer = room.pendingRematch;
    if (!offer) throw new Error("No pending rematch");
    if (offer.byPlayerId === args.playerId) {
      throw new Error("Cannot respond to your own rematch");
    }
    if (!args.accept) {
      await ctx.db.patch(room._id, { pendingRematch: null });
      return { ok: true as const, accepted: false as const };
    }
    await returnUnoToLobby(ctx, room._id);
    return { ok: true as const, accepted: true as const };
  },
});

export const autoRejectRematch = internalMutation({
  args: {
    roomId: v.id("rooms"),
    offerAt: v.number(),
  },
  handler: async (ctx, args) => {
    const room = await ctx.db.get(args.roomId);
    if (!room || room.status !== "finished") return;
    const offer = room.pendingRematch;
    if (!offer || offer.at !== args.offerAt) return;
    await ctx.db.patch(room._id, { pendingRematch: null });
  },
});
