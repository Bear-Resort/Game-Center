import { useState, type ReactNode } from "react";
import { useMutation } from "convex/react";
import { useStore } from "@nanostores/react";
import { Candy, CircleDot, Layers, Ship } from "lucide-react";

import { CandyBackdrop } from "@/components/CandyBackdrop";
import { GoStoneBackdrop } from "@/components/GoStoneBackdrop";
import { UnoCardBackdrop } from "@/components/UnoCardBackdrop";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "../../convex/_generated/api";
import { publicUrl } from "@/lib/assets";
import {
  ensureDisplayName,
  getOrCreatePlayerId,
  setDisplayName,
} from "@/lib/guest";
import { friendlyError } from "@/lib/gameErrors";
import { t, type StringKey } from "@/lib/i18n";
import { goRoom } from "@/lib/router";
import { $language } from "@/lib/states";

type PlayableGame = "go" | "tangdou" | "uno" | "junjianqi";

const HUB_GAMES: {
  id: PlayableGame;
  titleKey: StringKey;
  descKey: StringKey;
  introKey: StringKey;
  ready: boolean;
  Icon: typeof CircleDot;
  backdrop: ReactNode;
}[] = [
  {
    id: "go",
    titleKey: "go",
    descKey: "goDesc",
    introKey: "goIntro",
    ready: true,
    Icon: CircleDot,
    backdrop: <GoStoneBackdrop />,
  },
  {
    id: "tangdou",
    titleKey: "tangdou",
    descKey: "tangdouDesc",
    introKey: "tangdouIntro",
    ready: true,
    Icon: Candy,
    backdrop: <CandyBackdrop />,
  },
  {
    id: "uno",
    titleKey: "uno",
    descKey: "unoDesc",
    introKey: "unoIntro",
    ready: true,
    Icon: Layers,
    backdrop: <UnoCardBackdrop />,
  },
  {
    id: "junjianqi",
    titleKey: "junjianqi",
    descKey: "junjianqiDesc",
    introKey: "junjianqiIntro",
    ready: false,
    Icon: Ship,
    backdrop: null,
  },
];

export function Hub() {
  const language = useStore($language);
  const createRoom = useMutation(api.rooms.createRoom);
  const joinRoom = useMutation(api.rooms.joinRoom);

  const [joinOpen, setJoinOpen] = useState(false);
  const [openGame, setOpenGame] = useState<PlayableGame | null>(null);
  const [joinCode, setJoinCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selected = HUB_GAMES.find((g) => g.id === openGame) ?? null;

  async function withName<T>(fn: (displayName: string) => Promise<T>) {
    const displayName = ensureDisplayName(t("namePlaceholder", language));
    setDisplayName(displayName);
    return fn(displayName);
  }

  async function onCreate(gameType?: PlayableGame) {
    setError(null);
    setBusy(true);
    try {
      const type =
        gameType && gameType !== "junjianqi" ? gameType : undefined;
      const result = await withName((displayName) =>
        createRoom({
          displayName,
          playerId: getOrCreatePlayerId(),
          ...(type ? { gameType: type } : {}),
        }),
      );
      setOpenGame(null);
      goRoom(result.code);
    } catch (e) {
      setError(friendlyError(e, language));
    } finally {
      setBusy(false);
    }
  }

  async function onJoin() {
    setError(null);
    const code = joinCode.trim().toUpperCase();
    if (code.length !== 6) {
      setError(t("invalidCode", language));
      return;
    }
    setBusy(true);
    try {
      const result = await withName((displayName) =>
        joinRoom({
          code,
          displayName,
          playerId: getOrCreatePlayerId(),
        }),
      );
      setJoinOpen(false);
      goRoom(result.code);
    } catch (e) {
      setError(friendlyError(e, language));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="fade-in mx-auto max-w-5xl px-4 py-10">
      <div className="mb-10">
        <div className="mb-4 flex flex-wrap items-center gap-4">
          <img
            src={publicUrl("icon.gif")}
            alt=""
            className="size-16 shrink-0 rounded-xl bg-[#e2d8b7] object-cover shadow-sm md:size-20"
          />
          <h1 className="font-display min-w-0 flex-1 text-3xl font-bold tracking-tight text-primary sm:text-4xl md:text-5xl">
            {t("brand", language)}
          </h1>
          <div className="flex w-full shrink-0 items-center justify-end gap-2 sm:w-auto">
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => {
                setError(null);
                setJoinCode("");
                setJoinOpen(true);
              }}
            >
              {t("joinRoom", language)}
            </Button>
            <Button
              type="button"
              disabled={busy}
              onClick={() => void onCreate()}
            >
              {t("createRoom", language)}
            </Button>
          </div>
        </div>
        <p className="max-w-2xl text-lg text-muted-foreground">
          {t("tagline", language)}
        </p>
        {error && !joinOpen && !openGame ? (
          <p className="mt-3 text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}
      </div>

      <h2 className="mb-4 font-display text-2xl font-semibold">
        {t("games", language)}
      </h2>

      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {HUB_GAMES.map((game) => {
          const Icon = game.Icon;
          return (
            <Card
              key={game.id}
              className={
                game.ready
                  ? "relative isolate overflow-hidden border-primary/15 bg-gradient-to-br from-card to-secondary/20"
                  : undefined
              }
            >
              {game.backdrop}
              {game.backdrop ? (
                <div
                  className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-r from-card via-card/55 to-transparent"
                  aria-hidden
                />
              ) : null}
              <CardHeader className="relative z-10">
                <div
                  className={
                    game.ready
                      ? "mb-2 flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary backdrop-blur-[1px]"
                      : "mb-2 flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground"
                  }
                >
                  <Icon className="size-5" />
                </div>
                <CardTitle>{t(game.titleKey, language)}</CardTitle>
                <CardDescription>{t(game.descKey, language)}</CardDescription>
              </CardHeader>
              <CardFooter className="relative z-10">
                <Button
                  type="button"
                  variant={game.ready ? "default" : "outline"}
                  onClick={() => {
                    setError(null);
                    setOpenGame(game.id);
                  }}
                >
                  {t("enterGame", language)}
                </Button>
              </CardFooter>
            </Card>
          );
        })}
      </div>

      <Dialog
        open={joinOpen}
        onOpenChange={(open) => {
          if (!open) {
            setJoinOpen(false);
            setError(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("joinRoom", language)}</DialogTitle>
            <DialogDescription>{t("shareCode", language)}</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="join-code-hub">{t("roomCode", language)}</Label>
              <div className="mt-2 flex gap-2">
                <Input
                  id="join-code-hub"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder={t("roomCode", language)}
                  maxLength={6}
                  className="font-mono tracking-widest uppercase"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void onJoin();
                  }}
                />
                <Button
                  type="button"
                  variant="chrome"
                  disabled={busy}
                  onClick={() => void onJoin()}
                >
                  {t("joinRoom", language)}
                </Button>
              </div>
            </div>
            {error ? (
              <p className="text-sm text-destructive" role="alert">
                {error}
              </p>
            ) : null}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!selected}
        onOpenChange={(open) => {
          if (!open) {
            setOpenGame(null);
            setError(null);
          }
        }}
      >
        <DialogContent className="w-[min(100%-2rem,34rem)] gap-0 overflow-hidden p-0">
          {selected
            ? (() => {
                const Icon = selected.Icon;
                return (
                  <>
                    <div className="relative h-40 overflow-hidden border-b border-border/60 bg-gradient-to-br from-card to-secondary/25 sm:h-48">
                      {selected.backdrop}
                      <div
                        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-card via-card/70 to-transparent"
                        aria-hidden
                      />
                      <div className="relative z-10 flex h-full flex-col justify-end p-5 pr-12">
                        <div className="mb-2 flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary backdrop-blur-[1px]">
                          <Icon className="size-5" />
                        </div>
                        <DialogTitle className="font-display text-2xl font-bold text-primary">
                          {t(selected.titleKey, language)}
                        </DialogTitle>
                      </div>
                    </div>
                    <div className="space-y-5 p-5">
                      <DialogDescription className="text-sm leading-relaxed text-muted-foreground">
                        {t(selected.introKey, language)}
                      </DialogDescription>
                      {selected.ready ? (
                        <Button
                          type="button"
                          className="w-full"
                          disabled={busy}
                          onClick={() => void onCreate(selected.id)}
                        >
                          {t("createRoom", language)}
                        </Button>
                      ) : (
                        <>
                          <p className="text-sm text-muted-foreground">
                            {t("comingSoonDetail", language)}
                          </p>
                          <Button type="button" variant="outline" disabled>
                            {t("comingSoon", language)}
                          </Button>
                        </>
                      )}
                      {error ? (
                        <p className="text-sm text-destructive" role="alert">
                          {error}
                        </p>
                      ) : null}
                    </div>
                  </>
                );
              })()
            : null}
        </DialogContent>
      </Dialog>
    </main>
  );
}
