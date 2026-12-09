import { useEffect, useState } from "react";

function formatMs(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mm = Math.floor(totalSec / 60);
  const ss = totalSec % 60;
  return `${mm}:${ss.toString().padStart(2, "0")}`;
}

type Clocks = {
  blackClockMs?: number;
  whiteClockMs?: number;
  turnStartedAt?: number;
  nextColor: "B" | "W";
};

/** Live cumulative clocks: stored total + current turn elapsed for the side to play. */
export function useGameClocks(game: Clocks | null, running: boolean) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!running || !game) return;
    const id = window.setInterval(() => setNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, [running, game?.turnStartedAt, game?.nextColor, game?.blackClockMs, game?.whiteClockMs]);

  const blackBase = game?.blackClockMs ?? 0;
  const whiteBase = game?.whiteClockMs ?? 0;
  const turnStart = game?.turnStartedAt ?? now;
  const currentElapsed =
    running && game ? Math.max(0, now - turnStart) : 0;

  const blackMs =
    blackBase + (game?.nextColor === "B" && running ? currentElapsed : 0);
  const whiteMs =
    whiteBase + (game?.nextColor === "W" && running ? currentElapsed : 0);

  const maxMs = Math.max(blackMs, whiteMs, 1);
  const comfortMs = 180_000;

  return {
    blackMs,
    whiteMs,
    blackLabel: formatMs(blackMs),
    whiteLabel: formatMs(whiteMs),
    currentLabel: formatMs(currentElapsed),
    currentFill: Math.min(1, currentElapsed / comfortMs),
    blackFill: Math.min(1, blackMs / Math.max(maxMs, comfortMs)),
    whiteFill: Math.min(1, whiteMs / Math.max(maxMs, comfortMs)),
    toPlay: game?.nextColor ?? "B",
  };
}

export function useOfferCountdown(offerAt: number | null, timeoutMs: number) {
  const [remainingMs, setRemainingMs] = useState(timeoutMs);

  useEffect(() => {
    if (offerAt === null) {
      setRemainingMs(timeoutMs);
      return;
    }
    const tick = () => {
      const left = Math.max(0, timeoutMs - (Date.now() - offerAt));
      setRemainingMs(left);
    };
    tick();
    const id = window.setInterval(tick, 100);
    return () => window.clearInterval(id);
  }, [offerAt, timeoutMs]);

  return {
    remainingMs,
    remainingSec: Math.ceil(remainingMs / 1000),
    expired: remainingMs <= 0,
  };
}
