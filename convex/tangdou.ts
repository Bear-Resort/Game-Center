import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import { internal } from "./_generated/api";
import {
  internalMutation,
  mutation,
  query,
  type MutationCtx,
} from "./_generated/server";
import { tangdouColor } from "./schema";
import {
  applyPick,
  clearMarkedSlot,
  generateBag,
  isBagSize,
  isTangdouColor,
  validateArrangement,
  type TangdouColor,
} from "./tangdouLogic";

const OFFER_TIMEOUT_MS = 15_000;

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

function requireSeats<T extends { seats?: unknown }>(
  game: T,
): T & {
  seats: NonNullable<T["seats"]>;
} {
  if (!game.seats || !Array.isArray(game.seats) || game.seats.length < 2) {
    throw new Error("Game needs a rematch (legacy state)");
  }
  return game as T & { seats: NonNullable<T["seats"]> };
}

export const getGame = query({
  args: {
    roomId: v.id("rooms"),
    /** When set, opponent bag order is hidden (fog of war). */
    playerId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const game = await ctx.db
      .query("tangdouGames")
      .withIndex("by_room", (q) => q.eq("roomId", args.roomId))
      .unique();
    if (!game || !args.playerId) return game;
    return {
      ...game,
      seats: game.seats.map((s) =>
        s.playerId === args.playerId
          ? s
          : {
              ...s,
              bag: "",
              generated: "",
              initialBag: "",
            },
      ),
    };
  },
});

export const startTangdou = mutation({
  args: {
    roomId: v.id("rooms"),
    playerId: v.string(),
  },
  handler: async (ctx, args) => {
    const room = await ctx.db.get(args.roomId);
    if (!room) throw new Error("Room not found");
    if (room.gameType !== "tangdou") throw new Error("Not a Tangdou room");
    if (room.hostPlayerId !== args.playerId) {
      throw new Error("Only the host can start the game");
    }
    if (room.status !== "waiting") throw new Error("Game already started");

    const players = (
      await ctx.db
        .query("players")
        .withIndex("by_room", (q) => q.eq("roomId", args.roomId))
        .collect()
    ).filter((p) => p.role !== "observer");
    if (players.length < 2) throw new Error("Need two players");

    const existing = await ctx.db
      .query("tangdouGames")
      .withIndex("by_room", (q) => q.eq("roomId", args.roomId))
      .unique();
    if (existing) throw new Error("Game already exists");

    const bagSize = room.settings?.bagSize ?? 10;
    if (!isBagSize(bagSize)) throw new Error("Bag size must be 10, 15, or 20");

    const host = players.find((p) => p.playerId === room.hostPlayerId);
    const guest = players.find((p) => p.playerId !== room.hostPlayerId);
    if (!host || !guest) throw new Error("Need two players");

    const seats = [
      {
        playerId: host.playerId,
        generated: generateBag(bagSize),
        bag: "",
        initialBag: "",
        arranged: false,
      },
      {
        playerId: guest.playerId,
        generated: generateBag(bagSize),
        bag: "",
        initialBag: "",
        arranged: false,
      },
    ];

    await ctx.db.insert("tangdouGames", {
      roomId: args.roomId,
      bagSize,
      seats,
      phase: "arrange",
      pickerPlayerId: null,
      moveCount: 0,
      winnerPlayerId: null,
      endReason: null,
    });
    await ctx.db.patch(args.roomId, { status: "playing" });
    return { ok: true as const };
  },
});

export const arrangeBag = mutation({
  args: {
    roomId: v.id("rooms"),
    playerId: v.string(),
    bag: v.string(),
  },
  handler: async (ctx, args) => {
    const room = await ctx.db.get(args.roomId);
    if (!room || room.status !== "playing") {
      throw new Error("Game is not in progress");
    }
    if (room.gameType !== "tangdou") throw new Error("Not a Tangdou room");

    const game = await ctx.db
      .query("tangdouGames")
      .withIndex("by_room", (q) => q.eq("roomId", args.roomId))
      .unique();
    if (!game) throw new Error("Game not found");
    if (game.phase !== "arrange") throw new Error("Arrange phase is over");
    const live = requireSeats(game);

    const seatIdx = live.seats.findIndex((s) => s.playerId === args.playerId);
    if (seatIdx < 0) throw new Error("Not a player in this game");
    const seat = live.seats[seatIdx]!;
    if (seat.arranged) throw new Error("Already arranged");

    const check = validateArrangement(args.bag, seat.generated);
    if (!check.ok) throw new Error(check.error);

    const seats = live.seats.map((s, i) =>
      i === seatIdx
        ? {
            ...s,
            bag: args.bag,
            initialBag: args.bag,
            arranged: true,
          }
        : s,
    );
    const allArranged = seats.every((s) => s.arranged);
    const guest = seats.find((s) => s.playerId !== room.hostPlayerId);

    await ctx.db.patch(game._id, {
      seats,
      ...(allArranged
        ? {
            phase: "playing" as const,
            pickerPlayerId: guest?.playerId ?? args.playerId,
          }
        : {}),
    });
    return {
      ok: true as const,
      allArranged,
      pickerPlayerId: allArranged
        ? (guest?.playerId ?? args.playerId)
        : null,
    };
  },
});

export const pickColor = mutation({
  args: {
    roomId: v.id("rooms"),
    playerId: v.string(),
    color: tangdouColor,
  },
  handler: async (ctx, args) => {
    const room = await ctx.db.get(args.roomId);
    if (!room || room.status !== "playing") {
      throw new Error("Game is not in progress");
    }
    await requirePlayer(ctx, args.roomId, args.playerId);

    const game = await ctx.db
      .query("tangdouGames")
      .withIndex("by_room", (q) => q.eq("roomId", args.roomId))
      .unique();
    if (!game) throw new Error("Game not found");
    if (game.phase !== "playing") throw new Error("Game is not in play phase");
    if (game.pickerPlayerId !== args.playerId) {
      throw new Error("Not your turn");
    }

    const live = requireSeats(game);
    const target = live.seats.find((s) => s.playerId !== args.playerId);
    if (!target) throw new Error("Need two players");

    const result = applyPick(
      target.bag,
      target.initialBag,
      args.color as TangdouColor,
    );

    // Miss is allowed: no reveal, turn passes to opponent
    if (!result.ok) {
      await ctx.db.patch(game._id, {
        phase: "playing",
        pickerPlayerId: target.playerId,
        pendingRemoval: undefined,
        shake: undefined,
      });
      return {
        ok: true as const,
        miss: true as const,
        nextPicker: target.playerId,
      };
    }

    await ctx.db.patch(game._id, {
      phase: "removing",
      pickerPlayerId: null,
      pendingRemoval: {
        targetPlayerId: target.playerId,
        pickedColor: args.color,
        pickerPlayerId: args.playerId,
        marked: result.removed,
        remainingMarked: result.removed,
        bagAfter: result.remaining,
        clearedIndices: [],
      },
      shake: undefined,
    });
    return {
      ok: true as const,
      miss: false as const,
      marked: result.removed,
      targetPlayerId: target.playerId,
    };
  },
});

export const discardCandies = mutation({
  args: {
    roomId: v.id("rooms"),
    playerId: v.string(),
    colors: v.array(tangdouColor),
    /** 0–1 intensity for opponent screen shake */
    intensity: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const room = await ctx.db.get(args.roomId);
    if (!room || room.status !== "playing") {
      throw new Error("Game is not in progress");
    }
    await requirePlayer(ctx, args.roomId, args.playerId);

    const game = await ctx.db
      .query("tangdouGames")
      .withIndex("by_room", (q) => q.eq("roomId", args.roomId))
      .unique();
    if (!game) throw new Error("Game not found");
    if (game.phase !== "removing") throw new Error("Not in removal phase");
    const pending = game.pendingRemoval;
    if (!pending) throw new Error("Nothing to remove");
    if (pending.targetPlayerId !== args.playerId) {
      throw new Error("Only the bag owner removes marked candies");
    }
    if (args.colors.length === 0) throw new Error("Select candies to remove");

    const live = requireSeats(game);
    const bag = live.seats.find((s) => s.playerId === args.playerId)?.bag ?? "";
    let remainingMarked = pending.remainingMarked;
    let clearedIndices = [...(pending.clearedIndices ?? [])];
    for (const color of args.colors) {
      if (!isTangdouColor(color)) throw new Error("Invalid candy color");
      const next = clearMarkedSlot(
        bag,
        pending.marked,
        remainingMarked,
        clearedIndices,
        color,
      );
      if (!next) throw new Error("Candy is not among the marked ones");
      remainingMarked = next.remainingMarked;
      clearedIndices = next.clearedIndices;
    }

    const intensity = Math.max(
      0,
      Math.min(1, args.intensity ?? Math.min(1, args.colors.length / 4)),
    );
    const now = Date.now();

    if (remainingMarked.length > 0) {
      await ctx.db.patch(game._id, {
        pendingRemoval: {
          ...pending,
          remainingMarked,
          clearedIndices,
        },
        shake: {
          intensity,
          at: now,
          byPlayerId: args.playerId,
        },
      });
      return {
        ok: true as const,
        finished: false as const,
        remainingMarked,
        clearedIndices,
      };
    }

    // All marked discarded — apply compacted bag, then win / next turn
    const bagAfter = pending.bagAfter;
    const seats = live.seats.map((s) =>
      s.playerId === args.playerId ? { ...s, bag: bagAfter } : s,
    );

    const moveCount = game.moveCount + 1;
    await ctx.db.insert("tangdouMoves", {
      roomId: args.roomId,
      moveIndex: moveCount,
      pickedColor: pending.pickedColor,
      removed: pending.marked,
      pickerPlayerId: pending.pickerPlayerId,
      removerPlayerId: args.playerId,
      createdAt: now,
    });

    const bagEmpty = bagAfter.length === 0;

    if (bagEmpty) {
      const winnerPlayerId = pending.pickerPlayerId;
      await ctx.db.patch(game._id, {
        seats,
        moveCount,
        phase: "finished",
        pickerPlayerId: null,
        pendingRemoval: undefined,
        winnerPlayerId,
        endReason: "bag_empty",
        lastRemoval: {
          pickedColor: pending.pickedColor,
          removed: pending.marked,
          pickerPlayerId: pending.pickerPlayerId,
          removerPlayerId: args.playerId,
          at: now,
        },
        shake: {
          intensity,
          at: now,
          byPlayerId: args.playerId,
        },
      });
      await ctx.db.patch(args.roomId, { status: "finished" });
      return {
        ok: true as const,
        finished: true as const,
        winnerPlayerId,
      };
    }

    await ctx.db.patch(game._id, {
      seats,
      moveCount,
      phase: "playing",
      pickerPlayerId: args.playerId,
      pendingRemoval: undefined,
      lastRemoval: {
        pickedColor: pending.pickedColor,
        removed: pending.marked,
        pickerPlayerId: pending.pickerPlayerId,
        removerPlayerId: args.playerId,
        at: now,
      },
      shake: {
        intensity,
        at: now,
        byPlayerId: args.playerId,
      },
    });
    return {
      ok: true as const,
      finished: false as const,
      remainingMarked: "",
      nextPicker: args.playerId,
    };
  },
});

export const reportShake = mutation({
  args: {
    roomId: v.id("rooms"),
    playerId: v.string(),
    intensity: v.number(),
  },
  handler: async (ctx, args) => {
    const room = await ctx.db.get(args.roomId);
    if (!room || room.status !== "playing") return { ok: true as const };
    const game = await ctx.db
      .query("tangdouGames")
      .withIndex("by_room", (q) => q.eq("roomId", args.roomId))
      .unique();
    if (!game) return { ok: true as const };
    if (game.phase !== "removing" && game.phase !== "playing") {
      return { ok: true as const };
    }
    // Either player may rattle tray beans to confuse the other
    const intensity = Math.max(0, Math.min(1, args.intensity));
    await ctx.db.patch(game._id, {
      shake: {
        intensity,
        at: Date.now(),
        byPlayerId: args.playerId,
      },
    });
    return { ok: true as const };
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
    await requirePlayer(ctx, args.roomId, args.playerId);

    const game = await ctx.db
      .query("tangdouGames")
      .withIndex("by_room", (q) => q.eq("roomId", args.roomId))
      .unique();
    if (!game) throw new Error("Game not found");
    if (game.phase === "finished") throw new Error("Game already finished");

    const live = requireSeats(game);
    const opponent = live.seats.find((s) => s.playerId !== args.playerId);
    if (!opponent) throw new Error("Need two players");

    await ctx.db.patch(game._id, {
      phase: "finished",
      pickerPlayerId: null,
      pendingRemoval: undefined,
      winnerPlayerId: opponent.playerId,
      endReason: "resign",
    });
    await ctx.db.patch(args.roomId, {
      status: "finished",
      pendingRematch: null,
    });
    // Leaving player vacates their seat so rematch is not offered.
    const leaving = await ctx.db
      .query("players")
      .withIndex("by_room_and_player", (q) =>
        q.eq("roomId", args.roomId).eq("playerId", args.playerId),
      )
      .unique();
    if (leaving) await ctx.db.delete(leaving._id);
    return { ok: true as const, winnerPlayerId: opponent.playerId };
  },
});

async function clearTangdouState(ctx: MutationCtx, roomId: Id<"rooms">) {
  const game = await ctx.db
    .query("tangdouGames")
    .withIndex("by_room", (q) => q.eq("roomId", roomId))
    .unique();
  if (game) await ctx.db.delete(game._id);

  const moves = await ctx.db
    .query("tangdouMoves")
    .withIndex("by_room", (q) => q.eq("roomId", roomId))
    .collect();
  for (const move of moves) {
    await ctx.db.delete(move._id);
  }
}

async function returnTangdouToLobby(ctx: MutationCtx, roomId: Id<"rooms">) {
  await clearTangdouState(ctx, roomId);
  await ctx.db.patch(roomId, {
    status: "waiting",
    colorFlip: undefined,
    pendingRematch: null,
  });
}

async function requireFinishedTangdouPlayer(
  ctx: MutationCtx,
  roomId: Id<"rooms">,
  playerId: string,
) {
  const room = await ctx.db.get(roomId);
  if (!room || room.status !== "finished") {
    throw new Error("Game is not finished");
  }
  if (room.gameType !== "tangdou") throw new Error("Not a Tangdou room");
  await requirePlayer(ctx, roomId, playerId);
  return { room };
}

export const proposeRematch = mutation({
  args: {
    roomId: v.id("rooms"),
    playerId: v.string(),
  },
  handler: async (ctx, args) => {
    const { room } = await requireFinishedTangdouPlayer(
      ctx,
      args.roomId,
      args.playerId,
    );
    const game = await ctx.db
      .query("tangdouGames")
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
    if (room.pendingRematch) throw new Error("Rematch already pending");
    const at = Date.now();
    await ctx.db.patch(room._id, {
      pendingRematch: { byPlayerId: args.playerId, at },
    });
    await ctx.scheduler.runAfter(
      OFFER_TIMEOUT_MS,
      internal.tangdou.autoRejectRematch,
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
    const { room } = await requireFinishedTangdouPlayer(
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
    const { room } = await requireFinishedTangdouPlayer(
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
    await returnTangdouToLobby(ctx, room._id);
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
