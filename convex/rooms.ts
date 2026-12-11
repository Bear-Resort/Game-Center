import { v } from "convex/values";
import type { Id } from "./_generated/dataModel";
import {
  internalMutation,
  mutation,
  query,
  type MutationCtx,
} from "./_generated/server";
import { colorAssign, gameType } from "./schema";

const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
/** Cap concurrent waiting + playing rooms. */
export const MAX_ACTIVE_ROOMS = 20;
/** Close waiting/playing rooms with no presence for this long. */
export const ROOM_IDLE_MS = 5 * 60 * 1000;

function randomCode(length = 6): string {
  let out = "";
  for (let i = 0; i < length; i++) {
    out += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return out;
}

function normalizeName(name: string): string {
  const trimmed = name.trim().slice(0, 32);
  if (!trimmed) throw new Error("Display name required");
  return trimmed;
}

function normalizePlayerId(playerId: string): string {
  const trimmed = playerId.trim();
  if (!trimmed || trimmed.length > 80) throw new Error("Invalid player id");
  return trimmed;
}

function maxSeats(
  type: "unset" | "go" | "junjianqi" | "tangdou" | "uno",
): number {
  if (type === "unset") return 4;
  if (type === "uno") return 4;
  if (type === "junjianqi") return 4;
  return 2;
}

function isSeatedPlayer(p: { role?: "player" | "observer" }) {
  return p.role !== "observer";
}

async function roomActivityAt(
  ctx: { db: MutationCtx["db"] },
  room: { _id: Id<"rooms">; lastActiveAt?: number; createdAt: number },
): Promise<number> {
  if (room.lastActiveAt != null) return room.lastActiveAt;
  const members = await ctx.db
    .query("players")
    .withIndex("by_room", (q) => q.eq("roomId", room._id))
    .collect();
  let latest = room.createdAt;
  for (const member of members) {
    if (member.lastSeenAt > latest) latest = member.lastSeenAt;
  }
  return latest;
}

async function countActiveRooms(ctx: { db: MutationCtx["db"] }) {
  const waiting = await ctx.db
    .query("rooms")
    .withIndex("by_status", (q) => q.eq("status", "waiting"))
    .collect();
  const playing = await ctx.db
    .query("rooms")
    .withIndex("by_status", (q) => q.eq("status", "playing"))
    .collect();
  return waiting.length + playing.length;
}

/** Delete a room and all game / player rows tied to it. */
async function dissolveRoom(
  ctx: { db: MutationCtx["db"] },
  roomId: Id<"rooms">,
) {
  const players = await ctx.db
    .query("players")
    .withIndex("by_room", (q) => q.eq("roomId", roomId))
    .collect();
  for (const player of players) {
    await ctx.db.delete(player._id);
  }

  const goGame = await ctx.db
    .query("goGames")
    .withIndex("by_room", (q) => q.eq("roomId", roomId))
    .unique();
  if (goGame) await ctx.db.delete(goGame._id);

  const goMoves = await ctx.db
    .query("goMoves")
    .withIndex("by_room", (q) => q.eq("roomId", roomId))
    .collect();
  for (const move of goMoves) {
    await ctx.db.delete(move._id);
  }

  const tangdouGame = await ctx.db
    .query("tangdouGames")
    .withIndex("by_room", (q) => q.eq("roomId", roomId))
    .unique();
  if (tangdouGame) await ctx.db.delete(tangdouGame._id);

  const tangdouMoves = await ctx.db
    .query("tangdouMoves")
    .withIndex("by_room", (q) => q.eq("roomId", roomId))
    .collect();
  for (const move of tangdouMoves) {
    await ctx.db.delete(move._id);
  }

  const unoGame = await ctx.db
    .query("unoGames")
    .withIndex("by_room", (q) => q.eq("roomId", roomId))
    .unique();
  if (unoGame) await ctx.db.delete(unoGame._id);

  const unoMoves = await ctx.db
    .query("unoMoves")
    .withIndex("by_room", (q) => q.eq("roomId", roomId))
    .collect();
  for (const move of unoMoves) {
    await ctx.db.delete(move._id);
  }

  await ctx.db.delete(roomId);
}

/** Close waiting/playing rooms idle past ROOM_IDLE_MS; drop stale finished rooms. */
async function sweepIdleRooms(ctx: { db: MutationCtx["db"] }, now = Date.now()) {
  const cutoff = now - ROOM_IDLE_MS;
  let closed = 0;

  for (const status of ["waiting", "playing", "finished"] as const) {
    const rooms = await ctx.db
      .query("rooms")
      .withIndex("by_status", (q) => q.eq("status", status))
      .collect();
    for (const room of rooms) {
      if ((await roomActivityAt(ctx, room)) > cutoff) continue;
      await dissolveRoom(ctx, room._id);
      closed += 1;
    }
  }

  return closed;
}

export const createRoom = mutation({
  args: {
    /** Defaults to unset — host picks the game in the lobby. */
    gameType: v.optional(gameType),
    displayName: v.string(),
    playerId: v.string(),
    boardSize: v.optional(v.number()),
    bagSize: v.optional(v.number()),
    unoDeck: v.optional(v.union(v.literal("normal"), v.literal("hard"))),
    unoDeckSize: v.optional(
      v.union(
        v.literal(50),
        v.literal(100),
        v.literal(200),
        v.literal("inf"),
      ),
    ),
  },
  handler: async (ctx, args) => {
    const playerId = normalizePlayerId(args.playerId);
    const displayName = normalizeName(args.displayName);
    const selectedType = args.gameType ?? "unset";
    const boardSize = args.boardSize ?? 19;
    if (selectedType === "go" && ![9, 13, 19].includes(boardSize)) {
      throw new Error("Board size must be 9, 13, or 19");
    }
    const bagSize = args.bagSize ?? 10;
    if (selectedType === "tangdou" && ![10, 15, 20].includes(bagSize)) {
      throw new Error("Bag size must be 10, 15, or 20");
    }
    const unoDeck = args.unoDeck ?? "normal";
    if (
      selectedType === "uno" &&
      unoDeck !== "normal" &&
      unoDeck !== "hard"
    ) {
      throw new Error("Invalid Uno deck");
    }
    const unoDeckSize = args.unoDeckSize ?? 100;
    if (
      selectedType === "uno" &&
      unoDeckSize !== 50 &&
      unoDeckSize !== 100 &&
      unoDeckSize !== 200 &&
      unoDeckSize !== "inf"
    ) {
      throw new Error("Invalid Uno deck size");
    }

    await sweepIdleRooms(ctx);

    if ((await countActiveRooms(ctx)) >= MAX_ACTIVE_ROOMS) {
      throw new Error("Too many active rooms");
    }

    let code = randomCode();
    for (let attempt = 0; attempt < 8; attempt++) {
      const existing = await ctx.db
        .query("rooms")
        .withIndex("by_code", (q) => q.eq("code", code))
        .unique();
      if (!existing) break;
      code = randomCode();
    }

    const now = Date.now();
    const roomId = await ctx.db.insert("rooms", {
      code,
      gameType: selectedType,
      status: "waiting",
      hostPlayerId: playerId,
      createdAt: now,
      lastActiveAt: now,
      settings:
        selectedType === "go"
          ? { boardSize, colorAssign: "host_black" }
          : selectedType === "tangdou"
            ? { bagSize }
            : selectedType === "uno"
              ? { unoDeck, unoDeckSize }
              : { unoDeckSize: 100 as const },
    });

    await ctx.db.insert("players", {
      roomId,
      playerId,
      displayName,
      // Go sides are assigned at start (host choice or random flip)
      side: undefined,
      role: "player",
      joinedAt: now,
      lastSeenAt: now,
    });

    return { roomId, code, playerId };
  },
});

export const joinRoom = mutation({
  args: {
    code: v.string(),
    displayName: v.string(),
    playerId: v.string(),
  },
  handler: async (ctx, args) => {
    const playerId = normalizePlayerId(args.playerId);
    const displayName = normalizeName(args.displayName);
    const code = args.code.trim().toUpperCase();
    if (code.length !== 6) throw new Error("Invalid room code");

    const room = await ctx.db
      .query("rooms")
      .withIndex("by_code", (q) => q.eq("code", code))
      .unique();
    if (!room) throw new Error("Room not found");
    if (room.status === "finished") throw new Error("Game already finished");

    const existing = await ctx.db
      .query("players")
      .withIndex("by_room_and_player", (q) =>
        q.eq("roomId", room._id).eq("playerId", playerId),
      )
      .unique();

    const now = Date.now();
    if (existing) {
      await ctx.db.patch(existing._id, {
        displayName,
        lastSeenAt: now,
      });
      await ctx.db.patch(room._id, { lastActiveAt: now });
      return {
        roomId: room._id,
        code: room.code,
        playerId,
        rejoined: true,
        role: existing.role === "observer" ? ("observer" as const) : ("player" as const),
      };
    }

    const members = await ctx.db
      .query("players")
      .withIndex("by_room", (q) => q.eq("roomId", room._id))
      .collect();
    const seatedCount = members.filter(isSeatedPlayer).length;
    const seatsFull =
      seatedCount >= maxSeats(room.gameType);
    const asObserver = room.status !== "waiting" || seatsFull;

    await ctx.db.insert("players", {
      roomId: room._id,
      playerId,
      displayName,
      side: undefined,
      role: asObserver ? "observer" : "player",
      joinedAt: now,
      lastSeenAt: now,
    });

    await ctx.db.patch(room._id, { lastActiveAt: now });

    return {
      roomId: room._id,
      code: room.code,
      playerId,
      rejoined: false,
      role: asObserver ? ("observer" as const) : ("player" as const),
    };
  },
});

export const touchPresence = mutation({
  args: {
    roomId: v.id("rooms"),
    playerId: v.string(),
  },
  handler: async (ctx, args) => {
    const playerId = normalizePlayerId(args.playerId);
    const player = await ctx.db
      .query("players")
      .withIndex("by_room_and_player", (q) =>
        q.eq("roomId", args.roomId).eq("playerId", playerId),
      )
      .unique();
    if (!player) return;
    const now = Date.now();
    await ctx.db.patch(player._id, { lastSeenAt: now });
    await ctx.db.patch(args.roomId, { lastActiveAt: now });
  },
});

export const setColorAssign = mutation({
  args: {
    roomId: v.id("rooms"),
    playerId: v.string(),
    colorAssign,
  },
  handler: async (ctx, args) => {
    const playerId = normalizePlayerId(args.playerId);
    const room = await ctx.db.get(args.roomId);
    if (!room) throw new Error("Room not found");
    if (room.gameType !== "go") throw new Error("Not a Go room");
    if (room.hostPlayerId !== playerId) {
      throw new Error("Only the host can choose colors");
    }
    if (room.status !== "waiting") throw new Error("Game already started");

    await ctx.db.patch(args.roomId, {
      settings: {
        ...room.settings,
        boardSize: room.settings?.boardSize ?? 19,
        colorAssign: args.colorAssign,
      },
      colorFlip: undefined,
      settingsSuggestion: null,
    });
    return { ok: true as const };
  },
});

export const setBoardSize = mutation({
  args: {
    roomId: v.id("rooms"),
    playerId: v.string(),
    boardSize: v.number(),
  },
  handler: async (ctx, args) => {
    const playerId = normalizePlayerId(args.playerId);
    const room = await ctx.db.get(args.roomId);
    if (!room) throw new Error("Room not found");
    if (room.gameType !== "go") throw new Error("Not a Go room");
    if (room.hostPlayerId !== playerId) {
      throw new Error("Only the host can change board size");
    }
    if (room.status !== "waiting") throw new Error("Game already started");
    if (![9, 13, 19].includes(args.boardSize)) {
      throw new Error("Board size must be 9, 13, or 19");
    }

    await ctx.db.patch(args.roomId, {
      settings: {
        ...room.settings,
        boardSize: args.boardSize,
        colorAssign: room.settings?.colorAssign ?? "host_black",
      },
      settingsSuggestion: null,
    });
    return { ok: true as const };
  },
});

export const setBagSize = mutation({
  args: {
    roomId: v.id("rooms"),
    playerId: v.string(),
    bagSize: v.number(),
  },
  handler: async (ctx, args) => {
    const playerId = normalizePlayerId(args.playerId);
    const room = await ctx.db.get(args.roomId);
    if (!room) throw new Error("Room not found");
    if (room.gameType !== "tangdou") throw new Error("Not a Tangdou room");
    if (room.hostPlayerId !== playerId) {
      throw new Error("Only the host can change bag size");
    }
    if (room.status !== "waiting") throw new Error("Game already started");
    if (![10, 15, 20].includes(args.bagSize)) {
      throw new Error("Bag size must be 10, 15, or 20");
    }

    await ctx.db.patch(args.roomId, {
      settings: {
        ...room.settings,
        bagSize: args.bagSize,
      },
      settingsSuggestion: null,
    });
    return { ok: true as const };
  },
});

/** Host picks which game this waiting room will play. */
export const setRoomGameType = mutation({
  args: {
    roomId: v.id("rooms"),
    playerId: v.string(),
    gameType,
  },
  handler: async (ctx, args) => {
    const playerId = normalizePlayerId(args.playerId);
    const room = await ctx.db.get(args.roomId);
    if (!room) throw new Error("Room not found");
    if (room.hostPlayerId !== playerId) {
      throw new Error("Only the host can choose the game");
    }
    if (room.status !== "waiting") throw new Error("Game already started");
    if (args.gameType === "junjianqi") {
      throw new Error("Game coming soon");
    }

    const nextSettings =
      args.gameType === "go"
        ? {
            boardSize: room.settings?.boardSize ?? 19,
            colorAssign: room.settings?.colorAssign ?? ("host_black" as const),
            bagSize: room.settings?.bagSize,
            unoDeck: room.settings?.unoDeck,
            unoDeckSize: room.settings?.unoDeckSize,
          }
        : args.gameType === "tangdou"
          ? {
              boardSize: room.settings?.boardSize,
              colorAssign: room.settings?.colorAssign,
              bagSize: room.settings?.bagSize ?? 10,
              unoDeck: room.settings?.unoDeck,
              unoDeckSize: room.settings?.unoDeckSize,
            }
          : args.gameType === "uno"
            ? {
                boardSize: room.settings?.boardSize,
                colorAssign: room.settings?.colorAssign,
                bagSize: room.settings?.bagSize,
                unoDeck: room.settings?.unoDeck ?? ("normal" as const),
                unoDeckSize: room.settings?.unoDeckSize ?? (100 as const),
              }
            : {
                boardSize: room.settings?.boardSize,
                colorAssign: room.settings?.colorAssign,
                bagSize: room.settings?.bagSize,
                unoDeck: room.settings?.unoDeck,
                unoDeckSize: room.settings?.unoDeckSize,
              };

    const cap = maxSeats(args.gameType);
    const seated = (
      await ctx.db
        .query("players")
        .withIndex("by_room", (q) => q.eq("roomId", args.roomId))
        .collect()
    )
      .filter(isSeatedPlayer)
      .sort((a, b) => a.joinedAt - b.joinedAt);

    // Keep host + earliest joiners; demote overflow to observers.
    const host = seated.find((p) => p.playerId === room.hostPlayerId);
    const others = seated.filter((p) => p.playerId !== room.hostPlayerId);
    const keepIds = new Set<string>();
    if (host) keepIds.add(host.playerId);
    for (const p of others) {
      if (keepIds.size >= cap) break;
      keepIds.add(p.playerId);
    }
    for (const p of seated) {
      if (!keepIds.has(p.playerId)) {
        await ctx.db.patch(p._id, { role: "observer", side: undefined });
      }
    }

    await ctx.db.patch(args.roomId, {
      gameType: args.gameType,
      settings: nextSettings,
      colorFlip: undefined,
      settingsSuggestion: null,
      lastActiveAt: Date.now(),
    });
    return { ok: true as const };
  },
});

export const setUnoSettings = mutation({
  args: {
    roomId: v.id("rooms"),
    playerId: v.string(),
    unoDeck: v.optional(v.union(v.literal("normal"), v.literal("hard"))),
    unoDeckSize: v.optional(
      v.union(
        v.literal(50),
        v.literal(100),
        v.literal(200),
        v.literal("inf"),
      ),
    ),
  },
  handler: async (ctx, args) => {
    const playerId = normalizePlayerId(args.playerId);
    const room = await ctx.db.get(args.roomId);
    if (!room) throw new Error("Room not found");
    if (room.gameType !== "uno") throw new Error("Not an Uno room");
    if (room.hostPlayerId !== playerId) {
      throw new Error("Only the host can change Uno settings");
    }
    if (room.status !== "waiting") throw new Error("Game already started");

    const unoDeck = args.unoDeck ?? room.settings?.unoDeck ?? "normal";
    if (unoDeck !== "normal" && unoDeck !== "hard") {
      throw new Error("Invalid Uno deck");
    }
    const unoDeckSize = args.unoDeckSize ?? room.settings?.unoDeckSize ?? 100;
    if (
      unoDeckSize !== 50 &&
      unoDeckSize !== 100 &&
      unoDeckSize !== 200 &&
      unoDeckSize !== "inf"
    ) {
      throw new Error("Invalid Uno deck size");
    }

    await ctx.db.patch(args.roomId, {
      settings: {
        ...room.settings,
        unoDeck,
        unoDeckSize,
      },
      settingsSuggestion: null,
    });
    return { ok: true as const };
  },
});

const settingKind = v.union(
  v.literal("boardSize"),
  v.literal("colorAssign"),
  v.literal("bagSize"),
  v.literal("unoDeck"),
  v.literal("unoDeckSize"),
  v.literal("gameType"),
);

/** Non-host proposes a settings change for the host to apply. */
export const suggestRoomSetting = mutation({
  args: {
    roomId: v.id("rooms"),
    playerId: v.string(),
    kind: settingKind,
    value: v.string(),
  },
  handler: async (ctx, args) => {
    const playerId = normalizePlayerId(args.playerId);
    const room = await ctx.db.get(args.roomId);
    if (!room) throw new Error("Room not found");
    if (room.status !== "waiting") throw new Error("Game already started");
    if (room.hostPlayerId === playerId) {
      throw new Error("Host changes settings directly");
    }
    const member = await ctx.db
      .query("players")
      .withIndex("by_room_and_player", (q) =>
        q.eq("roomId", args.roomId).eq("playerId", playerId),
      )
      .unique();
    if (!member) throw new Error("Not in this room");

    const value = args.value.trim();
    if (args.kind === "boardSize") {
      if (room.gameType !== "go") throw new Error("Not a Go room");
      if (!["9", "13", "19"].includes(value)) {
        throw new Error("Board size must be 9, 13, or 19");
      }
    } else if (args.kind === "colorAssign") {
      if (room.gameType !== "go") throw new Error("Not a Go room");
      if (!["host_black", "host_white", "random"].includes(value)) {
        throw new Error("Invalid color assignment");
      }
    } else if (args.kind === "bagSize") {
      if (room.gameType !== "tangdou") throw new Error("Not a Tangdou room");
      if (!["10", "15", "20"].includes(value)) {
        throw new Error("Bag size must be 10, 15, or 20");
      }
    } else if (args.kind === "unoDeck") {
      if (room.gameType !== "uno") throw new Error("Not an Uno room");
      if (value !== "normal" && value !== "hard") {
        throw new Error("Invalid Uno deck");
      }
    } else if (args.kind === "unoDeckSize") {
      if (room.gameType !== "uno") throw new Error("Not an Uno room");
      if (!["50", "100", "200", "inf"].includes(value)) {
        throw new Error("Invalid Uno deck size");
      }
    } else if (args.kind === "gameType") {
      if (value !== "go" && value !== "tangdou" && value !== "uno") {
        throw new Error("Game coming soon");
      }
    }

    await ctx.db.patch(args.roomId, {
      settingsSuggestion: {
        kind: args.kind,
        value,
        byPlayerId: playerId,
        at: Date.now(),
      },
      lastActiveAt: Date.now(),
    });
    return { ok: true as const };
  },
});

/** Host or the suggester dismisses a pending settings suggestion. */
export const clearSettingsSuggestion = mutation({
  args: {
    roomId: v.id("rooms"),
    playerId: v.string(),
  },
  handler: async (ctx, args) => {
    const playerId = normalizePlayerId(args.playerId);
    const room = await ctx.db.get(args.roomId);
    if (!room) throw new Error("Room not found");
    if (room.status !== "waiting") throw new Error("Game already started");
    const sug = room.settingsSuggestion;
    if (!sug) return { ok: true as const, skipped: true as const };

    const isHost = room.hostPlayerId === playerId;
    const isSuggester = sug.byPlayerId === playerId;
    if (!isHost && !isSuggester) {
      throw new Error("Only the host or suggester can dismiss");
    }

    await ctx.db.patch(args.roomId, {
      settingsSuggestion: null,
      lastActiveAt: Date.now(),
    });
    return { ok: true as const };
  },
});

/** Host moves a seated player to observer (frees a seat). */
export const makeObserver = mutation({
  args: {
    roomId: v.id("rooms"),
    playerId: v.string(),
    targetPlayerId: v.string(),
  },
  handler: async (ctx, args) => {
    const playerId = normalizePlayerId(args.playerId);
    const targetPlayerId = normalizePlayerId(args.targetPlayerId);
    const room = await ctx.db.get(args.roomId);
    if (!room) throw new Error("Room not found");
    if (room.hostPlayerId !== playerId) {
      throw new Error("Only the host can do that");
    }
    if (room.status !== "waiting") throw new Error("Game already started");
    if (targetPlayerId === playerId) {
      throw new Error("Cannot kick yourself");
    }
    if (targetPlayerId === room.hostPlayerId) {
      throw new Error("Cannot kick yourself");
    }

    const target = await ctx.db
      .query("players")
      .withIndex("by_room_and_player", (q) =>
        q.eq("roomId", args.roomId).eq("playerId", targetPlayerId),
      )
      .unique();
    if (!target) throw new Error("Player not found");
    if (target.role === "observer") {
      return { ok: true as const };
    }

    await ctx.db.patch(target._id, { role: "observer", side: undefined });
    await ctx.db.patch(args.roomId, { lastActiveAt: Date.now() });
    return { ok: true as const };
  },
});

/** Host seats an observer (if a seat is free). */
export const makePlayer = mutation({
  args: {
    roomId: v.id("rooms"),
    playerId: v.string(),
    targetPlayerId: v.string(),
  },
  handler: async (ctx, args) => {
    const playerId = normalizePlayerId(args.playerId);
    const targetPlayerId = normalizePlayerId(args.targetPlayerId);
    const room = await ctx.db.get(args.roomId);
    if (!room) throw new Error("Room not found");
    if (room.hostPlayerId !== playerId) {
      throw new Error("Only the host can do that");
    }
    if (room.status !== "waiting") throw new Error("Game already started");

    const members = await ctx.db
      .query("players")
      .withIndex("by_room", (q) => q.eq("roomId", args.roomId))
      .collect();
    const seatedCount = members.filter(isSeatedPlayer).length;
    if (seatedCount >= maxSeats(room.gameType)) {
      throw new Error("Room is full");
    }

    const target = members.find((p) => p.playerId === targetPlayerId);
    if (!target) throw new Error("Player not found");
    if (target.role !== "observer") {
      return { ok: true as const };
    }

    await ctx.db.patch(target._id, { role: "player", side: undefined });
    await ctx.db.patch(args.roomId, { lastActiveAt: Date.now() });
    return { ok: true as const };
  },
});

async function dissolveWaitingRoom(
  ctx: { db: MutationCtx["db"] },
  roomId: Id<"rooms">,
) {
  await dissolveRoom(ctx, roomId);
}

/** Leave a waiting room seat. Host leave closes the whole room. */
export const leaveRoom = mutation({
  args: {
    roomId: v.id("rooms"),
    playerId: v.string(),
  },
  handler: async (ctx, args) => {
    const playerId = normalizePlayerId(args.playerId);
    const room = await ctx.db.get(args.roomId);
    if (!room) return { ok: true as const, skipped: true as const };

    const player = await ctx.db
      .query("players")
      .withIndex("by_room_and_player", (q) =>
        q.eq("roomId", args.roomId).eq("playerId", playerId),
      )
      .unique();
    if (!player) return { ok: true as const, skipped: true as const };

    // Observers can leave at any time without affecting the match.
    if (player.role === "observer") {
      await ctx.db.delete(player._id);
      return { ok: true as const };
    }

    // Mid-game leave for seated players is handled by resign on the play page.
    if (room.status === "playing") {
      return { ok: true as const, skipped: true as const };
    }

    // After a finished game, leaving frees the seat and cancels rematch.
    if (room.status === "finished") {
      await ctx.db.delete(player._id);
      await ctx.db.patch(args.roomId, {
        pendingRematch: null,
        lastActiveAt: Date.now(),
      });
      const remaining = await ctx.db
        .query("players")
        .withIndex("by_room", (q) => q.eq("roomId", args.roomId))
        .collect();
      if (remaining.length === 0) {
        await ctx.db.delete(args.roomId);
        return { ok: true as const, dissolved: true as const };
      }
      return { ok: true as const };
    }

    // Host leaving closes the room for everyone.
    if (room.hostPlayerId === playerId) {
      await dissolveWaitingRoom(ctx, args.roomId);
      return { ok: true as const, dissolved: true as const };
    }

    await ctx.db.delete(player._id);

    const remaining = await ctx.db
      .query("players")
      .withIndex("by_room", (q) => q.eq("roomId", args.roomId))
      .collect();

    if (remaining.length === 0) {
      await ctx.db.delete(args.roomId);
      return { ok: true as const, dissolved: true as const };
    }

    return { ok: true as const };
  },
});

/** Host closes a waiting room for everyone. */
export const closeRoom = mutation({
  args: {
    roomId: v.id("rooms"),
    playerId: v.string(),
  },
  handler: async (ctx, args) => {
    const playerId = normalizePlayerId(args.playerId);
    const room = await ctx.db.get(args.roomId);
    if (!room) return { ok: true as const, skipped: true as const };
    if (room.status !== "waiting") throw new Error("Game already started");
    if (room.hostPlayerId !== playerId) {
      throw new Error("Only the host can close the room");
    }
    await dissolveWaitingRoom(ctx, args.roomId);
    return { ok: true as const, dissolved: true as const };
  },
});

/** Host removes another player from a waiting room. */
export const kickPlayer = mutation({
  args: {
    roomId: v.id("rooms"),
    playerId: v.string(),
    targetPlayerId: v.string(),
  },
  handler: async (ctx, args) => {
    const playerId = normalizePlayerId(args.playerId);
    const targetPlayerId = normalizePlayerId(args.targetPlayerId);
    if (playerId === targetPlayerId) {
      throw new Error("Cannot kick yourself");
    }

    const room = await ctx.db.get(args.roomId);
    if (!room) throw new Error("Room not found");
    if (room.status !== "waiting") throw new Error("Game already started");
    if (room.hostPlayerId !== playerId) {
      throw new Error("Only the host can kick players");
    }

    const target = await ctx.db
      .query("players")
      .withIndex("by_room_and_player", (q) =>
        q.eq("roomId", args.roomId).eq("playerId", targetPlayerId),
      )
      .unique();
    if (!target) return { ok: true as const };

    await ctx.db.delete(target._id);
    return { ok: true as const };
  },
});

export const getRoomByCode = query({
  args: { code: v.string() },
  handler: async (ctx, args) => {
    const code = args.code.trim().toUpperCase();
    if (!code) return null;
    const room = await ctx.db
      .query("rooms")
      .withIndex("by_code", (q) => q.eq("code", code))
      .unique();
    if (!room) return null;

    const members = await ctx.db
      .query("players")
      .withIndex("by_room", (q) => q.eq("roomId", room._id))
      .collect();

    members.sort((a, b) => a.joinedAt - b.joinedAt);
    const players = members.filter(isSeatedPlayer);
    const observers = members.filter((p) => p.role === "observer");

    return { room, players, observers, observerCount: observers.length };
  },
});

/** Cron: close idle rooms and free capacity under the active-room cap. */
export const sweepIdleRoomsJob = internalMutation({
  args: {},
  handler: async (ctx) => {
    const closed = await sweepIdleRooms(ctx);
    return { closed };
  },
});
