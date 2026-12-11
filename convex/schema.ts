import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const gameType = v.union(
  v.literal("unset"),
  v.literal("go"),
  v.literal("junjianqi"),
  v.literal("tangdou"),
  v.literal("uno"),
);
export const unoDeckMode = v.union(v.literal("normal"), v.literal("hard"));
export const unoDeckSize = v.union(
  v.literal(50),
  v.literal(100),
  v.literal(200),
  v.literal("inf"),
);
export const unoPhase = v.union(
  v.literal("playing"),
  v.literal("choosingColor"),
  v.literal("finished"),
);
export const unoColor = v.union(
  v.literal("R"),
  v.literal("Y"),
  v.literal("G"),
  v.literal("B"),
);
export const roomStatus = v.union(
  v.literal("waiting"),
  v.literal("playing"),
  v.literal("finished"),
);
export const goSide = v.union(v.literal("black"), v.literal("white"));
export const goColor = v.union(v.literal("B"), v.literal("W"));
export const colorAssign = v.union(
  v.literal("host_black"),
  v.literal("host_white"),
  v.literal("random"),
);
/** Tangdou candy colors: Red Green Yellow Blue Purple */
export const tangdouColor = v.union(
  v.literal("R"),
  v.literal("G"),
  v.literal("Y"),
  v.literal("B"),
  v.literal("P"),
);
export const tangdouPhase = v.union(
  v.literal("arrange"),
  v.literal("playing"),
  v.literal("removing"),
  v.literal("finished"),
);

export const tangdouSeat = v.object({
  playerId: v.string(),
  /** System-generated multiset (locked at start) */
  generated: v.string(),
  /** Current ordered line (empty until arranged; shrinks during play) */
  bag: v.string(),
  /** Snapshot after arrange confirm */
  initialBag: v.string(),
  arranged: v.boolean(),
});

export default defineSchema({
  rooms: defineTable({
    code: v.string(),
    gameType: gameType,
    status: roomStatus,
    hostPlayerId: v.string(),
    createdAt: v.number(),
    /** Bumped on create/join/presence; idle rooms are auto-closed. */
    lastActiveAt: v.optional(v.number()),
    settings: v.optional(
      v.object({
        boardSize: v.optional(v.number()),
        /** Who plays black: host, opponent, or random flip at start */
        colorAssign: v.optional(colorAssign),
        /** Tangdou bag length */
        bagSize: v.optional(v.number()),
        /** Uno Pro: seated capacity 2–4 */
        unoMaxPlayers: v.optional(v.number()),
        /** Uno Pro: normal | hard deck */
        unoDeck: v.optional(unoDeckMode),
        /** Uno Pro: starting pile size (inf = never runs out) */
        unoDeckSize: v.optional(unoDeckSize),
      }),
    ),
    /** Set when a random flip decides colors (for lobby animation). */
    colorFlip: v.optional(
      v.object({
        blackPlayerId: v.string(),
        revealedAt: v.number(),
      }),
    ),
    /** After a finished game: mutual request to return to lobby and play again. */
    pendingRematch: v.optional(
      v.union(
        v.object({
          byPlayerId: v.string(),
          at: v.number(),
        }),
        v.null(),
      ),
    ),
    /** Non-host suggestion for a lobby setting (host can apply). */
    settingsSuggestion: v.optional(
      v.union(
        v.object({
          kind: v.union(
            v.literal("boardSize"),
            v.literal("colorAssign"),
            v.literal("bagSize"),
            v.literal("unoDeck"),
            v.literal("unoDeckSize"),
            v.literal("gameType"),
          ),
          /** Serialized value, e.g. "19", "host_black", "hard", "inf", "uno". */
          value: v.string(),
          byPlayerId: v.string(),
          at: v.number(),
        }),
        v.null(),
      ),
    ),
  })
    .index("by_code", ["code"])
    .index("by_status", ["status"]),

  players: defineTable({
    roomId: v.id("rooms"),
    playerId: v.string(),
    displayName: v.string(),
    side: v.optional(goSide),
    /** Seated player vs spectator. Missing/undefined = player (legacy). */
    role: v.optional(v.union(v.literal("player"), v.literal("observer"))),
    joinedAt: v.number(),
    lastSeenAt: v.number(),
  })
    .index("by_room", ["roomId"])
    .index("by_room_and_player", ["roomId", "playerId"]),

  goGames: defineTable({
    roomId: v.id("rooms"),
    boardSize: v.number(),
    /** Flat string: '.' empty, 'B' black, 'W' white. Length = boardSize^2 */
    board: v.string(),
    nextColor: goColor,
    blackCaptures: v.number(),
    whiteCaptures: v.number(),
    /** Index into flat board, or null */
    koPoint: v.union(v.number(), v.null()),
    passCount: v.number(),
    moveCount: v.number(),
    winner: v.union(goColor, v.null()),
    endReason: v.union(
      v.literal("resign"),
      v.literal("double_pass"),
      v.literal("scored"),
      v.literal("draw"),
      v.null(),
    ),
    /** Chinese area scoring breakdown (set when scored / double-pass). */
    blackScore: v.optional(v.number()),
    whiteScore: v.optional(v.number()),
    blackTerritory: v.optional(v.number()),
    whiteTerritory: v.optional(v.number()),
    komi: v.optional(v.number()),
    /** Pending mutual agreement: score or draw — other player must accept. */
    pendingOffer: v.optional(
      v.union(
        v.object({
          type: v.literal("score"),
          byPlayerId: v.string(),
          at: v.number(),
        }),
        v.object({
          type: v.literal("draw"),
          byPlayerId: v.string(),
          at: v.number(),
        }),
        v.null(),
      ),
    ),
    /** Cumulative thinking time (ms) per color across all turns. */
    blackClockMs: v.optional(v.number()),
    whiteClockMs: v.optional(v.number()),
    /** When the current player's turn started (ms since epoch). */
    turnStartedAt: v.optional(v.number()),
  }).index("by_room", ["roomId"]),

  goMoves: defineTable({
    roomId: v.id("rooms"),
    moveIndex: v.number(),
    color: goColor,
    x: v.union(v.number(), v.null()),
    y: v.union(v.number(), v.null()),
    isPass: v.boolean(),
    isResign: v.boolean(),
    createdAt: v.number(),
  })
    .index("by_room", ["roomId"])
    .index("by_room_and_index", ["roomId", "moveIndex"]),

  tangdouGames: defineTable({
    roomId: v.id("rooms"),
    bagSize: v.number(),
    seats: v.array(tangdouSeat),
    phase: tangdouPhase,
    /** Whose turn to attack opponent's bag (null during arrange/removing) */
    pickerPlayerId: v.union(v.string(), v.null()),
    moveCount: v.number(),
    winnerPlayerId: v.union(v.string(), v.null()),
    clearedColor: v.optional(tangdouColor),
    endReason: v.union(
      v.literal("color_cleared"),
      v.literal("bag_empty"),
      v.literal("resign"),
      v.null(),
    ),
    pendingRemoval: v.optional(
      v.object({
        targetPlayerId: v.string(),
        pickedColor: tangdouColor,
        pickerPlayerId: v.string(),
        /** Original marked prefix (for move log) */
        marked: v.string(),
        /** Still need to drag to tray */
        remainingMarked: v.string(),
        /** Bag after all marked are cleared (applied only when done) */
        bagAfter: v.string(),
        /** Prefix indices already dragged away — leave holes, no compact */
        clearedIndices: v.array(v.number()),
      }),
    ),
    lastRemoval: v.optional(
      v.object({
        pickedColor: tangdouColor,
        removed: v.string(),
        pickerPlayerId: v.string(),
        removerPlayerId: v.string(),
        at: v.number(),
      }),
    ),
    /** Shake pulse for the attacker while remover drags */
    shake: v.optional(
      v.object({
        intensity: v.number(),
        at: v.number(),
        byPlayerId: v.string(),
      }),
    ),
  }).index("by_room", ["roomId"]),

  tangdouMoves: defineTable({
    roomId: v.id("rooms"),
    moveIndex: v.number(),
    pickedColor: tangdouColor,
    removed: v.string(),
    pickerPlayerId: v.string(),
    removerPlayerId: v.string(),
    createdAt: v.number(),
  })
    .index("by_room", ["roomId"])
    .index("by_room_and_index", ["roomId", "moveIndex"]),

  unoGames: defineTable({
    roomId: v.id("rooms"),
    deckMode: unoDeckMode,
    /** Starting pile size; inf games refill forever. */
    deckSize: v.optional(unoDeckSize),
    infiniteDraw: v.optional(v.boolean()),
    /** Seat order (clockwise). */
    playerIds: v.array(v.string()),
    /** Parallel to playerIds — full hands (server). */
    hands: v.array(v.array(v.string())),
    /** Resigned / out — still in playerIds but skipped. */
    eliminated: v.array(v.string()),
    drawPile: v.array(v.string()),
    discardPile: v.array(v.string()),
    /** 1 = ascending seat index, -1 = descending */
    direction: v.union(v.literal(1), v.literal(-1)),
    currentSeat: v.number(),
    phase: unoPhase,
    /** Active wild / match color for top wild. */
    chosenColor: v.union(unoColor, v.null()),
    pendingDraw: v.number(),
    /** After a Skip, the next player must stack another Skip or Pass. */
    pendingSkip: v.optional(v.boolean()),
    /** After a voluntary draw, player may still play or must Pass. */
    drewThisTurn: v.optional(v.boolean()),
    moveCount: v.number(),
    winnerPlayerId: v.union(v.string(), v.null()),
    /** Players currently at 1 card (auto-UNO). */
    unoAnnounced: v.array(v.string()),
    /** Seat that must pick a color after wild. */
    colorChooserSeat: v.optional(v.union(v.number(), v.null())),
    /** Latest play/draw cue for client animations (no hand counts). */
    lastFx: v.optional(
      v.object({
        type: v.union(v.literal("play"), v.literal("draw"), v.literal("pass")),
        playerId: v.string(),
        at: v.number(),
        /** Present for play only — face of the card thrown. */
        card: v.optional(v.string()),
      }),
    ),
  }).index("by_room", ["roomId"]),

  unoMoves: defineTable({
    roomId: v.id("rooms"),
    moveIndex: v.number(),
    type: v.union(
      v.literal("play"),
      v.literal("draw"),
      v.literal("pass"),
      v.literal("color"),
      v.literal("resign"),
      v.literal("win"),
    ),
    playerId: v.string(),
    card: v.optional(v.string()),
    color: v.optional(unoColor),
    drawCount: v.optional(v.number()),
    createdAt: v.number(),
  })
    .index("by_room", ["roomId"])
    .index("by_room_and_index", ["roomId", "moveIndex"]),
});
