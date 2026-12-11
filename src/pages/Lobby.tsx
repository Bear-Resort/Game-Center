import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { useStore } from "@nanostores/react";
import { Candy, CircleDot, Eye, Layers, Ship, Star } from "lucide-react";
import type { ReactNode } from "react";

import { ColorFlip } from "@/games/go/ColorFlip";
import { CandyBackdrop } from "@/components/CandyBackdrop";
import { GuestAvatar } from "@/components/GuestAvatar";
import { GoStoneBackdrop } from "@/components/GoStoneBackdrop";
import { UnoCardBackdrop } from "@/components/UnoCardBackdrop";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { api } from "../../convex/_generated/api";
import {
  ensureDisplayName,
  getOrCreatePlayerId,
} from "@/lib/guest";
import { friendlyError } from "@/lib/gameErrors";
import { t, type StringKey } from "@/lib/i18n";
import {
  askLeaveConfirm,
  requestLeave,
  setLeaveGuard,
} from "@/lib/leaveGuard";
import { notify } from "@/lib/notices";
import { goHome, goPlay } from "@/lib/router";
import { cn } from "@/lib/utils";
import { $language } from "@/lib/states";

type ColorAssign = "host_black" | "host_white" | "random";
type PlayableGame = "go" | "tangdou" | "uno" | "junjianqi";

const LOBBY_GAMES: {
  id: PlayableGame;
  titleKey: "go" | "tangdou" | "uno" | "junjianqi";
  descKey: StringKey;
  ready: boolean;
  Icon: typeof CircleDot;
  backdrop: ReactNode;
}[] = [
  {
    id: "go",
    titleKey: "go",
    descKey: "goPickerDesc",
    ready: true,
    Icon: CircleDot,
    backdrop: <GoStoneBackdrop />,
  },
  {
    id: "tangdou",
    titleKey: "tangdou",
    descKey: "tangdouPickerDesc",
    ready: true,
    Icon: Candy,
    backdrop: <CandyBackdrop />,
  },
  {
    id: "uno",
    titleKey: "uno",
    descKey: "unoPickerDesc",
    ready: true,
    Icon: Layers,
    backdrop: <UnoCardBackdrop />,
  },
  {
    id: "junjianqi",
    titleKey: "junjianqi",
    descKey: "junjianqiPickerDesc",
    ready: false,
    Icon: Ship,
    backdrop: null,
  },
];

export function Lobby({ code }: { code: string }) {
  const language = useStore($language);
  const playerId = getOrCreatePlayerId();
  const data = useQuery(api.rooms.getRoomByCode, { code });
  const startGoGame = useMutation(api.go.startGoGame);
  const startTangdou = useMutation(api.tangdou.startTangdou);
  const startUno = useMutation(api.uno.startUno);
  const setColorAssign = useMutation(api.rooms.setColorAssign);
  const setBoardSize = useMutation(api.rooms.setBoardSize);
  const setBagSize = useMutation(api.rooms.setBagSize);
  const setUnoSettings = useMutation(api.rooms.setUnoSettings);
  const suggestRoomSetting = useMutation(api.rooms.suggestRoomSetting);
  const clearSettingsSuggestion = useMutation(
    api.rooms.clearSettingsSuggestion,
  );
  const setRoomGameType = useMutation(api.rooms.setRoomGameType);
  const joinRoom = useMutation(api.rooms.joinRoom);
  const leaveRoom = useMutation(api.rooms.leaveRoom);
  const closeRoom = useMutation(api.rooms.closeRoom);
  const kickPlayer = useMutation(api.rooms.kickPlayer);
  const makeObserver = useMutation(api.rooms.makeObserver);
  const makePlayer = useMutation(api.rooms.makePlayer);
  const touchPresence = useMutation(api.rooms.touchPresence);
  const [copied, setCopied] = useState<"code" | "link" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [observersOpen, setObserversOpen] = useState(false);
  const [suggestPrompt, setSuggestPrompt] = useState<{
    kind:
      | "boardSize"
      | "colorAssign"
      | "bagSize"
      | "unoDeck"
      | "unoDeckSize"
      | "gameType";
    value: string;
    label: string;
  } | null>(null);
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

  // Redirect home if kicked or room closed/idle-dissolved after being in it.
  // Always send seated players home (including host) — leavingRef only
  // suppresses the "room closed" toast when they left on purpose.
  useEffect(() => {
    if (data === undefined) return;
    if (data === null) {
      if (!wasSeated.current) return;
      if (!leavingRef.current) {
        notify("roomClosedNotice", "error");
      }
      goHome();
      return;
    }
    if (!data.room) return;
    const inRoom =
      data.room.hostPlayerId === playerId ||
      data.players.some((p) => p.playerId === playerId) ||
      (data.observers?.some((p) => p.playerId === playerId) ?? false);
    if (inRoom) {
      wasSeated.current = true;
    }
    if (data.room.status !== "waiting") return;
    if (inRoom) return;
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
  const gameReady =
    room.gameType === "go" ||
    room.gameType === "tangdou" ||
    room.gameType === "uno";
  const canStart =
    isHost &&
    gameReady &&
    players.length >= 2 &&
    room.status === "waiting";
  const assign = (room.settings?.colorAssign ?? "host_black") as ColorAssign;
  const boardSize = (room.settings?.boardSize ?? 19) as 9 | 13 | 19;
  const bagSize = (room.settings?.bagSize ?? 10) as 10 | 15 | 20;
  const unoDeck = (room.settings?.unoDeck ?? "normal") as "normal" | "hard";
  const unoDeckSize = (room.settings?.unoDeckSize ?? 100) as
    | 50
    | 100
    | 200
    | "inf";
  const unoSeatCap = 4;
  const names = new Map(
    [...players, ...observers].map((p) => [p.playerId, p.displayName]),
  );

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
        : room.gameType === "uno"
          ? t("uno", language)
          : room.gameType === "junjianqi"
            ? t("junjianqi", language)
            : t("pickGame", language);

  async function onPickGame(next: PlayableGame) {
    if (!isHost || room.status !== "waiting") return;
    if (next === "junjianqi") {
      setError(t("gameComingSoon", language));
      return;
    }
    if (next === room.gameType) return;
    setError(null);
    try {
      await setRoomGameType({
        roomId: room._id,
        playerId,
        gameType: next,
      });
    } catch (e) {
      setError(friendlyError(e, language));
    }
  }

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

  async function onUnoSettings(next: {
    unoDeck?: "normal" | "hard";
    unoDeckSize?: 50 | 100 | 200 | "inf";
  }) {
    if (!isHost) return;
    setError(null);
    try {
      await setUnoSettings({
        roomId: room._id,
        playerId,
        ...next,
      });
    } catch (e) {
      setError(friendlyError(e, language));
    }
  }

  type SuggestKind =
    | "boardSize"
    | "colorAssign"
    | "bagSize"
    | "unoDeck"
    | "unoDeckSize"
    | "gameType";

  function requestSuggest(kind: SuggestKind, value: string, label: string) {
    if (isHost || room.status !== "waiting") return;
    setSuggestPrompt({ kind, value, label });
  }

  async function confirmSuggest() {
    if (!suggestPrompt) return;
    const pending = suggestPrompt;
    setSuggestPrompt(null);
    setBusy(true);
    setError(null);
    try {
      await suggestRoomSetting({
        roomId: room._id,
        playerId,
        kind: pending.kind,
        value: pending.value,
      });
    } catch (e) {
      setError(friendlyError(e, language));
    }
    setBusy(false);
  }

  function isSuggestedSetting(kind: SuggestKind, value: string) {
    const sug = room.settingsSuggestion;
    return !!sug && sug.kind === kind && sug.value === value;
  }

  function settingBtnClass(kind: SuggestKind, value: string) {
    return cn(
      isSuggestedSetting(kind, value) &&
        "ring-2 ring-amber-400 ring-offset-2 ring-offset-card shadow-[0_0_0_1px_rgba(251,191,36,0.45)]",
    );
  }

  async function dismissSuggestion() {
    setBusy(true);
    setError(null);
    try {
      await clearSettingsSuggestion({ roomId: room._id, playerId });
    } catch (e) {
      setError(friendlyError(e, language));
    }
    setBusy(false);
  }

  function suggestionBubble(kind: SuggestKind, value: string) {
    if (!isSuggestedSetting(kind, value) || !room.settingsSuggestion) {
      return null;
    }
    const sug = room.settingsSuggestion;
    const name = names.get(sug.byPlayerId) ?? sug.byPlayerId;
    const canDismiss =
      isHost || sug.byPlayerId === playerId;
    return (
      <span
        className="absolute left-1/2 top-[calc(100%+6px)] z-10 -translate-x-1/2"
        role="status"
      >
        <span className="suggest-chip relative flex items-center gap-1 whitespace-nowrap rounded-full border border-amber-400/80 bg-amber-50 py-0.5 pl-2 pr-0.5 text-[10px] font-semibold leading-none text-amber-950 dark:bg-amber-950/90 dark:text-amber-50">
          <span
            aria-hidden
            className="absolute -top-1 left-1/2 size-2 -translate-x-1/2 rotate-45 border-l border-t border-amber-400/80 bg-amber-50 dark:bg-amber-950/90"
          />
          <span className="pr-0.5">
            {t("suggestedBy", language).replace("{name}", name)}
          </span>
          {canDismiss ? (
            <button
              type="button"
              disabled={busy}
              className="inline-flex size-4 shrink-0 items-center justify-center rounded-full text-amber-800/80 transition hover:bg-amber-200/80 hover:text-amber-950 disabled:opacity-50 dark:text-amber-100/80 dark:hover:bg-amber-800/80"
              aria-label={t("dismissSuggestion", language)}
              title={t("dismissSuggestion", language)}
              onClick={(e) => {
                e.stopPropagation();
                void dismissSuggestion();
              }}
            >
              <span aria-hidden className="text-[11px] leading-none">
                ×
              </span>
            </button>
          ) : null}
        </span>
      </span>
    );
  }

  async function onStart() {
    setBusy(true);
    setError(null);
    try {
      if (room.gameType === "tangdou") {
        await startTangdou({ roomId: room._id, playerId });
        goPlay(code);
      } else if (room.gameType === "uno") {
        await startUno({ roomId: room._id, playerId });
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

  function roomInviteUrl() {
    const base = (import.meta.env.BASE_URL.replace(/\/$/, "") || "") as string;
    return `${window.location.origin}${base}/room/${room.code}`;
  }

  async function copyInvite(kind: "code" | "link") {
    try {
      await navigator.clipboard.writeText(
        kind === "link" ? roomInviteUrl() : room.code,
      );
      setCopied(kind);
      window.setTimeout(() => setCopied(null), 1500);
    } catch {
      setError(t("errorGeneric", language));
    }
  }

  return (
    <>
      {room.gameType === "tangdou" ? (
        <CandyBackdrop page />
      ) : room.gameType === "uno" ? (
        <UnoCardBackdrop page />
      ) : (
        <GoStoneBackdrop page />
      )}
      <main className="fade-in relative z-[1] mx-auto max-w-4xl px-4 py-8 pb-48">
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
            <Button
              type="button"
              variant="chrome"
              onClick={() => void copyInvite("code")}
            >
              {copied === "code" ? t("copied", language) : t("copyCode", language)}
            </Button>
            <Button
              type="button"
              variant="chrome"
              onClick={() => void copyInvite("link")}
            >
              {copied === "link" ? t("copied", language) : t("copyLink", language)}
            </Button>
          </div>
        </div>

        <Card className="min-w-0">
          <CardHeader className="flex-row items-center justify-between gap-2 space-y-0 pb-3 pt-4">
            <CardTitle className="text-lg">{t("players", language)}</CardTitle>
            {canStart ? (
              <Button
                type="button"
                size="sm"
                disabled={busy}
                onClick={() => void onStart()}
              >
                {t("startGame", language)}
              </Button>
            ) : null}
          </CardHeader>
          <CardContent className="space-y-3 pb-4">
            {(() => {
              const seatCap = room.gameType === "uno" ? unoSeatCap : 2;
              const emptyCount = Math.max(0, seatCap - players.length);
              return (
                <div className="flex flex-wrap items-end gap-3">
                  {players.map((player) => {
                    const previewSide = preview?.find(
                      (p) => p.playerId === player.playerId,
                    )?.side;
                    const isRoomHost = room.hostPlayerId === player.playerId;
                    const isMe = player.playerId === playerId;
                    const label = `${player.displayName}${
                      isMe ? ` (${t("you", language)})` : ""
                    }`;
                    const canManage =
                      isHost &&
                      room.status === "waiting" &&
                      !isMe &&
                      !isRoomHost;

                    const head = (
                      <span className="relative inline-flex">
                        {isRoomHost ? (
                          <Star
                            className="absolute -top-2 left-1/2 z-[1] size-3.5 -translate-x-1/2 fill-amber-400 text-amber-500 drop-shadow-sm"
                            strokeWidth={1.5}
                            aria-hidden
                          />
                        ) : null}
                        <GuestAvatar
                          seed={player.playerId}
                          className={cn(
                            "size-11 ring-2 transition",
                            isMe
                              ? "ring-primary/50"
                              : "ring-background",
                            canManage && "group-hover:ring-primary/40",
                          )}
                        />
                        {previewSide ? (
                          <span
                            className={cn(
                              "absolute -bottom-0.5 -right-0.5 size-3.5 rounded-full shadow-sm ring-2 ring-card",
                              previewSide === "black"
                                ? "bg-[radial-gradient(circle_at_32%_28%,#5a5a5a,#111)]"
                                : "border border-primary/30 bg-[radial-gradient(circle_at_32%_28%,#fff,#e8dfc8)]",
                            )}
                            title={
                              previewSide === "black"
                                ? t("black", language)
                                : t("white", language)
                            }
                          />
                        ) : null}
                      </span>
                    );

                    if (!canManage) {
                      return (
                        <div
                          key={player._id}
                          className="group"
                          title={label}
                        >
                          {head}
                        </div>
                      );
                    }

                    return (
                      <DropdownMenu key={player._id}>
                        <DropdownMenuTrigger asChild>
                          <button
                            type="button"
                            className="group rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            title={label}
                            disabled={busy}
                          >
                            {head}
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                          align="start"
                          className="min-w-[10rem] space-y-1 p-2"
                        >
                          <div className="truncate px-2 py-1.5 text-sm font-medium">
                            {label}
                          </div>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="w-full justify-start"
                            disabled={busy}
                            onClick={() => {
                              void (async () => {
                                setBusy(true);
                                setError(null);
                                try {
                                  await makeObserver({
                                    roomId: room._id,
                                    playerId,
                                    targetPlayerId: player.playerId,
                                  });
                                } catch (e) {
                                  setError(friendlyError(e, language));
                                }
                                setBusy(false);
                              })();
                            }}
                          >
                            {t("makeObserver", language)}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="w-full justify-start text-destructive hover:bg-destructive/10 hover:text-destructive"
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
                        </DropdownMenuContent>
                      </DropdownMenu>
                    );
                  })}
                  {Array.from({ length: emptyCount }, (_, i) => (
                    <div
                      key={`empty-${i}`}
                      className="size-11 rounded-full border border-dashed border-muted-foreground/40 bg-muted/30"
                      title={t("emptySeat", language)}
                      aria-label={t("emptySeat", language)}
                    />
                  ))}
                </div>
              );
            })()}

            <div className="flex h-7 items-center justify-between gap-2">
              <p className="min-w-0 truncate text-sm text-muted-foreground">
                {room.gameType === "uno"
                  ? players.length < 2
                    ? t("waitingForOpponent", language)
                    : players.length < unoSeatCap
                      ? `${players.length}/${unoSeatCap}`
                      : t("bothSeated", language)
                  : players.length < 2
                    ? t("waitingForOpponent", language)
                    : t("bothSeated", language)}
              </p>
              {observerCount > 0 || amObserver ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-7 shrink-0 gap-1.5 px-2.5 text-xs"
                  onClick={() => setObserversOpen(true)}
                >
                  <Eye className="size-3.5 shrink-0" strokeWidth={2} />
                  <span className="tabular-nums">{observerCount}</span>
                  <span>
                    {amObserver
                      ? t("spectator", language)
                      : t("observers", language)}
                  </span>
                </Button>
              ) : null}
            </div>
          </CardContent>
        </Card>
      </div>

      <Dialog open={observersOpen} onOpenChange={setObserversOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("observersTitle", language)}</DialogTitle>
            <DialogDescription>
              {t("observers", language)}
            </DialogDescription>
          </DialogHeader>
          {observers.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t("noSpectators", language)}
            </p>
          ) : (
            <div className="flex flex-wrap gap-3">
              {observers.map((obs) => {
                const isMe = obs.playerId === playerId;
                const label = `${obs.displayName}${
                  isMe ? ` (${t("you", language)})` : ""
                }`;
                const seatsOpen =
                  players.length <
                  (room.gameType === "uno" ? unoSeatCap : 2);
                const canManage =
                  isHost && room.status === "waiting" && !isMe;
                const head = (
                  <>
                    <GuestAvatar
                      seed={obs.playerId}
                      className={cn(
                        "size-11 ring-2 ring-background transition",
                        canManage && "group-hover:ring-primary/50",
                        isMe && "ring-primary/40",
                      )}
                    />
                    <span className="max-w-[4.5rem] truncate text-[11px] text-muted-foreground">
                      {obs.displayName}
                    </span>
                  </>
                );

                if (!canManage) {
                  return (
                    <div
                      key={obs._id}
                      className="flex flex-col items-center gap-1 rounded-lg p-1"
                      title={label}
                    >
                      {head}
                    </div>
                  );
                }

                return (
                  <DropdownMenu key={obs._id}>
                    <DropdownMenuTrigger asChild>
                      <button
                        type="button"
                        title={label}
                        disabled={busy}
                        className="group flex flex-col items-center gap-1 rounded-lg p-1 outline-none hover:bg-muted/60 focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        {head}
                      </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                      align="start"
                      className="min-w-[10rem] space-y-1 p-2"
                    >
                      <div className="truncate px-2 py-1.5 text-sm font-medium">
                        {label}
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="w-full justify-start"
                        disabled={busy || !seatsOpen}
                        title={
                          seatsOpen ? undefined : t("seatsFull", language)
                        }
                        onClick={() => {
                          void (async () => {
                            setBusy(true);
                            setError(null);
                            try {
                              await makePlayer({
                                roomId: room._id,
                                playerId,
                                targetPlayerId: obs.playerId,
                              });
                            } catch (e) {
                              setError(friendlyError(e, language));
                            }
                            setBusy(false);
                          })();
                        }}
                      >
                        {t("seatPlayer", language)}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="w-full justify-start text-destructive hover:bg-destructive/10 hover:text-destructive"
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
                                const targetId = obs.playerId;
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
                    </DropdownMenuContent>
                  </DropdownMenu>
                );
              })}
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Card className="mt-4 mb-6">
        <CardContent className="space-y-4 p-4 sm:p-5">
          {room.gameType === "go" && room.status === "waiting" ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <div className="text-sm font-medium">{t("boardSize", language)}</div>
                <div className="flex flex-wrap items-start gap-x-2 gap-y-6">
                  {([9, 13, 19] as const).map((size) => {
                    const value = String(size);
                    const label = `${size}×${size}`;
                    const selected = boardSize === size;
                    return (
                      <div key={size} className="relative inline-flex">
                        <Button
                          type="button"
                          size="sm"
                          variant={selected ? "default" : "outline"}
                          className={settingBtnClass("boardSize", value)}
                          disabled={busy || (isHost ? false : selected)}
                          onClick={() => {
                            if (isHost) void onBoardSize(size);
                            else if (!selected)
                              requestSuggest("boardSize", value, label);
                          }}
                        >
                          {label}
                        </Button>
                        {suggestionBubble("boardSize", value)}
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className="space-y-2">
                <div className="text-sm font-medium">{t("colorAssign", language)}</div>
                <div className="flex flex-wrap items-start gap-x-2 gap-y-6">
                  {(
                    [
                      ["host_black", "hostBlack"],
                      ["host_white", "hostWhite"],
                      ["random", "randomColor"],
                    ] as const
                  ).map(([value, labelKey]) => {
                    const label = t(labelKey, language);
                    const selected = assign === value;
                    return (
                      <div key={value} className="relative inline-flex">
                        <Button
                          type="button"
                          size="sm"
                          variant={selected ? "default" : "outline"}
                          className={settingBtnClass("colorAssign", value)}
                          disabled={busy || (isHost ? false : selected)}
                          onClick={() => {
                            if (isHost) void onAssign(value);
                            else if (!selected)
                              requestSuggest("colorAssign", value, label);
                          }}
                        >
                          {label}
                        </Button>
                        {suggestionBubble("colorAssign", value)}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : null}

          {room.gameType === "tangdou" && room.status === "waiting" ? (
            <div className="space-y-2">
              <div className="text-sm font-medium">{t("bagSize", language)}</div>
              <div className="flex flex-wrap items-start gap-x-2 gap-y-6">
                {([10, 15, 20] as const).map((size) => {
                  const value = String(size);
                  const selected = bagSize === size;
                  return (
                    <div key={size} className="relative inline-flex">
                      <Button
                        type="button"
                        size="sm"
                        variant={selected ? "default" : "outline"}
                        className={settingBtnClass("bagSize", value)}
                        disabled={busy || (isHost ? false : selected)}
                        onClick={() => {
                          if (isHost) void onBagSize(size);
                          else if (!selected)
                            requestSuggest("bagSize", value, value);
                        }}
                      >
                        {size}
                      </Button>
                      {suggestionBubble("bagSize", value)}
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          {room.gameType === "uno" && room.status === "waiting" ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <div className="text-sm font-medium">{t("unoDeck", language)}</div>
                <div className="flex flex-wrap items-start gap-x-2 gap-y-6">
                  {(
                    [
                      ["normal", "unoDeckNormal"],
                      ["hard", "unoDeckHard"],
                    ] as const
                  ).map(([value, labelKey]) => {
                    const label = t(labelKey, language);
                    const selected = unoDeck === value;
                    return (
                      <div key={value} className="relative inline-flex">
                        <Button
                          type="button"
                          size="sm"
                          variant={selected ? "default" : "outline"}
                          className={settingBtnClass("unoDeck", value)}
                          disabled={busy || (isHost ? false : selected)}
                          onClick={() => {
                            if (isHost) void onUnoSettings({ unoDeck: value });
                            else if (!selected)
                              requestSuggest("unoDeck", value, label);
                          }}
                        >
                          {label}
                        </Button>
                        {suggestionBubble("unoDeck", value)}
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className="space-y-2">
                <div className="text-sm font-medium">
                  {t("unoDeckSize", language)}
                </div>
                <div className="flex flex-wrap items-start gap-x-2 gap-y-6">
                  {([50, 100, 200, "inf"] as const).map((n) => {
                    const value = String(n);
                    const label =
                      n === "inf" ? t("unoDeckSizeInf", language) : value;
                    const selected = unoDeckSize === n;
                    return (
                      <div key={value} className="relative inline-flex">
                        <Button
                          type="button"
                          size="sm"
                          variant={selected ? "default" : "outline"}
                          className={settingBtnClass("unoDeckSize", value)}
                          disabled={busy || (isHost ? false : selected)}
                          onClick={() => {
                            if (isHost) void onUnoSettings({ unoDeckSize: n });
                            else if (!selected)
                              requestSuggest("unoDeckSize", value, label);
                          }}
                        >
                          {label}
                        </Button>
                        {suggestionBubble("unoDeckSize", value)}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : null}

          {room.gameType === "unset" && room.status === "waiting" ? (
            <p className="text-sm text-muted-foreground">
              {t("pickGameHint", language)}
            </p>
          ) : null}

          {!isHost &&
          room.status === "waiting" &&
          room.gameType !== "unset" ? (
            <p className="text-sm text-muted-foreground">
              {t("settingsReadOnlyHint", language)} · {t("onlyHostStarts", language)}
            </p>
          ) : !isHost && room.status === "waiting" ? (
            <p className="text-sm text-muted-foreground">
              {t("onlyHostStarts", language)}
            </p>
          ) : null}

          {error ? (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          ) : null}
        </CardContent>
      </Card>

      <Dialog
        open={!!suggestPrompt}
        onOpenChange={(open) => {
          if (!open) setSuggestPrompt(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("suggestChangeTitle", language)}</DialogTitle>
            <DialogDescription>
              {suggestPrompt
                ? `${suggestPrompt.label} — ${t("suggestChangeWarn", language)}`
                : t("suggestChangeWarn", language)}
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setSuggestPrompt(null)}
            >
              {t("cancel", language)}
            </Button>
            <Button
              type="button"
              disabled={busy}
              onClick={() => void confirmSuggest()}
            >
              {t("suggestChange", language)}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      </main>

      {room.status === "waiting" ? (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center px-0 sm:px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          <div className="pointer-events-auto w-full max-w-4xl overflow-hidden rounded-t-2xl border border-b-0 border-border/80 bg-card/95 shadow-[0_-12px_40px_rgba(0,0,0,0.18)] backdrop-blur-md sm:rounded-2xl sm:border-b sm:mb-2">
            <div className="border-b border-border/60 px-3 py-1.5">
              <p className="text-[11px] font-medium text-muted-foreground">
                {isHost
                  ? t("pickGameHint", language)
                  : t("suggestGameHint", language)}
              </p>
            </div>
            <div className="flex gap-2.5 overflow-x-auto px-3 py-3 pb-7 [scrollbar-width:thin]">
              {LOBBY_GAMES.map((game) => {
                const selected = room.gameType === game.id;
                const suggested = isSuggestedSetting("gameType", game.id);
                const Icon = game.Icon;
                const label = t(game.titleKey, language);
                const canSuggest =
                  !isHost && game.ready && !selected && !busy;
                const canPick = isHost && game.ready && !busy;
                return (
                  <div key={game.id} className="relative shrink-0">
                    <button
                      type="button"
                      disabled={
                        busy ||
                        !game.ready ||
                        (isHost ? false : selected || !game.ready)
                      }
                      onClick={() => {
                        if (canPick) void onPickGame(game.id);
                        else if (canSuggest)
                          requestSuggest("gameType", game.id, label);
                      }}
                      className={cn(
                        "relative isolate flex h-[5.75rem] w-40 flex-col justify-end overflow-hidden rounded-xl border px-3 pb-2.5 pt-2 text-left transition",
                        selected
                          ? "border-primary ring-2 ring-primary/30"
                          : "border-border/70",
                        suggested &&
                          "ring-2 ring-amber-400 ring-offset-2 ring-offset-card shadow-[0_0_0_1px_rgba(251,191,36,0.45)]",
                        (canPick || canSuggest) && "hover:border-primary/60",
                        !game.ready && "cursor-not-allowed opacity-75",
                        !isHost && selected && "opacity-75",
                      )}
                    >
                      <div className="absolute inset-0 z-0">
                        {game.backdrop}
                        <div
                          className="absolute inset-0 bg-gradient-to-r from-card via-card/75 to-card/25"
                          aria-hidden
                        />
                      </div>
                      <div className="relative z-10 flex items-center gap-2">
                        <span className="flex size-7 items-center justify-center rounded-full bg-background/85 text-primary shadow-sm backdrop-blur-[1px]">
                          <Icon className="size-3.5" />
                        </span>
                        <span className="font-display text-sm font-semibold">
                          {label}
                        </span>
                      </div>
                      <span className="relative z-10 mt-1 line-clamp-1 text-[11px] leading-snug text-muted-foreground">
                        {t(game.descKey, language)}
                      </span>
                    </button>
                    {suggestionBubble("gameType", game.id)}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
