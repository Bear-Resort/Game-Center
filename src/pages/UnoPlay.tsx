import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { useStore } from "@nanostores/react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { GameActionBar } from "@/components/GameActionBar";
import { UnoCardBackdrop } from "@/components/UnoCardBackdrop";
import { Button } from "@/components/ui/button";
import { UnoCard } from "@/games/uno/UnoCard";
import { UnoColorPicker } from "@/games/uno/UnoColorPicker";
import {
  drawAmount,
  isActionCard,
  isDrawCard,
  isReverse,
  isSkip,
  type UnoColor,
} from "@/games/uno/cards";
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
const HAND_PAGE_SIZE = 30;

/** Split a visible hand page into 1–3 fan rows. */
function splitHandRows(cards: string[]): string[][] {
  const n = cards.length;
  if (n <= 8) return [cards];
  if (n <= 16) {
    const mid = Math.ceil(n / 2);
    return [cards.slice(0, mid), cards.slice(mid)];
  }
  const a = Math.ceil(n / 3);
  const b = Math.ceil((n - a) / 2);
  return [
    cards.slice(0, a),
    cards.slice(a, a + b),
    cards.slice(a + b),
  ];
}

type Props = {
  code: string;
  roomId: Id<"rooms">;
};

type FxFlash = {
  key: number;
  type: "draw" | "play";
  card?: string;
  fromOther: boolean;
};

export function UnoPlay({ code, roomId }: Props) {
  const language = useStore($language);
  const playerId = getOrCreatePlayerId();
  const data = useQuery(api.rooms.getRoomByCode, { code });
  const game = useQuery(api.uno.getGame, { roomId, playerId });
  const playCard = useMutation(api.uno.playCard);
  const drawCard = useMutation(api.uno.drawCard);
  const passTurn = useMutation(api.uno.passTurn);
  const chooseColor = useMutation(api.uno.chooseColor);
  const resign = useMutation(api.uno.resign);
  const proposeRematch = useMutation(api.uno.proposeRematch);
  const cancelRematch = useMutation(api.uno.cancelRematch);
  const respondToRematch = useMutation(api.uno.respondToRematch);
  const touchPresence = useMutation(api.rooms.touchPresence);
  const leaveRoom = useMutation(api.rooms.leaveRoom);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [handPage, setHandPage] = useState(0);
  const [fx, setFx] = useState<FxFlash | null>(null);
  const seenFx = useRef<number | null>(null);

  useEffect(() => {
    if (!data?.room) return;
    if (data.room.status === "waiting") goRoom(code);
  }, [data?.room?.status, code]);

  useEffect(() => {
    void touchPresence({ roomId, playerId });
    const id = window.setInterval(() => {
      void touchPresence({ roomId, playerId });
    }, 20_000);
    return () => window.clearInterval(id);
  }, [roomId, playerId, touchPresence]);

  useEffect(() => {
    const last = game?.lastFx;
    if (!last?.at) return;
    if (seenFx.current === last.at) return;
    seenFx.current = last.at;
    if (last.type === "pass") return;
    setFx({
      key: last.at,
      type: last.type === "play" ? "play" : "draw",
      card: last.card,
      fromOther: last.playerId !== playerId,
    });
    const tmr = window.setTimeout(() => setFx(null), 1100);
    return () => window.clearTimeout(tmr);
  }, [game?.lastFx?.at, game?.lastFx?.type, game?.lastFx?.card, game?.lastFx?.playerId, playerId]);

  const seated =
    !!game && game.seats.some((s) => s.playerId === playerId && s.hand != null);
  const gameOver = !!game && game.phase === "finished";
  const inProgress = !!game && !gameOver && seated;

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
  const canRematch = seated && seatedCount >= 2;

  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
      setSelected(null);
    } catch (e) {
      setError(friendlyError(e, language));
    } finally {
      setBusy(false);
    }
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

  const myHand = game.seats.find((s) => s.playerId === playerId)?.hand ?? [];
  const names = new Map(
    (data.players ?? []).map((p) => [p.playerId, p.displayName]),
  );

  const countdownLabel = t("rematchAutoReject", language).replace(
    "{n}",
    String(offerCountdown.remainingSec),
  );

  const canAct = game.isMyTurn && game.phase === "playing" && !busy;

  const handPageCount = Math.max(1, Math.ceil(myHand.length / HAND_PAGE_SIZE));
  const safeHandPage = Math.min(handPage, handPageCount - 1);
  const needsHandPager = myHand.length > HAND_PAGE_SIZE;
  const pageStart = safeHandPage * HAND_PAGE_SIZE;
  const visibleHand = myHand.slice(pageStart, pageStart + HAND_PAGE_SIZE);
  const handRows = splitHandRows(visibleHand);
  const handRowCount = handRows.length;

  const handPad =
    !seated
      ? "pb-[5.5rem]"
      : handRowCount >= 3
        ? "pb-[21.5rem]"
        : handRowCount === 2
          ? "pb-[17.5rem]"
          : "pb-[12.5rem]";

  return (
    <main className="relative flex h-[calc(100svh-3.5rem)] flex-col overflow-hidden bg-[#0a2e1c]">
      <UnoCardBackdrop play />
      <div
        className={`relative z-[1] flex min-h-0 flex-1 flex-col gap-3 px-3 pt-3 md:px-4 ${handPad}`}
      >
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          {game.seats.map((seat, i) => {
            const isMe = seat.playerId === playerId;
            const isCurrent = i === game.currentSeat;
            const isWinner =
              gameOver && game.winnerPlayerId === seat.playerId;
            const justDrew =
              fx?.type === "draw" &&
              game.lastFx?.playerId === seat.playerId;

            let seatStatus: string | null = null;
            if (isWinner) {
              seatStatus = t("winner", language);
            } else if (gameOver) {
              seatStatus = t("waiting", language);
            } else if (seat.uno) {
              seatStatus = t("unoAutoUno", language);
            } else if (isCurrent) {
              seatStatus = t("next", language);
            }

            return (
              <div
                key={seat.playerId}
                className={`min-w-[5.5rem] rounded-lg border px-3 py-2 text-center text-sm text-white transition backdrop-blur-sm ${
                  isCurrent && !gameOver
                    ? "border-amber-300/70 bg-amber-400/20 shadow-[0_0_0_1px_rgba(251,191,36,0.25)]"
                    : isWinner
                      ? "border-amber-200/60 bg-amber-300/15"
                      : "border-white/15 bg-black/30"
                } ${seat.eliminated ? "opacity-40" : ""} ${
                  justDrew ? "animate-pulse ring-2 ring-amber-200/50" : ""
                }`}
              >
                <div className="truncate font-medium">
                  {names.get(seat.playerId) ?? "—"}
                  {isMe ? ` (${t("you", language)})` : ""}
                </div>
                {seatStatus ? (
                  <div
                    className={`text-xs ${
                      isWinner || seat.uno
                        ? "font-bold text-amber-200"
                        : "text-white/55"
                    }`}
                  >
                    {seatStatus}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
        {error ? (
          <div className="mx-auto max-w-md truncate rounded-md bg-black/40 px-3 py-1 text-center text-xs text-red-300">
            {error}
          </div>
        ) : null}

        <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center">
          <div className="relative flex items-end gap-8">
            <div className="flex flex-col items-center gap-1">
              <UnoCard card="W" faceDown size="md" />
              <span className="text-xs font-medium text-white/60">
                {game.infiniteDraw || game.drawRemaining == null
                  ? "∞"
                  : game.drawRemaining}
              </span>
            </div>
            <div className="relative">
              {game.top ? (
                <div
                  className={
                    fx?.type === "play" ? "uno-fx-discard-hit" : undefined
                  }
                >
                  <UnoCard
                    card={game.top}
                    chosenColor={game.chosenColor}
                    size="lg"
                  />
                </div>
              ) : null}
              {fx?.type === "draw" ? (
                <div
                  key={`draw-${fx.key}`}
                  className="pointer-events-none absolute left-[-4.5rem] top-0 z-20 uno-fx-draw"
                >
                  <UnoCard card="W" faceDown size="md" />
                </div>
              ) : null}
              {fx?.type === "play" && fx.card ? (
                <div
                  key={`play-${fx.key}`}
                  className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center uno-fx-play"
                >
                  <UnoCard card={fx.card} size="lg" />
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      {seated ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-[4.6rem] z-40 flex justify-center px-2 pb-[max(0px,env(safe-area-inset-bottom))]">
          <div
            className={`uno-hand pointer-events-auto${
              handRowCount >= 3
                ? " uno-hand--triple"
                : handRowCount === 2
                  ? " uno-hand--stacked"
                  : ""
            }`}
          >
            {handRows.map((row, rowIdx) => {
              const rowLen = row.length;
              const mid = (rowLen - 1) / 2;
              const step =
                rowLen <= 1
                  ? 0
                  : Math.min(7.5, 42 / Math.max(rowLen - 1, 1));
              const indexOffset =
                pageStart +
                handRows
                  .slice(0, rowIdx)
                  .reduce((sum, r) => sum + r.length, 0);
              return (
                <div key={`row-${rowIdx}`} className="uno-hand__row">
                  {row.map((card, j) => {
                    const i = indexOffset + j;
                    const fan = (j - mid) * step;
                    const disabled =
                      !canAct ||
                      (game.pendingDraw > 0 && !isDrawCard(card)) ||
                      (game.pendingSkip && !isSkip(card));
                    return (
                      <div
                        key={`${card}-${i}-${myHand.length}`}
                        className={`uno-hand__card${selected === i ? " is-selected" : ""}${disabled ? " is-disabled" : ""}${isActionCard(card) ? " is-action" : ""}`}
                        style={{
                          ["--fan" as string]: String(fan),
                          ["--sag" as string]: `${Math.abs(fan) * 0.55}px`,
                          zIndex: selected === i ? 30 : i + 1,
                        }}
                      >
                        {isActionCard(card) ? (
                          <div className="uno-hand__tip" role="tooltip">
                            {card === "W+4"
                              ? t("unoWildDrawTip", language)
                              : card === "W"
                                ? t("unoWildTip", language)
                                : isDrawCard(card)
                                  ? t("unoDrawTip", language).replaceAll(
                                      "{n}",
                                      String(drawAmount(card)),
                                    )
                                  : isSkip(card)
                                    ? t("unoSkipTip", language)
                                    : isReverse(card)
                                      ? t("unoReverseTip", language)
                                      : ""}
                          </div>
                        ) : null}
                        <UnoCard
                          card={card}
                          selected={selected === i}
                          lift={false}
                          disabled={disabled}
                          onClick={() => {
                            if (!canAct) return;
                            if (
                              game.pendingDraw > 0 &&
                              !isDrawCard(card)
                            )
                              return;
                            if (game.pendingSkip && !isSkip(card)) return;
                            setSelected(i);
                            void run(() =>
                              playCard({
                                roomId,
                                playerId,
                                cardIndex: i,
                              }),
                            );
                          }}
                        />
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      <GameActionBar
        observers={observerCount}
        wide={game.phase === "choosingColor" && game.isMyTurn}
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
        ) : game.phase === "choosingColor" && game.isMyTurn ? (
          <UnoColorPicker
            disabled={busy}
            onPick={(color: UnoColor) =>
              void run(() => chooseColor({ roomId, playerId, color }))
            }
          />
        ) : (
          <>
            {needsHandPager ? (
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="shrink-0"
                disabled={safeHandPage <= 0}
                aria-label={t("unoHandPrev", language)}
                onClick={() => setHandPage((p) => Math.max(0, p - 1))}
              >
                <ChevronLeft className="size-4" />
              </Button>
            ) : null}
            <Button
              type="button"
              variant="secondary"
              disabled={
                !canAct ||
                game.drewThisTurn ||
                game.pendingSkip ||
                game.phase !== "playing"
              }
              onClick={() => void run(() => drawCard({ roomId, playerId }))}
            >
              {game.pendingDraw > 0
                ? `${t("unoDraw", language)} +${game.pendingDraw}`
                : t("unoDraw", language)}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={
                !canAct || (!game.drewThisTurn && !game.pendingSkip)
              }
              onClick={() => void run(() => passTurn({ roomId, playerId }))}
            >
              {t("unoPass", language)}
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={busy}
              onClick={() => void run(() => resign({ roomId, playerId }))}
            >
              {t("resign", language)}
            </Button>
            {needsHandPager ? (
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="shrink-0"
                disabled={safeHandPage >= handPageCount - 1}
                aria-label={t("unoHandNext", language)}
                onClick={() =>
                  setHandPage((p) => Math.min(handPageCount - 1, p + 1))
                }
              >
                <ChevronRight className="size-4" />
              </Button>
            ) : null}
          </>
        )}
      </GameActionBar>
    </main>
  );
}
