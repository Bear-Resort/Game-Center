import { useState } from "react";
import { useMutation } from "convex/react";
import { useStore } from "@nanostores/react";
import { Candy, Ship, CircleDot } from "lucide-react";

import { CandyBackdrop } from "@/components/CandyBackdrop";
import { GoStoneBackdrop } from "@/components/GoStoneBackdrop";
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
import { t } from "@/lib/i18n";
import { goRoom } from "@/lib/router";
import { $language } from "@/lib/states";

type GameDialog = "go" | "tangdou" | "junjianqi" | null;

export function Hub() {
  const language = useStore($language);
  const createRoom = useMutation(api.rooms.createRoom);
  const joinRoom = useMutation(api.rooms.joinRoom);

  const [openGame, setOpenGame] = useState<GameDialog>(null);
  const [joinCode, setJoinCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function withName<T>(fn: (displayName: string) => Promise<T>) {
    const displayName = ensureDisplayName(t("namePlaceholder", language));
    setDisplayName(displayName);
    return fn(displayName);
  }

  async function onCreate(gameType: "go" | "tangdou") {
    setError(null);
    setBusy(true);
    try {
      const result = await withName((displayName) =>
        createRoom({
          gameType,
          displayName,
          playerId: getOrCreatePlayerId(),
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
      setOpenGame(null);
      goRoom(result.code);
    } catch (e) {
      setError(friendlyError(e, language));
    } finally {
      setBusy(false);
    }
  }

  function openDialog(game: GameDialog) {
    setError(null);
    setJoinCode("");
    setOpenGame(game);
  }

  function setupDialog(
    game: "go" | "tangdou",
    titleKey: "go" | "tangdou",
    descKey: "goSetupDesc" | "tangdouSetupDesc",
  ) {
    return (
      <Dialog
        open={openGame === game}
        onOpenChange={(open) => {
          if (!open) setOpenGame(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t(titleKey, language)}</DialogTitle>
            <DialogDescription>{t(descKey, language)}</DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <Button
              type="button"
              className="w-full"
              disabled={busy}
              onClick={() => void onCreate(game)}
            >
              {t("createRoom", language)}
            </Button>

            <div className="border-t pt-4">
              <Label htmlFor={`join-code-${game}`}>{t("joinRoom", language)}</Label>
              <div className="mt-2 flex gap-2">
                <Input
                  id={`join-code-${game}`}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder={t("roomCode", language)}
                  maxLength={6}
                  className="font-mono tracking-widest uppercase"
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
    );
  }

  return (
    <main className="fade-in mx-auto max-w-5xl px-4 py-10">
      <div className="mb-10 max-w-2xl">
        <div className="mb-4 flex items-center gap-4">
          <img
            src={publicUrl("icon.gif")}
            alt=""
            className="size-16 rounded-xl bg-[#e2d8b7] object-cover shadow-sm md:size-20"
          />
          <h1 className="font-display text-4xl font-bold tracking-tight text-primary md:text-5xl">
            {t("brand", language)}
          </h1>
        </div>
        <p className="text-lg text-muted-foreground">{t("tagline", language)}</p>
      </div>

      <h2 className="mb-4 font-display text-2xl font-semibold">{t("games", language)}</h2>

      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        <Card className="relative isolate overflow-hidden border-primary/20 bg-gradient-to-br from-card to-secondary/30">
          <GoStoneBackdrop />
          <div
            className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-r from-card via-card/55 to-transparent"
            aria-hidden
          />
          <CardHeader className="relative z-10">
            <div className="mb-2 flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary backdrop-blur-[1px]">
              <CircleDot className="size-5" />
            </div>
            <CardTitle>{t("go", language)}</CardTitle>
            <CardDescription>{t("goDesc", language)}</CardDescription>
          </CardHeader>
          <CardFooter className="relative z-10">
            <Button type="button" onClick={() => openDialog("go")}>
              {t("enterGame", language)}
            </Button>
          </CardFooter>
        </Card>

        <Card className="relative isolate overflow-hidden border-primary/15 bg-gradient-to-br from-card to-secondary/20">
          <CandyBackdrop />
          <div
            className="pointer-events-none absolute inset-0 z-[1] bg-gradient-to-r from-card via-card/60 to-transparent"
            aria-hidden
          />
          <CardHeader className="relative z-10">
            <div className="mb-2 flex size-10 items-center justify-center rounded-full bg-primary/10 text-primary backdrop-blur-[1px]">
              <Candy className="size-5" />
            </div>
            <CardTitle>{t("tangdou", language)}</CardTitle>
            <CardDescription>{t("tangdouDesc", language)}</CardDescription>
          </CardHeader>
          <CardFooter className="relative z-10">
            <Button type="button" onClick={() => openDialog("tangdou")}>
              {t("enterGame", language)}
            </Button>
          </CardFooter>
        </Card>

        <Card>
          <CardHeader>
            <div className="mb-2 flex size-10 items-center justify-center rounded-full bg-muted text-muted-foreground">
              <Ship className="size-5" />
            </div>
            <CardTitle>{t("junjianqi", language)}</CardTitle>
            <CardDescription>{t("junjianqiDesc", language)}</CardDescription>
          </CardHeader>
          <CardFooter>
            <Button type="button" variant="outline" onClick={() => openDialog("junjianqi")}>
              {t("enterGame", language)}
            </Button>
          </CardFooter>
        </Card>
      </div>

      {setupDialog("go", "go", "goSetupDesc")}
      {setupDialog("tangdou", "tangdou", "tangdouSetupDesc")}

      <Dialog
        open={openGame === "junjianqi"}
        onOpenChange={(open) => {
          if (!open) setOpenGame(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("junjianqi", language)}</DialogTitle>
            <DialogDescription>{t("junjianqiDesc", language)}</DialogDescription>
          </DialogHeader>
          <div>
            <p className="text-sm text-muted-foreground">{t("comingSoonDetail", language)}</p>
            <Button type="button" variant="outline" className="mt-4" disabled>
              {t("comingSoon", language)}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </main>
  );
}
