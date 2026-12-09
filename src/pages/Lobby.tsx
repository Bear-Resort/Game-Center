import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { useStore } from "@nanostores/react";
import { Eye } from "lucide-react";

import { ColorFlip } from "@/games/go/ColorFlip";
import { CandyBackdrop } from "@/components/CandyBackdrop";
import { GoStoneBackdrop } from "@/components/GoStoneBackdrop";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { api } from "../../convex/_generated/api";
import {
  ensureDisplayName,
  getOrCreatePlayerId,
} from "@/lib/guest";
import { friendlyError } from "@/lib/gameErrors";
import { t } from "@/lib/i18n";
import {
  askLeaveConfirm,
  requestLeave,
  setLeaveGuard,
} from "@/lib/leaveGuard";
import { notify } from "@/lib/notices";
import { goHome, goPlay } from "@/lib/router";
import { $language } from "@/lib/states";

type ColorAssign = "host_black" | "host_white" | "random";

export function Lobby({ code }: { code: string }) {
  const language = useStore($language);
  const playerId = getOrCreatePlayerId();
  const data = useQuery(api.rooms.getRoomByCode, { code });
  const startGoGame = useMutation(api.go.startGoGame);
  const startTangdou = useMutation(api.tangdou.startTangdou);
  const setColorAssign = useMutation(api.rooms.setColorAssign);
  const setBoardSize = useMutation(api.rooms.setBoardSize);
  const setBagSize = useMutation(api.rooms.setBagSize);
  const joinRoom = useMutation(api.rooms.joinRoom);
  const leaveRoom = useMutation(api.rooms.leaveRoom);
  const closeRoom = useMutation(api.rooms.closeRoom);
  const kickPlayer = useMutation(api.rooms.kickPlayer);
  const touchPresence = useMutation(api.rooms.touchPresence);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [removedIds, setRemovedIds] = useState<string[]>([]);
  const [flip, setFlip] = useState<{
    result: "black" | "white";
    youAreBlack: boolean;
  } | null>(null);
  const joinAttempted = useRef(false);
  const wasSeated = useRef(false);
  const flipHandled = useRef<number | null>(null);
  const leavingRef = useRef(false);

  const finishFlip = useCallback(() => {
    setFlip(null);
    goPlay(code);
  }, [code]);

  useEffect(() => {
    if (!data?.room) return;
    if (data.room.status !== "playing" && data.room.status !== "finished") {
      return;
    }
    const seated = data.players.some((p) => p.playerId === playerId);
    const reveal = data.room.colorFlip;
    if (
      seated &&
      reveal &&
      data.room.status === "playing" &&
      flipHandled.current !== reveal.revealedAt
    ) {
      flipHandled.current = reveal.revealedAt;
      const youAreBlack = reveal.blackPlayerId === playerId;
      setFlip({
        result: youAreBlack ? "black" : "white",
        youAreBlack,
      });
      return;
    }
    if (!flip) {
      goPlay(code);
    }
  }, [data?.room, data?.players, code, playerId, flip]);

  useEffect(() => {
    if (!data?.room) return;
    if (data.room.status === "finished") return;
    const alreadyIn =
      data.players.some((p) => p.playerId === playerId) ||
      (data.observers?.some((p) => p.playerId === playerId) ?? false);
    if (alreadyIn || joinAttempted.current) return;
    joinAttempted.current = true;
    void joinRoom({
      code,
      displayName: ensureDisplayName(t("namePlaceholder", language)),
      playerId,
    }).catch((e: unknown) => {
      joinAttempted.current = false;
      setError(friendlyError(e, language));
    });
  }, [data, code, playerId, joinRoom, language]);

  useEffect(() => {
    if (!data?.room) return;
    const roomId = data.room._id;
    void touchPresence({ roomId, playerId });
    const id = window.setInterval(() => {
      void touchPresence({ roomId, playerId });
    }, 20_000);
    return () => window.clearInterval(id);
  }, [data?.room?._id, playerId, touchPresence]);

  // Leave waiting room when navigating home / closing the page.
  // Host leave closes the room; guests just leave their seat.
  useEffect(() => {
    if (!data?.room || data.room.status !== "waiting") {
      setLeaveGuard(null);
      return;
    }
    const roomId = data.room._id;
    const isHost = data.room.hostPlayerId === playerId;
    const leave = async () => {
      leavingRef.current = true;
      if (isHost) {
        await closeRoom({ roomId, playerId });
      } else {
        await leaveRoom({ roomId, playerId });
      }
    };
    setLeaveGuard({
      run: leave,
      confirmKey: isHost ? "leaveRoomCloseWarn" : "leaveRoomWarn",
      confirmLabelKey: isHost ? "closeRoom" : "leaveRoom",
      titleKey: isHost ? "closeRoomTitle" : "leaveRoomTitle",
      destructive: isHost,
    });

    const onPageHide = () => {
      leavingRef.current = true;
      if (isHost) {
        void closeRoom({ roomId, playerId });
      } else {
        void leaveRoom({ roomId, playerId });
      }
    };
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.removeEventListener("pagehide", onPageHide);
      setLeaveGuard(null);
    };
  }, [
    data?.room?._id,
    data?.room?.status,
    data?.room?.hostPlayerId,
    playerId,
    leaveRoom,
    closeRoom,
  ]);

  // Drop optimistic removals once the server list catches up.
  useEffect(() => {
    if (!data?.players) return;
    const seatedIds = new Set(data.players.map((p) => p.playerId));
    setRemovedIds((prev) => prev.filter((id) => seatedIds.has(id)));
  }, [data?.players]);

  // Redirect home if kicked or room closed after having been in the room.
  useEffect(() => {
    if (data === null && wasSeated.current && !leavingRef.current) {
      notify("roomClosedNotice", "error");
      goHome();
      return;
    }
    if (!data?.room || data.room.status !== "waiting") return;
    const inRoom =
      data.players.some((p) => p.playerId === playerId) ||
      (data.observers?.some((p) => p.playerId === playerId) ?? false);
    if (inRoom) {
      wasSeated.current = true;
      return;
    }
    if (wasSeated.current && !leavingRef.current) {
      notify("kicked", "error");
      goHome();
    }
  }, [data, playerId]);

  if (data === undefined) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-16 text-muted-foreground">
        {t("reconnecting", language)}
      </main>
    );
  }

  if (data === null) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-16">
        <p className="text-destructive">{t("roomNotFound", language)}</p>
        <Button className="mt-4" type="button" onClick={() => goHome()}>
          {t("backHome", language)}
        </Button>
      </main>
    );
  }

  const { room, players: seatedPlayers, observers = [], observerCount = 0 } =
    data;
  const players = seatedPlayers.filter((p) => !removedIds.includes(p.playerId));
  const isHost = room.hostPlayerId === playerId;
  const amObserver = observers.some((p) => p.playerId === playerId);
  const canStart = isHost && players.length >= 2 && room.status === "waiting";
  const assign = (room.settings?.colorAssign ?? "host_black") as ColorAssign;
  const boardSize = (room.settings?.boardSize ?? 19) as 9 | 13 | 19;
  const bagSize = (room.settings?.bagSize ?? 10) as 10 | 15 | 20;

  const preview =
    room.gameType !== "go" || assign === "random"
      ? null
      : (() => {
          const hostIsBlack = assign === "host_black";
          return players.map((p) => {
            const isRoomHost = p.playerId === room.hostPlayerId;
            const side =
              isRoomHost === hostIsBlack ? ("black" as const) : ("white" as const);
            return { ...p, side };
          });
        })();

  const gameTitle =
    room.gameType === "go"
      ? t("go", language)
      : room.gameType === "tangdou"
        ? t("tangdou", language)
        : room.gameType;

  async function onAssign(next: ColorAssign) {
    if (!isHost) return;
    setError(null);
    try {
      await setColorAssign({
        roomId: room._id,
        playerId,
        colorAssign: next,
      });
    } catch (e) {
      setError(friendlyError(e, language));
    }
  }

  async function onBoardSize(next: 9 | 13 | 19) {
    if (!isHost) return;
    setError(null);
    try {
      await setBoardSize({
        roomId: room._id,
        playerId,
        boardSize: next,
      });
    } catch (e) {
      setError(friendlyError(e, language));
    }
  }

  async function onBagSize(next: 10 | 15 | 20) {
    if (!isHost) return;
    setError(null);
    try {
      await setBagSize({
        roomId: room._id,
        playerId,
        bagSize: next,
      });
    } catch (e) {
      setError(friendlyError(e, language));
    }
  }

  async function onStart() {
    setBusy(true);
    setError(null);
    try {
      if (room.gameType === "tangdou") {
        await startTangdou({ roomId: room._id, playerId });
        goPlay(code);
      } else {
        const result = await startGoGame({ roomId: room._id, playerId });
        // Random: ColorFlip is driven by room.colorFlip subscription for both players.
        if (!result.wasRandom) {
          goPlay(code);
        }
      }
    } catch (e) {
      setError(friendlyError(e, language));
    } finally {
      setBusy(false);
    }
  }

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setError(t("errorGeneric", language));
    }
  }

  return (
    <>
      {room.gameType === "tangdou" ? (
        <CandyBackdrop page />
      ) : (
        <GoStoneBackdrop page />
      )}
      <main className="fade-in relative z-[1] mx-auto max-w-4xl px-4 py-8">
      {flip ? (
        <ColorFlip
          result={flip.result}
          youAreBlack={flip.youAreBlack}
          onDone={finishFlip}
        />
      ) : null}

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <Button
          type="button"
          variant="ghost"
          onClick={() => {
            void (async () => {
              if (await requestLeave()) {
                goHome();
              }
            })();
          }}
        >
          ← {t("backHome", language)}
        </Button>
        {room.status === "waiting" &&
        (players.some((p) => p.playerId === playerId) || amObserver) ? (
          <Button
            type="button"
            variant={isHost ? "destructive" : "outline"}
            disabled={busy}
            onClick={() => {
              void (async () => {
                setBusy(true);
                setError(null);
                const ok = await askLeaveConfirm({
                  titleKey: isHost ? "closeRoomTitle" : "leaveRoomTitle",
                  messageKey: isHost
                    ? "leaveRoomCloseWarn"
                    : "leaveRoomWarn",
                  confirmLabelKey: isHost ? "closeRoom" : "leaveRoom",
                  destructive: isHost,
                  run: async () => {
                    leavingRef.current = true;
                    if (isHost) {
                      await closeRoom({ roomId: room._id, playerId });
                    } else {
                      await leaveRoom({ roomId: room._id, playerId });
                    }
                    setLeaveGuard(null);
                  },
                });
                if (ok) {
                  goHome();
                } else {
                  leavingRef.current = false;
                }
                setBusy(false);
              })();
            }}
          >
            {t(isHost ? "closeRoom" : "leaveRoom", language)}
          </Button>
        ) : null}
      </div>

      <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:gap-5">
        <div className="min-w-0">
          <h1 className="font-display text-3xl font-bold text-primary">
            {t("lobby", language)} · {gameTitle}
          </h1>
          <p className="mt-2 text-muted-foreground">{t("shareCode", language)}</p>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <span className="rounded-lg border bg-secondary px-4 py-2 font-mono text-2xl tracking-[0.3em] text-secondary-foreground">
              {room.code}
            </span>
            <Button type="button" variant="chrome" onClick={() => void copyCode()}>
              {copied ? t("copied", language) : t("copyCode", language)}
            </Button>
          </div>
        </div>

        <Card className="min-w-0">
          <CardHeader className="pb-3 pt-4">
            <CardTitle className="text-lg">{t("players", language)}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 pb-4">
            {players.map((player) => {
              const previewSide = preview?.find(
                (p) => p.playerId === player.playerId,
              )?.side;
              const canKick =
                isHost &&
                room.status === "waiting" &&
                player.playerId !== playerId;
              return (
                <div
                  key={player._id}
                  className="flex items-center justify-between gap-2 rounded-lg border bg-muted/40 px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="text-xs text-muted-foreground">
                      {previewSide
                        ? previewSide === "black"
                          ? t("black", language)
                          : t("white", language)
                        : t("unassigned", language)}
                    </div>
                    <div className="truncate text-sm font-medium">
                      {player.displayName}
                      {player.playerId === playerId
                        ? ` (${t("you", language)})`
                        : ""}
                      {room.hostPlayerId === player.playerId
                        ? ` · ${t("host", language)}`
                        : ""}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {canKick ? (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 px-2 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                        disabled={busy}
                        onClick={() => {
                          void (async () => {
                            setBusy(true);
                            setError(null);
                            await askLeaveConfirm({
                              titleKey: "kickTitle",
                              messageKey: "kickWarn",
                              confirmLabelKey: "kick",
                              destructive: true,
                              run: async () => {
                                const targetId = player.playerId;
                                await kickPlayer({
                                  roomId: room._id,
                                  playerId,
                                  targetPlayerId: targetId,
                                });
                                setRemovedIds((prev) =>
                                  prev.includes(targetId)
                                    ? prev
                                    : [...prev, targetId],
                                );
                              },
                            });
                            setBusy(false);
                          })();
                        }}
                      >
                        {t("kick", language)}
                      </Button>
                    ) : null}
                    {previewSide ? (
                      <div
                        className={`size-5 rounded-full shadow-sm ${
                          previewSide === "black"
                            ? "bg-[radial-gradient(circle_at_32%_28%,#5a5a5a,#111)]"
                            : "border border-primary/30 bg-[radial-gradient(circle_at_32%_28%,#fff,#e8dfc8)]"
                        }`}
                      />
                    ) : (
                      <div className="size-5 rounded-full border border-dashed border-muted-foreground/50" />
                    )}
                  </div>
                </div>
              );
            })}

            {players.length < 2 ? (
              <p className="text-sm text-muted-foreground">
                {t("waitingForOpponent", language)}
              </p>
            ) : (
              <p className="text-sm text-muted-foreground">
                {t("bothSeated", language)}
              </p>
            )}
            {observerCount > 0 || amObserver ? (
              <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <Eye className="size-3.5 shrink-0" strokeWidth={2} />
                <span className="tabular-nums">{observerCount}</span>
                <span>
                  {amObserver
                    ? `· ${t("spectator", language)}`
                    : t("observers", language)}
                </span>
              </p>
            ) : null}
          </CardContent>
        </Card>
      </div>

      <Card className="mt-4">
        <CardContent className="space-y-4 p-4 sm:p-5">
          {room.gameType === "go" && isHost && room.status === "waiting" ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <div className="text-sm font-medium">{t("boardSize", language)}</div>
                <div className="flex flex-wrap gap-2">
                  {([9, 13, 19] as const).map((size) => (
                    <Button
                      key={size}
                      type="button"
                      size="sm"
                      variant={boardSize === size ? "default" : "outline"}
                      onClick={() => void onBoardSize(size)}
                    >
                      {size}×{size}
                    </Button>
                  ))}
                </div>
              </div>
              <div className="space-y-2">
                <div className="text-sm font-medium">{t("colorAssign", language)}</div>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      ["host_black", "hostBlack"],
                      ["host_white", "hostWhite"],
                      ["random", "randomColor"],
                    ] as const
                  ).map(([value, labelKey]) => (
                    <Button
                      key={value}
                      type="button"
                      size="sm"
                      variant={assign === value ? "default" : "outline"}
                      onClick={() => void onAssign(value)}
                    >
                      {t(labelKey, language)}
                    </Button>
                  ))}
                </div>
              </div>
            </div>
          ) : null}

          {room.gameType === "tangdou" && isHost && room.status === "waiting" ? (
            <div className="space-y-2">
              <div className="text-sm font-medium">{t("bagSize", language)}</div>
              <div className="flex flex-wrap gap-2">
                {([10, 15, 20] as const).map((size) => (
                  <Button
                    key={size}
                    type="button"
                    size="sm"
                    variant={bagSize === size ? "default" : "outline"}
                    onClick={() => void onBagSize(size)}
                  >
                    {size}
                  </Button>
                ))}
              </div>
            </div>
          ) : null}

          {!isHost && room.status === "waiting" ? (
            <p className="text-sm text-muted-foreground">
              {t("onlyHostStarts", language)}
            </p>
          ) : null}

          {canStart ? (
            <Button
              type="button"
              disabled={busy}
              onClick={() => void onStart()}
            >
              {t("startGame", language)}
            </Button>
          ) : null}

          {error ? (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          ) : null}
        </CardContent>
      </Card>
      </main>
    </>
  );
}
