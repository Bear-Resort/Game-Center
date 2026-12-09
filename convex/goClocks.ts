import type { Color } from "./goLogic";

export type ClockFields = {
  blackClockMs: number;
  whiteClockMs: number;
  turnStartedAt: number;
  nextColor: Color;
};

/** Bank elapsed time onto the color that just finished their turn. */
export function bankTurnTime(
  game: {
    nextColor: Color;
    blackClockMs?: number;
    whiteClockMs?: number;
    turnStartedAt?: number;
  },
  now = Date.now(),
): Pick<ClockFields, "blackClockMs" | "whiteClockMs" | "turnStartedAt"> {
  const started = game.turnStartedAt ?? now;
  const spent = Math.max(0, now - started);
  const black = game.blackClockMs ?? 0;
  const white = game.whiteClockMs ?? 0;
  if (game.nextColor === "B") {
    return {
      blackClockMs: black + spent,
      whiteClockMs: white,
      turnStartedAt: now,
    };
  }
  return {
    blackClockMs: black,
    whiteClockMs: white + spent,
    turnStartedAt: now,
  };
}
