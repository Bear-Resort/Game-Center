import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { useStore } from "@nanostores/react";

import { GameActionBar } from "@/components/GameActionBar";
import { Button } from "@/components/ui/button";
import { GoBoard } from "@/games/go/GoBoard";
import { useGameClocks, useOfferCountdown } from "@/hooks/useGameClocks";
import { TangdouPlay } from "@/pages/TangdouPlay";
import { UnoPlay } from "@/pages/UnoPlay";
import { api } from "../../convex/_generated/api";
import { friendlyGameError } from "@/lib/gameErrors";
import { getOrCreatePlayerId } from "@/lib/guest";
import { t } from "@/lib/i18n";
import { setLeaveGameHandler } from "@/lib/leaveGuard";
import { notify } from "@/lib/notices";
import { goHome, goRoom } from "@/lib/router";
import { $confirmTap, $language } from "@/lib/states";

const OFFER_TIMEOUT_MS = 15_000;

export function Play({ code }: { code: string }) {
  const language = useStore($language);
  const data = useQuery(api.rooms.getRoomByCode, { code });
  const hadRoom = useRef(false);

  useEffect(() => {
    if (data?.room) {
      hadRoom.current = true;
      return;
    }
    if (data === null && hadRoom.current) {
      notify("roomClosedNotice", "error");
      goHome();
    }
  }, [data]);

  if (data === undefined) {
    return (
      <main className="flex h-[calc(100svh-3.5rem)] items-center justify-center text-muted-foreground">
        {t("reconnecting", language)}
      </main>
    );
  }

  if (data === null) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-16">
        <p className="text-destructive">{t("roomNotFound", language)}</p>
        <Button className="mt-4" type="button" onClick={() => goHome()}>
          {t("backHome", language)}
        </Button>
      </main>
    );
  }

  if (data.room.gameType === "tangdou") {
    return <TangdouPlay code={code} roomId={data.room._id} />;
  }

  if (data.room.gameType === "uno") {
    return <UnoPlay code={code} roomId={data.room._id} />;
  }

  return <GoPlay code={code} />;
}

function GoPlay({ code }: { code: string }) {
  const language = useStore($language);
  const confirmTap = useStore($confirmTap);
  const playerId = getOrCreatePlayerId();
  const data = useQuery(api.rooms.getRoomByCode, { code });
  const game = useQuery(
    api.go.getGame,
    data?.room ? { roomId: data.room._id } : "skip",
  );
  const playMove = useMutation(api.go.playMove);
  const pass = useMutation(api.go.pass);
  const resign = useMutation(api.go.resign);
  const proposeScore = useMutation(api.go.proposeScore);
  const proposeDraw = useMutation(api.go.proposeDraw);
  const cancelOffer = useMutation(api.go.cancelOffer);
  const respondToOffer = useMutation(api.go.respondToOffer);
  const proposeRematch = useMutation(api.go.proposeRematch);
  const cancelRematch = useMutation(api.go.cancelRematch);
  const respondToRematch = useMutation(api.go.respondToRematch);
  const touchPresence = useMutation(api.rooms.touchPresence);
  const leaveRoom = useMutation(api.rooms.leaveRoom);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!data?.room) return;
    if (data.room.status === "waiting") {
      goRoom(code);
    }
  }, [data?.room?.status, code]);

  useEffect(() => {
    if (!data?.room) return;
    const roomId = data.room._id;
    void touchPresence({ roomId, playerId });
    const id = window.setInterval(() => {
      void touchPresence({ roomId, playerId });
    }, 20_000);
    return () => window.clearInterval(id);
  }, [data?.room?._id, playerId, touchPresence]);

  const me = data?.players.find((p) => p.playerId === playerId);
  const observerCount = data?.observerCount ?? data?.observers?.length ?? 0;
  const myColor = me?.side === "black" ? "B" : me?.side === "white" ? "W" : null;
  const gameOver = !!game && (!!game.endReason || data?.room.status === "finished");
  const inProgress = !!game && !gameOver && data?.room.status === "playing" && !!myColor;
  const isMyTurn =
    !!game && !gameOver && myColor !== null && game.nextColor === myColor;
  const interactive = isMyTurn && !busy;
  const clocks = useGameClocks(
    game
      ? {
          blackClockMs: game.blackClockMs,
          whiteClockMs: game.whiteClockMs,
          turnStartedAt: game.turnStartedAt,
          nextColor: game.nextColor,
        }
      : null,
    !!game && !gameOver,
  );

  const offer = game?.pendingOffer ?? null;
  const rematch = data?.room.pendingRematch ?? null;
  const pendingAt = offer?.at ?? rematch?.at ?? null;
  const offerCountdown = useOfferCountdown(pendingAt, OFFER_TIMEOUT_MS);
  const iProposed = !!offer && offer.byPlayerId === playerId;
  const theyProposed = !!offer && offer.byPlayerId !== playerId && !!myColor;
  const iProposedRematch = !!rematch && rematch.byPlayerId === playerId;
  const theyProposedRematch =
    !!rematch && rematch.byPlayerId !== playerId && !!myColor;
  const seatedCount = (data?.players ?? []).filter(
    (p) => p.role !== "observer",
  ).length;
  const canRematch =
    !!myColor &&
    game?.endReason !== "resign" &&
    seatedCount >= 2;

  useEffect(() => {
    if (!inProgress || !data?.room) {
      setLeaveGameHandler(null);
      return;
    }
    const roomId = data.room._id;
    setLeaveGameHandler(async () => {
      await resign({ roomId, playerId });
    });
    return () => setLeaveGameHandler(null);
  }, [inProgress, data?.room?._id, playerId, resign]);

  useEffect(() => {
    if (!inProgress) return;
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [inProgress]);

  if (data === undefined || (data && data.room.status !== "waiting" && game === undefined)) {
    return (
      <main className="flex h-[calc(100svh-3.5rem)] items-center justify-center text-muted-foreground">
        {t("reconnecting", language)}
      </main>
    );
  }

  if (data === null) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-16">
        <p className="text-destructive">{t("roomNotFound", language)}</p>
        <Button className="mt-4" type="button" onClick={() => goHome()}>
          {t("backHome", language)}
        </Button>
      </main>
    );
  }

  async function run(action: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(friendlyGameError(e, language));
    } finally {
      setBusy(false);
    }
  }

  let statusText = t("reconnecting", language);
  if (game) {
    if (gameOver && theyProposedRematch) {
      statusText = t("rematchPendingThem", language);
    } else if (gameOver && iProposedRematch) {
      statusText = t("rematchPendingYou", language);
    } else if (gameOver) {
      const result =
        game.winner === "B"
          ? `${t("winner", language)}: ${t("black", language)}`
          : game.winner === "W"
            ? `${t("winner", language)}: ${t("white", language)}`
            : t("draw", language);
      const reason =
        game.endReason === "resign"
          ? ` ${t("byResign", language)}`
          : game.endReason === "double_pass"
            ? ` ${t("byDoublePass", language)}`
            : game.endReason === "scored"
              ? ` ${t("byScore", language)}`
              : game.endReason === "draw"
                ? ` ${t("byDraw", language)}`
                : "";
      statusText = `${t("gameOver", language)} · ${result}${reason}`;
    } else if (offer?.type === "score") {
      statusText = iProposed
        ? t("offerScorePendingYou", language)
        : t("offerScorePendingThem", language);
    } else if (offer?.type === "draw") {
      statusText = iProposed
        ? t("offerDrawPendingYou", language)
        : t("offerDrawPendingThem", language);
    } else if (isMyTurn) {
      statusText = confirmTap
        ? t("confirmTapHintShort", language)
        : t("yourTurn", language);
    } else if (myColor) {
      statusText = t("opponentTurn", language);
    } else {
      statusText = t("spectator", language);
    }
  }

  const canAct = !!myColor && !!game && !gameOver;
  const activeIsBlack = clocks.toPlay === "B";
  const showOfferProgress = !!(offer || rematch);
  const countdownLabel = t(
    rematch ? "rematchAutoReject" : "offerAutoAccept",
    language,
  ).replace("{n}", String(offerCountdown.remainingSec));

  const youMs =
    myColor === "B"
      ? clocks.blackMs
      : myColor === "W"
        ? clocks.whiteMs
        : clocks.blackMs;
  const themMs =
    myColor === "B"
      ? clocks.whiteMs
      : myColor === "W"
        ? clocks.blackMs
        : clocks.whiteMs;
  const youLabel =
    myColor === "B"
      ? clocks.blackLabel
      : myColor === "W"
        ? clocks.whiteLabel
        : clocks.blackLabel;
  const themLabel =
    myColor === "B"
      ? clocks.whiteLabel
      : myColor === "W"
        ? clocks.blackLabel
        : clocks.whiteLabel;
  const leftName = myColor
    ? t("you", language)
    : t("black", language);
  const rightName = myColor
    ? t("opponent", language)
    : t("white", language);
  const timeTotal = Math.max(youMs + themMs, 1);
  const youShare = Math.min(1, Math.max(0, youMs / timeTotal));
  const youIsToPlay =
    !!myColor &&
    ((myColor === "B" && activeIsBlack) || (myColor === "W" && !activeIsBlack));

  return (
    <main className="relative flex h-[calc(100svh-3.5rem)] flex-col overflow-hidden">
      <div className="flex min-h-0 flex-1 gap-3 px-3 pb-[5.5rem] pt-3 md:gap-4 md:px-4">
        <aside className="flex w-[4.5rem] shrink-0 flex-col gap-3 sm:w-44 md:w-52">
          <div className="rounded-xl border bg-card/90 p-2 shadow-sm sm:p-3">
            <div className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground sm:text-xs">
              {t("turnTimer", language)}
            </div>
            <div className="font-display mt-1 text-lg font-semibold tabular-nums text-primary sm:text-2xl">
              {clocks.currentLabel}
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary transition-[width] duration-200"
                style={{ width: `${Math.round(clocks.currentFill * 100)}%` }}
              />
            </div>
            <div className="mt-2 hidden text-xs text-muted-foreground sm:block">
              {game && !gameOver
                ? `${t("toPlay", language)}: ${
                    activeIsBlack ? t("black", language) : t("white", language)
                  }`
                : "—"}
            </div>

            <div className="mt-3 border-t border-border/50 pt-3">
              <div className="mb-1.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground sm:text-xs">
                {t("timeShare", language)}
              </div>
              <div className="flex items-end justify-between gap-1 text-[10px] sm:text-xs">
                <div className="min-w-0">
                  <div
                    className={
                      youIsToPlay || (!myColor && activeIsBlack)
                        ? "font-semibold text-foreground"
                        : "text-muted-foreground"
                    }
                  >
                    {leftName}
                  </div>
                  <div className="tabular-nums font-medium text-foreground">
                    {youLabel}
                  </div>
                </div>
                <div className="min-w-0 text-right">
                  <div
                    className={
                      (!youIsToPlay && !!myColor) || (!myColor && !activeIsBlack)
                        ? "font-semibold text-foreground"
                        : "text-muted-foreground"
                    }
                  >
                    {rightName}
                  </div>
                  <div className="tabular-nums font-medium text-foreground">
                    {themLabel}
                  </div>
                </div>
              </div>
              <div
                className="mt-2 flex h-2 overflow-hidden rounded-full bg-muted"
                role="img"
                aria-label={`${leftName} ${youLabel}, ${rightName} ${themLabel}`}
              >
                <div
                  className="h-full bg-foreground/85 transition-[width] duration-200"
                  style={{ width: `${Math.round(youShare * 1000) / 10}%` }}
                />
                <div
                  className="h-full flex-1 bg-primary/65 transition-[flex-grow] duration-200"
                />
              </div>
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto rounded-xl border bg-card/90 p-2 shadow-sm sm:p-3">
            <div className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground sm:text-xs">
              {t("status", language)}
            </div>
            <p className="mt-1 text-xs font-medium leading-snug text-foreground sm:text-sm">
              {statusText}
            </p>
            {showOfferProgress ? (
              <p className="mt-2 text-xs font-semibold tabular-nums text-primary">
                {countdownLabel}
              </p>
            ) : null}
            <div className="mt-3 space-y-1 text-[11px] text-muted-foreground sm:text-xs">
              <div className="hidden sm:block">
                {t("go", language)} · {code}
              </div>
              <div className="hidden sm:block">
                {me?.side
                  ? me.side === "black"
                    ? t("black", language)
                    : t("white", language)
                  : t("spectator", language)}
              </div>
              {game ? (
                <div>
                  {t("captures", language)} — {t("black", language)} {game.blackCaptures} /{" "}
                  {t("white", language)} {game.whiteCaptures}
                </div>
              ) : null}
              {game && gameOver && game.blackScore != null && game.whiteScore != null ? (
                <div className="space-y-1 border-t border-border/60 pt-2 text-foreground">
                  <div className="font-medium">
                    {t("scoreLine", language)} {t("byScore", language)}
                  </div>
                  <div>
                    {t("black", language)} {game.blackScore}
                    {game.blackTerritory != null
                      ? ` (${t("territory", language)} ${game.blackTerritory})`
                      : ""}
                  </div>
                  <div>
                    {t("white", language)} {game.whiteScore}
                    {game.whiteTerritory != null
                      ? ` (${t("territory", language)} ${game.whiteTerritory})`
                      : ""}
                    {game.komi != null ? ` · ${t("komi", language)} ${game.komi}` : ""}
                  </div>
                </div>
              ) : null}
            </div>
            {error ? (
              <p className="mt-2 text-xs leading-snug text-destructive" role="alert">
                {error}
              </p>
            ) : null}
          </div>
        </aside>

        <section className="flex min-h-0 min-w-0 flex-1 items-center justify-center">
          {game ? (
            <div className="flex h-full max-h-full w-full max-w-[min(100%,calc(100svh-3.5rem-5.5rem-1.5rem))] items-center justify-center">
              <GoBoard
                board={game.board}
                boardSize={game.boardSize}
                interactive={interactive}
                previewColor={game.nextColor}
                confirmTap={confirmTap}
                onPlay={(x, y) =>
                  void run(() =>
                    playMove({ roomId: data.room._id, playerId, x, y }),
                  )
                }
              />
            </div>
          ) : (
            <p className="text-muted-foreground">{t("reconnecting", language)}</p>
          )}
        </section>
      </div>

      <GameActionBar
        observers={observerCount}
        progress={
          showOfferProgress
            ? offerCountdown.remainingMs / OFFER_TIMEOUT_MS
            : null
        }
      >
        {gameOver && theyProposedRematch ? (
          <>
            <span className="w-full text-center text-xs font-medium tabular-nums text-muted-foreground sm:w-auto">
              {countdownLabel}
            </span>
            <Button
              type="button"
              variant="default"
              className="min-w-24"
              disabled={busy}
              onClick={() =>
                void run(() =>
                  respondToRematch({
                    roomId: data.room._id,
                    playerId,
                    accept: true,
                  }),
                )
              }
            >
              {t("acceptOffer", language)}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-w-24"
              disabled={busy}
              onClick={() =>
                void run(() =>
                  respondToRematch({
                    roomId: data.room._id,
                    playerId,
                    accept: false,
                  }),
                )
              }
            >
              {t("declineOffer", language)}
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="min-w-24"
              disabled={busy}
              onClick={() => goHome()}
            >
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
              className="min-w-28"
              disabled={busy}
              onClick={() =>
                void run(() =>
                  cancelRematch({ roomId: data.room._id, playerId }),
                )
              }
            >
              {t("cancelOffer", language)}
            </Button>
            <Button
              type="button"
              variant="ghost"
              className="min-w-24"
              disabled={busy}
              onClick={() => goHome()}
            >
              {t("backHome", language)}
            </Button>
          </>
        ) : gameOver ? (
          <>
            {canRematch ? (
              <Button
                type="button"
                variant="default"
                className="min-w-28"
                disabled={busy}
                onClick={() =>
                  void run(() =>
                    proposeRematch({ roomId: data.room._id, playerId }),
                  )
                }
              >
                {t("playAgain", language)}
              </Button>
            ) : null}
            <Button
              type="button"
              variant="outline"
              className="min-w-28"
              disabled={busy}
              onClick={() => {
                void leaveRoom({ roomId: data.room._id, playerId });
                goHome();
              }}
            >
              {t("backHome", language)}
            </Button>
          </>
        ) : theyProposed ? (
          <>
            <span className="w-full text-center text-xs font-medium tabular-nums text-muted-foreground sm:w-auto">
              {countdownLabel}
            </span>
            <Button
              type="button"
              variant="default"
              className="min-w-24"
              disabled={busy}
              onClick={() =>
                void run(() =>
                  respondToOffer({
                    roomId: data.room._id,
                    playerId,
                    accept: true,
                  }),
                )
              }
            >
              {t("acceptOffer", language)}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-w-24"
              disabled={busy}
              onClick={() =>
                void run(() =>
                  respondToOffer({
                    roomId: data.room._id,
                    playerId,
                    accept: false,
                  }),
                )
              }
            >
              {t("declineOffer", language)}
            </Button>
          </>
        ) : iProposed ? (
          <>
            <span className="w-full text-center text-xs font-medium tabular-nums text-muted-foreground sm:w-auto">
              {countdownLabel}
            </span>
            <Button
              type="button"
              variant="outline"
              className="min-w-28"
              disabled={busy}
              onClick={() =>
                void run(() =>
                  cancelOffer({ roomId: data.room._id, playerId }),
                )
              }
            >
              {t("cancelOffer", language)}
            </Button>
          </>
        ) : !myColor ? (
          <Button
            type="button"
            variant="outline"
            className="min-w-28"
            onClick={() => {
              if (data?.room) {
                void leaveRoom({ roomId: data.room._id, playerId });
              }
              goHome();
            }}
          >
            {t("backHome", language)}
          </Button>
        ) : (
          <>
            <Button
              type="button"
              variant="secondary"
              className="min-w-24"
              disabled={!canAct || busy || !isMyTurn}
              onClick={() =>
                void run(() => pass({ roomId: data.room._id, playerId }))
              }
            >
              {t("pass", language)}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-w-28"
              disabled={!canAct || busy || !!offer}
              onClick={() =>
                void run(() =>
                  proposeScore({ roomId: data.room._id, playerId }),
                )
              }
            >
              {t("endAndScore", language)}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="min-w-24"
              disabled={!canAct || busy || !!offer}
              onClick={() =>
                void run(() =>
                  proposeDraw({ roomId: data.room._id, playerId }),
                )
              }
            >
              {t("proposeDraw", language)}
            </Button>
            <Button
              type="button"
              variant="destructive"
              className="min-w-24"
              disabled={!canAct || busy}
              onClick={() =>
                void run(() => resign({ roomId: data.room._id, playerId }))
              }
            >
              {t("resign", language)}
            </Button>
          </>
        )}
      </GameActionBar>
    </main>
  );
}
