import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { internal } from "./_generated/api";
import {
  internalMutation,
  mutation,
  query,
  type MutationCtx,
} from "./_generated/server";
import { bankTurnTime } from "./goClocks";
import {
  emptyBoard,
  opponent,
  scoreChinese,
  tryPlay,
  type Color,
} from "./goLogic";

const DEFAULT_KOMI = 7.5;
export const OFFER_TIMEOUT_MS = 15_000;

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
  if (!player) throw new Error("Not a player in this room");
  return player;
}

function sideToColor(side: "black" | "white" | undefined): Color | null {
  if (side === "black") return "B";
  if (side === "white") return "W";
  return null;
}

export const getGame = query({
  args: { roomId: v.id("rooms") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("goGames")
      .withIndex("by_room", (q) => q.eq("roomId", args.roomId))
      .unique();
  },
});

export const startGoGame = mutation({
  args: {
    roomId: v.id("rooms"),
    playerId: v.string(),
  },
  handler: async (ctx, args) => {
    const room = await ctx.db.get(args.roomId);
    if (!room) throw new Error("Room not found");
    if (room.gameType !== "go") throw new Error("Not a Go room");
    if (room.hostPlayerId !== args.playerId) {
      throw new Error("Only the host can start the game");
    }
    if (room.status !== "waiting") throw new Error("Game already started");

    const players = (
      await ctx.db
        .query("players")
        .withIndex("by_room", (q) => q.eq("roomId", args.roomId))
        .collect()
    )
      .filter((p) => p.role !== "observer")
      .sort((a, b) => a.joinedAt - b.joinedAt);
    if (players.length < 2) throw new Error("Need two players");

    const existing = await ctx.db
      .query("goGames")
      .withIndex("by_room", (q) => q.eq("roomId", args.roomId))
      .unique();
    if (existing) throw new Error("Game already exists");

    const host = players.find((p) => p.playerId === room.hostPlayerId);
    const guest = players.find((p) => p.playerId !== room.hostPlayerId);
    if (!host || !guest) throw new Error("Need host and opponent");

    const assign = room.settings?.colorAssign ?? "host_black";
    let hostIsBlack = true;
    let wasRandom = false;
    if (assign === "host_white") {
      hostIsBlack = false;
    } else if (assign === "random") {
      wasRandom = true;
      hostIsBlack = Date.now() % 2 === 0;
    }

    const blackPlayer = hostIsBlack ? host : guest;
    const whitePlayer = hostIsBlack ? guest : host;

    await ctx.db.patch(host._id, {
      side: hostIsBlack ? "black" : "white",
    });
    await ctx.db.patch(guest._id, {
      side: hostIsBlack ? "white" : "black",
    });

    const boardSize = room.settings?.boardSize ?? 19;
    const now = Date.now();
    await ctx.db.insert("goGames", {
      roomId: args.roomId,
      boardSize,
      board: emptyBoard(boardSize),
      nextColor: "B",
      blackCaptures: 0,
      whiteCaptures: 0,
      koPoint: null,
      passCount: 0,
      moveCount: 0,
      winner: null,
      endReason: null,
      blackClockMs: 0,
      whiteClockMs: 0,
      turnStartedAt: now,
    });
    await ctx.db.patch(args.roomId, {
      status: "playing",
      colorFlip: wasRandom
        ? {
            blackPlayerId: blackPlayer.playerId,
            revealedAt: Date.now(),
          }
        : undefined,
    });
    return {
      ok: true as const,
      wasRandom,
      blackPlayerId: blackPlayer.playerId,
      whitePlayerId: whitePlayer.playerId,
    };
  },
});

export const playMove = mutation({
  args: {
    roomId: v.id("rooms"),
    playerId: v.string(),
    x: v.number(),
    y: v.number(),
  },
  handler: async (ctx, args) => {
    const room = await ctx.db.get(args.roomId);
    if (!room || room.status !== "playing") {
      throw new Error("Game is not in progress");
    }
    const player = await requirePlayer(ctx, args.roomId, args.playerId);
    const color = sideToColor(player.side);
    if (!color) throw new Error("No seat assigned");

    const game = await ctx.db
      .query("goGames")
      .withIndex("by_room", (q) => q.eq("roomId", args.roomId))
      .unique();
    if (!game) throw new Error("Game not found");
    if (game.winner) throw new Error("Game already finished");
    if (game.nextColor !== color) throw new Error("Not your turn");

    const result = tryPlay(
      game.board,
      game.boardSize,
      args.x,
      args.y,
      color,
      game.koPoint,
    );
    if (!result.ok) throw new Error(result.error);

    const blackCaptures =
      color === "B"
        ? game.blackCaptures + result.captured
        : game.blackCaptures;
    const whiteCaptures =
      color === "W"
        ? game.whiteCaptures + result.captured
        : game.whiteCaptures;

    const moveCount = game.moveCount + 1;
    const clocks = bankTurnTime(game);
    await ctx.db.patch(game._id, {
      board: result.board,
      nextColor: opponent(color),
      blackCaptures,
      whiteCaptures,
      koPoint: result.koPoint,
      passCount: 0,
      moveCount,
      pendingOffer: null,
      ...clocks,
    });

    await ctx.db.insert("goMoves", {
      roomId: args.roomId,
      moveIndex: moveCount,
      color,
      x: args.x,
      y: args.y,
      isPass: false,
      isResign: false,
      createdAt: Date.now(),
    });

    return { ok: true as const, captured: result.captured };
  },
});

export const pass = mutation({
  args: {
    roomId: v.id("rooms"),
    playerId: v.string(),
  },
  handler: async (ctx, args) => {
    const room = await ctx.db.get(args.roomId);
    if (!room || room.status !== "playing") {
      throw new Error("Game is not in progress");
    }
    const player = await requirePlayer(ctx, args.roomId, args.playerId);
    const color = sideToColor(player.side);
    if (!color) throw new Error("No seat assigned");

    const game = await ctx.db
      .query("goGames")
      .withIndex("by_room", (q) => q.eq("roomId", args.roomId))
      .unique();
    if (!game) throw new Error("Game not found");
    if (game.winner) throw new Error("Game already finished");
    if (game.nextColor !== color) throw new Error("Not your turn");

    const passCount = game.passCount + 1;
    const moveCount = game.moveCount + 1;
    const clocks = bankTurnTime(game);

    if (passCount >= 2) {
      const scored = scoreChinese(game.board, game.boardSize, DEFAULT_KOMI);
      const winner = scored.winner === "draw" ? null : scored.winner;

      await ctx.db.patch(game._id, {
        passCount,
        moveCount,
        koPoint: null,
        nextColor: opponent(color),
        winner,
        endReason: "double_pass",
        blackScore: scored.blackScore,
        whiteScore: scored.whiteScore,
        blackTerritory: scored.blackTerritory,
        whiteTerritory: scored.whiteTerritory,
        komi: scored.komi,
        pendingOffer: null,
        ...clocks,
      });
      await ctx.db.patch(args.roomId, { status: "finished" });
    } else {
      await ctx.db.patch(game._id, {
        passCount,
        moveCount,
        koPoint: null,
        nextColor: opponent(color),
        pendingOffer: null,
        ...clocks,
      });
    }

    await ctx.db.insert("goMoves", {
      roomId: args.roomId,
      moveIndex: moveCount,
      color,
      x: null,
      y: null,
      isPass: true,
      isResign: false,
      createdAt: Date.now(),
    });

    return { ok: true as const, ended: passCount >= 2 };
  },
});

export const resign = mutation({
  args: {
    roomId: v.id("rooms"),
    playerId: v.string(),
  },
  handler: async (ctx, args) => {
    const room = await ctx.db.get(args.roomId);
    if (!room || room.status !== "playing") {
      throw new Error("Game is not in progress");
    }
    const player = await requirePlayer(ctx, args.roomId, args.playerId);
    const color = sideToColor(player.side);
    if (!color) throw new Error("No seat assigned");

    const game = await ctx.db
      .query("goGames")
      .withIndex("by_room", (q) => q.eq("roomId", args.roomId))
      .unique();
    if (!game) throw new Error("Game not found");
    if (game.winner) throw new Error("Game already finished");

    const winner = opponent(color);
    const moveCount = game.moveCount + 1;
    const clocks = bankTurnTime(game);

    await ctx.db.patch(game._id, {
      winner,
      endReason: "resign",
      moveCount,
      koPoint: null,
      pendingOffer: null,
      ...clocks,
    });
    await ctx.db.patch(args.roomId, {
      status: "finished",
      pendingRematch: null,
    });
    const leaving = await ctx.db
      .query("players")
      .withIndex("by_room_and_player", (q) =>
        q.eq("roomId", args.roomId).eq("playerId", args.playerId),
      )
      .unique();
    if (leaving) await ctx.db.delete(leaving._id);

    await ctx.db.insert("goMoves", {
      roomId: args.roomId,
      moveIndex: moveCount,
      color,
      x: null,
      y: null,
      isPass: false,
      isResign: true,
      createdAt: Date.now(),
    });

    return { ok: true as const, winner };
  },
});

async function requireActiveSeatedGame(
  ctx: MutationCtx,
  roomId: Id<"rooms">,
  playerId: string,
) {
  const room = await ctx.db.get(roomId);
  if (!room || room.status !== "playing") {
    throw new Error("Game is not in progress");
  }
  const player = await requirePlayer(ctx, roomId, playerId);
  if (!sideToColor(player.side)) throw new Error("No seat assigned");

  const game = await ctx.db
    .query("goGames")
    .withIndex("by_room", (q) => q.eq("roomId", roomId))
    .unique();
  if (!game) throw new Error("Game not found");
  if (game.endReason) {
    throw new Error("Game already finished");
  }
  return { room, player, game };
}

function applyChineseScore(board: string, boardSize: number) {
  return scoreChinese(board, boardSize, DEFAULT_KOMI);
}

async function finalizeAcceptedOffer(
  ctx: MutationCtx,
  roomId: Id<"rooms">,
  gameId: Id<"goGames">,
  offerType: "score" | "draw",
  board: string,
  boardSize: number,
  clocks: ReturnType<typeof bankTurnTime>,
) {
  if (offerType === "draw") {
    await ctx.db.patch(gameId, {
      winner: null,
      endReason: "draw",
      koPoint: null,
      pendingOffer: null,
      ...clocks,
    });
    await ctx.db.patch(roomId, { status: "finished" });
    return { endReason: "draw" as const, winner: null as Color | null };
  }

  const scored = applyChineseScore(board, boardSize);
  const winner = scored.winner === "draw" ? null : scored.winner;
  await ctx.db.patch(gameId, {
    winner,
    endReason: "scored",
    koPoint: null,
    pendingOffer: null,
    blackScore: scored.blackScore,
    whiteScore: scored.whiteScore,
    blackTerritory: scored.blackTerritory,
    whiteTerritory: scored.whiteTerritory,
    komi: scored.komi,
    ...clocks,
  });
  await ctx.db.patch(roomId, { status: "finished" });
  return {
    endReason: "scored" as const,
    winner,
    blackScore: scored.blackScore,
    whiteScore: scored.whiteScore,
  };
}

async function createOffer(
  ctx: MutationCtx,
  roomId: Id<"rooms">,
  playerId: string,
  type: "score" | "draw",
) {
  const { game } = await requireActiveSeatedGame(ctx, roomId, playerId);
  if (game.pendingOffer) {
    throw new Error("Offer already pending");
  }
  const at = Date.now();
  await ctx.db.patch(game._id, {
    pendingOffer: { type, byPlayerId: playerId, at },
  });
  await ctx.scheduler.runAfter(OFFER_TIMEOUT_MS, internal.go.autoAcceptOffer, {
    gameId: game._id,
    roomId,
    offerAt: at,
  });
  return { ok: true as const, at };
}

/** Propose ending with Chinese scoring — opponent must accept within 15s or auto-accept. */
export const proposeScore = mutation({
  args: {
    roomId: v.id("rooms"),
    playerId: v.string(),
  },
  handler: async (ctx, args) => createOffer(ctx, args.roomId, args.playerId, "score"),
});

/** Propose a draw (和棋) — opponent must accept within 15s or auto-accept. */
export const proposeDraw = mutation({
  args: {
    roomId: v.id("rooms"),
    playerId: v.string(),
  },
  handler: async (ctx, args) => createOffer(ctx, args.roomId, args.playerId, "draw"),
});

export const cancelOffer = mutation({
  args: {
    roomId: v.id("rooms"),
    playerId: v.string(),
  },
  handler: async (ctx, args) => {
    const { game } = await requireActiveSeatedGame(
      ctx,
      args.roomId,
      args.playerId,
    );
    if (!game.pendingOffer) return { ok: true as const };
    if (game.pendingOffer.byPlayerId !== args.playerId) {
      throw new Error("Only the proposer can cancel");
    }
    await ctx.db.patch(game._id, { pendingOffer: null });
    return { ok: true as const };
  },
});

export const respondToOffer = mutation({
  args: {
    roomId: v.id("rooms"),
    playerId: v.string(),
    accept: v.boolean(),
  },
  handler: async (ctx, args) => {
    const { room, game } = await requireActiveSeatedGame(
      ctx,
      args.roomId,
      args.playerId,
    );
    const offer = game.pendingOffer;
    if (!offer) throw new Error("No pending offer");
    if (offer.byPlayerId === args.playerId) {
      throw new Error("Cannot respond to your own offer");
    }

    if (!args.accept) {
      await ctx.db.patch(game._id, { pendingOffer: null });
      return { ok: true as const, accepted: false as const };
    }

    const clocks = bankTurnTime(game);
    const result = await finalizeAcceptedOffer(
      ctx,
      room._id,
      game._id,
      offer.type,
      game.board,
      game.boardSize,
      clocks,
    );
    return { ok: true as const, accepted: true as const, ...result };
  },
});

/** Auto-accept if the offer is still pending after the timeout. */
export const autoAcceptOffer = internalMutation({
  args: {
    gameId: v.id("goGames"),
    roomId: v.id("rooms"),
    offerAt: v.number(),
  },
  handler: async (ctx, args) => {
    const game = await ctx.db.get(args.gameId);
    const room = await ctx.db.get(args.roomId);
    if (!game || !room) return;
    if (room.status !== "playing" || game.endReason) return;
    const offer = game.pendingOffer;
    if (!offer || offer.at !== args.offerAt) return;

    const clocks = bankTurnTime(game);
    await finalizeAcceptedOffer(
      ctx,
      room._id,
      game._id,
      offer.type,
      game.board,
      game.boardSize,
      clocks,
    );
  },
});

async function requireFinishedSeatedPlayer(
  ctx: MutationCtx,
  roomId: Id<"rooms">,
  playerId: string,
) {
  const room = await ctx.db.get(roomId);
  if (!room || room.status !== "finished") {
    throw new Error("Game is not finished");
  }
  const player = await requirePlayer(ctx, roomId, playerId);
  if (!sideToColor(player.side)) throw new Error("No seat assigned");
  return { room, player };
}

/** Wipe finished game state and return both players to the lobby. */
async function returnToLobby(ctx: MutationCtx, roomId: Id<"rooms">) {
  const game = await ctx.db
    .query("goGames")
    .withIndex("by_room", (q) => q.eq("roomId", roomId))
    .unique();
  if (game) {
    await ctx.db.delete(game._id);
  }

  const moves = await ctx.db
    .query("goMoves")
    .withIndex("by_room", (q) => q.eq("roomId", roomId))
    .collect();
  for (const move of moves) {
    await ctx.db.delete(move._id);
  }

  const players = await ctx.db
    .query("players")
    .withIndex("by_room", (q) => q.eq("roomId", roomId))
    .collect();
  for (const player of players) {
    await ctx.db.patch(player._id, { side: undefined });
  }

  await ctx.db.patch(roomId, {
    status: "waiting",
    colorFlip: undefined,
    pendingRematch: null,
  });
}

/** Propose playing again — opponent must accept within 15s or the request is auto-rejected. */
export const proposeRematch = mutation({
  args: {
    roomId: v.id("rooms"),
    playerId: v.string(),
  },
  handler: async (ctx, args) => {
    const { room } = await requireFinishedSeatedPlayer(
      ctx,
      args.roomId,
      args.playerId,
    );
    const game = await ctx.db
      .query("goGames")
      .withIndex("by_room", (q) => q.eq("roomId", args.roomId))
      .unique();
    if (game?.endReason === "resign") {
      throw new Error("Opponent left — rematch unavailable");
    }
    const seated = (
      await ctx.db
        .query("players")
        .withIndex("by_room", (q) => q.eq("roomId", args.roomId))
        .collect()
    ).filter((p) => p.role !== "observer");
    if (seated.length < 2) {
      throw new Error("Opponent left — rematch unavailable");
    }
    if (room.pendingRematch) {
      throw new Error("Rematch already pending");
    }
    const at = Date.now();
    await ctx.db.patch(room._id, {
      pendingRematch: { byPlayerId: args.playerId, at },
    });
    await ctx.scheduler.runAfter(
      OFFER_TIMEOUT_MS,
      internal.go.autoRejectRematch,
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
    const { room } = await requireFinishedSeatedPlayer(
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
    const { room } = await requireFinishedSeatedPlayer(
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

    await returnToLobby(ctx, room._id);
    return { ok: true as const, accepted: true as const };
  },
});

/** Auto-reject rematch if still pending after the timeout. */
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
