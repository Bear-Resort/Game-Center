import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { useStore } from "@nanostores/react";

import { CandyBackdrop } from "@/components/CandyBackdrop";
import { GameActionBar } from "@/components/GameActionBar";
import { Button } from "@/components/ui/button";
import {
  ArrangeBag,
  type ArrangeController,
} from "@/games/tangdou/ArrangeBag";
import { BagLine } from "@/games/tangdou/BagLine";
import { CandyDisc } from "@/games/tangdou/CandyDisc";
import { ColorPicker } from "@/games/tangdou/ColorPicker";
import {
  leftoverColors,
  type TangdouColor,
  isTangdouColor,
} from "@/games/tangdou/colors";
import { useOfferCountdown } from "@/hooks/useGameClocks";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { friendlyError } from "@/lib/gameErrors";
import { getOrCreatePlayerId } from "@/lib/guest";
import { t } from "@/lib/i18n";
import { setLeaveGameHandler } from "@/lib/leaveGuard";
import { goHome, goRoom } from "@/lib/router";
import { $language } from "@/lib/states";

const OFFER_TIMEOUT_MS = 15_000;

type TrayBean = {
  id: string;
  color: TangdouColor;
  x: number;
  y: number;
};

type Props = {
  code: string;
  roomId: Id<"rooms">;
};

/** Minor shake: more beans + slower drag → stronger (still capped low). */
function shakeIntensity(count: number, speedPxMs: number) {
  const countPart = Math.min(1, count / 4) * 0.4;
  const slowPart = Math.min(1, 0.1 / (speedPxMs + 0.035)) * 0.45;
  return Math.min(0.5, 0.06 + countPart + slowPart);
}

export function TangdouPlay({ code, roomId }: Props) {
  const language = useStore($language);
  const playerId = getOrCreatePlayerId();
  const data = useQuery(api.rooms.getRoomByCode, { code });
  const game = useQuery(api.tangdou.getGame, { roomId, playerId });
  const arrangeBag = useMutation(api.tangdou.arrangeBag);
  const pickColor = useMutation(api.tangdou.pickColor);
  const discardCandies = useMutation(api.tangdou.discardCandies);
  const reportShake = useMutation(api.tangdou.reportShake);
  const resign = useMutation(api.tangdou.resign);
  const proposeRematch = useMutation(api.tangdou.proposeRematch);
  const cancelRematch = useMutation(api.tangdou.cancelRematch);
  const respondToRematch = useMutation(api.tangdou.respondToRematch);
  const touchPresence = useMutation(api.rooms.touchPresence);
  const leaveRoom = useMutation(api.rooms.leaveRoom);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<number[]>([]);
  const [shakeClass, setShakeClass] = useState("");
  const [arrangeCtrl, setArrangeCtrl] = useState<ArrangeController | null>(
    null,
  );
  const [trayBeans, setTrayBeans] = useState<TrayBean[]>([]);
  const [drag, setDrag] = useState<{
    kind: "line" | "tray";
    indices: number[];
    trayIds: string[];
    x: number;
    y: number;
  } | null>(null);
  const trayRef = useRef<HTMLDivElement>(null);
  const lastMove = useRef({ x: 0, y: 0, t: 0 });
  const speedRef = useRef(0);
  const shakeGate = useRef(0);
  const trayIdSeq = useRef(0);
  const shakeClearTimer = useRef<number | null>(null);

  useEffect(() => {
    if (!data?.room) return;
    if (data.room.status === "waiting") {
      goRoom(code);
    }
  }, [data?.room?.status, code]);

  useEffect(() => {
    void touchPresence({ roomId, playerId });
    const id = window.setInterval(() => {
      void touchPresence({ roomId, playerId });
    }, 20_000);
    return () => window.clearInterval(id);
  }, [roomId, playerId, touchPresence]);

  const mySeat = game?.seats.find((s) => s.playerId === playerId);
  const seated = !!mySeat;
  const gameOver =
    !!game &&
    (game.phase === "finished" || data?.room.status === "finished");
  const inProgress =
    !!game &&
    !gameOver &&
    (game.phase === "arrange" ||
      game.phase === "playing" ||
      game.phase === "removing") &&
    seated;

  useEffect(() => {
    if (!inProgress) {
      setLeaveGameHandler(null);
      return;
    }
    setLeaveGameHandler(async () => {
      await resign({ roomId, playerId });
    });
    return () => setLeaveGameHandler(null);
  }, [inProgress, roomId, playerId, resign]);

  useEffect(() => {
    if (!inProgress) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [inProgress]);

  useEffect(() => {
    setSelected([]);
    setDrag(null);
  }, [game?.pendingRemoval?.marked]);

  // Fresh game → reset tray, then seed unused pool candies onto tray
  useEffect(() => {
    setTrayBeans([]);
    trayIdSeq.current = 0;
  }, [game?._id]);

  useEffect(() => {
    if (!mySeat?.arranged || !mySeat.generated || !mySeat.bag) return;
    setTrayBeans((prev) => {
      if (prev.some((b) => b.id.startsWith("left-"))) return prev;
      const left = leftoverColors(mySeat.generated, mySeat.bag);
      const seeded: TrayBean[] = left.map((color, i) => {
        const col = i % 3;
        const row = Math.floor(i / 3);
        return {
          id: `left-${i}-${color}`,
          color,
          x: 22 + col * 28 + ((i * 7) % 5),
          y: 22 + row * 16 + ((i * 5) % 4),
        };
      });
      return [...seeded, ...prev.filter((b) => !b.id.startsWith("left-"))];
    });
  }, [game?._id, mySeat?.arranged, mySeat?.generated, mySeat?.bag]);

  // Opponent keeps shaking while remover drags (continuous pulses)
  useEffect(() => {
    const shake = game?.shake;
    if (!shake) return;
    if (shake.byPlayerId === playerId) return;
    const amp = 1.2 + shake.intensity * 4.5;
    document.documentElement.style.setProperty("--tangdou-shake", `${amp}px`);
    setShakeClass("tangdou-shake-loop");
    if (shakeClearTimer.current) window.clearTimeout(shakeClearTimer.current);
    shakeClearTimer.current = window.setTimeout(() => {
      setShakeClass("");
      shakeClearTimer.current = null;
    }, 220);
    return () => {
      if (shakeClearTimer.current) window.clearTimeout(shakeClearTimer.current);
    };
  }, [game?.shake?.at, game?.shake?.intensity, game?.shake?.byPlayerId, playerId]);

  const observerCount = data?.observerCount ?? data?.observers?.length ?? 0;
  const rematch = data?.room.pendingRematch ?? null;
  const offerCountdown = useOfferCountdown(
    rematch ? rematch.at : null,
    OFFER_TIMEOUT_MS,
  );
  const iProposedRematch = !!rematch && rematch.byPlayerId === playerId;
  const theyProposedRematch =
    !!rematch && rematch.byPlayerId !== playerId && seated;
  const seatedCount = (data?.players ?? []).filter(
    (p) => p.role !== "observer",
  ).length;
  const canRematch =
    seated &&
    game?.endReason !== "resign" &&
    seatedCount >= 2;

  const pending = game?.pendingRemoval;
  const iRemove = !!pending && pending.targetPlayerId === playerId;
  const markedCount = pending ? pending.marked.length : 0;
  const clearedIndices = pending?.clearedIndices ?? [];
  const isPicker = game?.pickerPlayerId === playerId;

  useEffect(() => {
    if (!clearedIndices.length) return;
    setSelected((prev) => prev.filter((i) => !clearedIndices.includes(i)));
  }, [clearedIndices.join(",")]);

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(friendlyError(e, language));
    } finally {
      setBusy(false);
    }
  }

  async function runAttack(color: TangdouColor) {
    void run(() => pickColor({ roomId, playerId, color }));
  }

  function toggleIndex(i: number) {
    setSelected((prev) =>
      prev.includes(i) ? prev.filter((x) => x !== i) : [...prev, i].sort((a, b) => a - b),
    );
  }

  function pulseShake(count: number) {
    const intensity = shakeIntensity(count, speedRef.current);
    if (performance.now() - shakeGate.current < 55) return;
    shakeGate.current = performance.now();
    void reportShake({ roomId, playerId, intensity });
  }

  function clientToTrayPct(clientX: number, clientY: number) {
    const tray = trayRef.current;
    if (!tray) return { x: 50, y: 50 };
    const r = tray.getBoundingClientRect();
    return {
      x: Math.max(12, Math.min(88, ((clientX - r.left) / r.width) * 100)),
      y: Math.max(14, Math.min(90, ((clientY - r.top) / r.height) * 100)),
    };
  }

  function beginRemoveDrag(e: React.PointerEvent, indices: number[]) {
    if (!iRemove || indices.length === 0 || busy) return;
    e.preventDefault();
    lastMove.current = { x: e.clientX, y: e.clientY, t: performance.now() };
    speedRef.current = 0.02;
    setDrag({
      kind: "line",
      indices,
      trayIds: [],
      x: e.clientX,
      y: e.clientY,
    });
    pulseShake(indices.length);
  }

  function beginTrayDrag(e: React.PointerEvent, id: string) {
    if (busy || !seated) return;
    if (game?.phase !== "removing" && game?.phase !== "playing") return;
    e.preventDefault();
    e.stopPropagation();
    lastMove.current = { x: e.clientX, y: e.clientY, t: performance.now() };
    speedRef.current = 0.02;
    setDrag({
      kind: "tray",
      indices: [],
      trayIds: [id],
      x: e.clientX,
      y: e.clientY,
    });
    pulseShake(1);
  }

  function onDragMove(e: React.PointerEvent) {
    if (!drag) return;
    const now = performance.now();
    const dt = Math.max(8, now - lastMove.current.t);
    const dist = Math.hypot(
      e.clientX - lastMove.current.x,
      e.clientY - lastMove.current.y,
    );
    speedRef.current = speedRef.current * 0.5 + (dist / dt) * 0.5;
    lastMove.current = { x: e.clientX, y: e.clientY, t: now };
    setDrag({ ...drag, x: e.clientX, y: e.clientY });

    if (drag.kind === "tray") {
      const pct = clientToTrayPct(e.clientX, e.clientY);
      setTrayBeans((prev) =>
        prev.map((b) =>
          drag.trayIds.includes(b.id) ? { ...b, x: pct.x, y: pct.y } : b,
        ),
      );
    }

    const count =
      drag.kind === "line" ? drag.indices.length : drag.trayIds.length;
    pulseShake(Math.max(1, count));
  }

  function onDragEnd(e: React.PointerEvent) {
    if (!drag || !mySeat) return;
    const tray = trayRef.current?.getBoundingClientRect();
    const over =
      tray &&
      e.clientX >= tray.left - 8 &&
      e.clientX <= tray.right + 8 &&
      e.clientY >= tray.top - 8 &&
      e.clientY <= tray.bottom + 8;

    if (drag.kind === "line" && over) {
      const colors = drag.indices
        .map((i) => mySeat.bag[i])
        .filter(isTangdouColor) as TangdouColor[];
      const intensity = shakeIntensity(colors.length, speedRef.current);
      const pct = clientToTrayPct(e.clientX, e.clientY);
      const added: TrayBean[] = colors.map((color, i) => {
        trayIdSeq.current += 1;
        return {
          id: `tray-${trayIdSeq.current}`,
          color,
          x: Math.max(12, Math.min(88, pct.x + (i % 3) * 6 - 6)),
          y: Math.max(14, Math.min(90, pct.y + Math.floor(i / 3) * 8)),
        };
      });
      setTrayBeans((prev) => [...prev, ...added]);
      void run(() =>
        discardCandies({ roomId, playerId, colors, intensity }),
      );
      setSelected([]);
    }

    if (drag.kind === "tray") {
      const pct = clientToTrayPct(e.clientX, e.clientY);
      setTrayBeans((prev) =>
        prev.map((b) =>
          drag.trayIds.includes(b.id) ? { ...b, x: pct.x, y: pct.y } : b,
        ),
      );
      pulseShake(drag.trayIds.length);
    }

    setDrag(null);
  }

  if (data === undefined || game === undefined) {
    return (
      <main className="flex h-[calc(100svh-3.5rem)] items-center justify-center text-muted-foreground">
        {t("reconnecting", language)}
      </main>
    );
  }

  if (data === null || !game) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-16">
        <p className="text-destructive">{t("roomNotFound", language)}</p>
        <Button className="mt-4" type="button" onClick={() => goHome()}>
          {t("backHome", language)}
        </Button>
      </main>
    );
  }

  let statusText = t("reconnecting", language);
  if (gameOver && theyProposedRematch) {
    statusText = t("rematchPendingThem", language);
  } else if (gameOver && iProposedRematch) {
    statusText = t("rematchPendingYou", language);
  } else if (gameOver) {
    const winnerName =
      data.players.find((p) => p.playerId === game.winnerPlayerId)
        ?.displayName ?? "—";
    const reason =
      game.endReason === "bag_empty" || game.endReason === "color_cleared"
        ? t("bagEmptyWin", language)
        : game.endReason === "resign"
          ? t("byResign", language)
          : "";
    statusText = `${t("gameOver", language)} · ${winnerName}${
      game.winnerPlayerId === playerId ? ` (${t("you", language)})` : ""
    } ${reason}`;
  } else if (!seated) {
    statusText = t("spectator", language);
  } else if (game.phase === "arrange") {
    statusText = mySeat?.arranged
      ? t("waitingArrange", language)
      : t("arrangeBag", language);
  } else if (game.phase === "removing") {
    statusText = iRemove
      ? t("dragMarkedAway", language)
      : t("waitingRemove", language);
  } else if (isPicker) {
    statusText = t("yourPick", language);
  } else {
    statusText = t("opponentPicks", language);
  }

  const countdownLabel = t("rematchAutoReject", language).replace(
    "{n}",
    String(offerCountdown.remainingSec),
  );

  const dragColors: TangdouColor[] =
    drag?.kind === "line" && mySeat
      ? (drag.indices
          .map((i) => mySeat.bag[i])
          .filter(isTangdouColor) as TangdouColor[])
      : drag?.kind === "tray"
        ? trayBeans
            .filter((b) => drag.trayIds.includes(b.id))
            .map((b) => b.color)
        : [];

  return (
    <main
      className="relative flex h-[calc(100svh-3.5rem)] flex-col overflow-hidden bg-[#6e4c2c]"
      onPointerMove={onDragMove}
      onPointerUp={onDragEnd}
      onPointerCancel={onDragEnd}
    >
      <div
        className={`pointer-events-none absolute inset-0 z-0 overflow-hidden ${shakeClass}`}
        aria-hidden
      >
        <CandyBackdrop play />
      </div>
      <div className="relative z-[1] flex min-h-0 flex-1 flex-col gap-3 px-3 pb-[5.5rem] pt-3 md:px-4">
        <div className="flex h-14 shrink-0 flex-col justify-center rounded-xl border border-white/15 bg-black/35 px-3 shadow-sm backdrop-blur-md">
          <div className="text-[10px] font-medium uppercase tracking-wide text-white/55">
            {t("status", language)}
          </div>
          <p
            className={`mt-0.5 truncate text-sm font-medium ${
              error ? "text-red-300" : "text-white"
            }`}
            role={error ? "alert" : undefined}
          >
            {error ?? statusText}
          </p>
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          {game.phase === "arrange" ? (
            mySeat && !mySeat.arranged ? (
              <ArrangeBag
                generated={mySeat.generated}
                busy={busy}
                onController={setArrangeCtrl}
                onConfirm={(bag) =>
                  void run(() => arrangeBag({ roomId, playerId, bag }))
                }
              />
            ) : (
              <div className="mx-auto flex h-full min-h-0 w-full max-w-lg flex-col gap-2 overflow-hidden">
                <div className="grid min-h-0 flex-1 grid-cols-[10.5rem_auto] items-stretch justify-center gap-5 sm:grid-cols-[12rem_auto] sm:gap-7">
                  <div className="tangdou-tray relative h-full min-h-0 overflow-hidden rounded-2xl border border-dashed border-primary/30 bg-card/95">
                    <div className="pointer-events-none absolute left-2 top-2 z-10 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                      {t("candyTray", language)}
                    </div>
                    {trayBeans.map((bean) => (
                      <CandyDisc
                        key={bean.id}
                        color={bean.color}
                        size="md"
                        className="absolute z-[1]"
                        style={{
                          left: `${bean.x}%`,
                          top: `${bean.y}%`,
                          transform: "translate(-50%, -50%)",
                        }}
                      />
                    ))}
                  </div>
                  <BagLine
                    bag={mySeat?.bag ?? ""}
                    label={t("yourLine", language)}
                  />
                </div>
                <p className="shrink-0 text-center text-sm text-muted-foreground">
                  {t("waitingArrange", language)}
                </p>
              </div>
            )
          ) : (
            <div className="mx-auto flex h-full min-h-0 w-full max-w-lg flex-col gap-2 overflow-hidden">
              <div className="grid min-h-0 flex-1 grid-cols-[10.5rem_auto] items-stretch justify-center gap-5 sm:grid-cols-[12rem_auto] sm:gap-7">
                <div
                  ref={trayRef}
                  className={`tangdou-tray relative h-full min-h-0 overflow-hidden rounded-2xl border border-dashed ${
                    iRemove
                      ? "border-primary/40 bg-card/95"
                      : "border-primary/30 bg-card/95"
                  }`}
                >
                  <div className="pointer-events-none absolute left-2 top-2 z-10 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                    {t("candyTray", language)}
                  </div>
                  {trayBeans.map((bean) => {
                    const hiding =
                      drag?.kind === "tray" && drag.trayIds.includes(bean.id);
                    return (
                      <CandyDisc
                        key={bean.id}
                        color={bean.color}
                        size="md"
                        className={`absolute z-[1] ${
                          hiding ? "opacity-0" : ""
                        }`}
                        style={{
                          left: `${bean.x}%`,
                          top: `${bean.y}%`,
                          transform: "translate(-50%, -50%)",
                        }}
                        onPointerDown={
                          !busy &&
                          seated &&
                          (game.phase === "removing" ||
                            game.phase === "playing")
                            ? (e) => beginTrayDrag(e, bean.id)
                            : undefined
                        }
                      />
                    );
                  })}
                </div>

                <BagLine
                  bag={mySeat?.bag ?? ""}
                  label={t("yourLine", language)}
                  markedCount={iRemove ? markedCount : 0}
                  emptyIndices={iRemove ? clearedIndices : []}
                  selectedIndices={iRemove ? selected : []}
                  interactive={iRemove && !busy}
                  onToggleIndex={(i) => {
                    if (clearedIndices.includes(i)) return;
                    toggleIndex(i);
                  }}
                  onDragMarked={(e, indices) =>
                    beginRemoveDrag(
                      e,
                      indices.filter((i) => !clearedIndices.includes(i)),
                    )
                  }
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {drag && dragColors.length > 0 ? (
        <div
          className="pointer-events-none fixed z-50 flex -translate-x-1/2 -translate-y-1/2 flex-col gap-1"
          style={{ left: drag.x, top: drag.y }}
        >
          {dragColors.map((c, i) => (
            <CandyDisc key={i} color={c} size="md" className="shadow-xl" />
          ))}
        </div>
      ) : null}

      <GameActionBar
        observers={observerCount}
        wide={
          (game.phase === "playing" && isPicker) ||
          (game.phase === "removing" && iRemove)
        }
        progress={
          rematch ? offerCountdown.remainingMs / OFFER_TIMEOUT_MS : null
        }
      >
        {gameOver && theyProposedRematch ? (
          <>
            <span className="w-full text-center text-xs font-medium tabular-nums text-muted-foreground sm:w-auto">
              {countdownLabel}
            </span>
            <Button
              type="button"
              disabled={busy}
              onClick={() =>
                void run(() =>
                  respondToRematch({ roomId, playerId, accept: true }),
                )
              }
            >
              {t("acceptOffer", language)}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() =>
                void run(() =>
                  respondToRematch({ roomId, playerId, accept: false }),
                )
              }
            >
              {t("declineOffer", language)}
            </Button>
            <Button type="button" variant="ghost" onClick={() => goHome()}>
              {t("backHome", language)}
            </Button>
          </>
        ) : gameOver && iProposedRematch ? (
          <>
            <span className="w-full text-center text-xs font-medium tabular-nums text-muted-foreground sm:w-auto">
              {countdownLabel}
            </span>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() =>
                void run(() => cancelRematch({ roomId, playerId }))
              }
            >
              {t("cancelOffer", language)}
            </Button>
            <Button type="button" variant="ghost" onClick={() => goHome()}>
              {t("backHome", language)}
            </Button>
          </>
        ) : gameOver ? (
          <>
            {canRematch ? (
              <Button
                type="button"
                disabled={busy}
                onClick={() =>
                  void run(() => proposeRematch({ roomId, playerId }))
                }
              >
                {t("playAgain", language)}
              </Button>
            ) : null}
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                void leaveRoom({ roomId, playerId });
                goHome();
              }}
            >
              {t("backHome", language)}
            </Button>
          </>
        ) : !seated ? (
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              void leaveRoom({ roomId, playerId });
              goHome();
            }}
          >
            {t("backHome", language)}
          </Button>
        ) : game.phase === "arrange" && mySeat && !mySeat.arranged ? (
          <>
            <Button
              type="button"
              variant="ghost"
              disabled={busy || !arrangeCtrl?.hasAny}
              onClick={() => arrangeCtrl?.clear()}
            >
              {t("clearBag", language)}
            </Button>
            <Button
              type="button"
              disabled={busy || !arrangeCtrl?.canConfirm}
              onClick={() => arrangeCtrl?.confirm()}
            >
              {t("confirmBag", language)}
              {arrangeCtrl
                ? ` (${arrangeCtrl.filled}/${arrangeCtrl.total})`
                : ""}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={busy}
              onClick={() => void run(() => resign({ roomId, playerId }))}
            >
              {t("resign", language)}
            </Button>
          </>
        ) : game.phase === "arrange" ? (
          <Button
            type="button"
            variant="destructive"
            disabled={busy}
            onClick={() => void run(() => resign({ roomId, playerId }))}
          >
            {t("resign", language)}
          </Button>
        ) : game.phase === "playing" || game.phase === "removing" ? (
          <>
            {game.phase === "playing" && isPicker ? (
              <ColorPicker
                disabled={busy}
                onPick={(color: TangdouColor) => void runAttack(color)}
              />
            ) : null}
            {iRemove && selected.length > 0 ? (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onPointerDown={(e) => beginRemoveDrag(e, selected)}
              >
                {t("dragToTray", language)} ({selected.length})
              </Button>
            ) : null}
            <Button
              type="button"
              variant="destructive"
              disabled={busy}
              onClick={() => void run(() => resign({ roomId, playerId }))}
            >
              {t("resign", language)}
            </Button>
          </>
        ) : null}
      </GameActionBar>
    </main>
  );
}
