import { useState, type ReactNode } from "react";
import { useStore } from "@nanostores/react";
import { Languages, Menu, Moon, Settings2, Sun } from "lucide-react";

import { BearResortLink } from "@/components/BearResortLink";
import { GameSettings } from "@/components/GameSettings";
import { GuestAvatar } from "@/components/GuestAvatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { UserCenter } from "@/components/UserCenter";
import { publicUrl } from "@/lib/assets";
import { getDisplayName, setDisplayName } from "@/lib/guest";
import { t } from "@/lib/i18n";
import { requestLeave } from "@/lib/leaveGuard";
import { goHome } from "@/lib/router";
import {
  $confirmTap,
  $language,
  $theme,
  setConfirmTap,
  setLanguage,
  setTheme,
} from "@/lib/states";
import { cn } from "@/lib/utils";

function BrandMark({
  showLabel,
  className,
  onClick,
}: {
  showLabel?: boolean;
  className?: string;
  onClick?: () => void;
}) {
  const language = useStore($language);

  return (
    <button
      type="button"
      onClick={
        onClick ??
        (() => {
          void (async () => {
            if (await requestLeave()) {
              goHome();
            }
          })();
        })
      }
      className={cn(
        "flex min-w-0 items-center gap-2 font-display text-lg font-semibold tracking-tight text-[#fff8e8] hover:opacity-90",
        className,
      )}
    >
      <img
        src={publicUrl("icon.gif")}
        alt=""
        className="size-8 shrink-0 rounded-md bg-[#e2d8b7] object-cover"
      />
      {showLabel ? (
        <span className="truncate">{t("brand", language)}</span>
      ) : (
        <span className="sr-only">{t("brand", language)}</span>
      )}
    </button>
  );
}

function WideControls() {
  const language = useStore($language);
  const theme = useStore($theme);

  return (
    <div className="flex shrink-0 items-center gap-1.5">
      <UserCenter />
      <GameSettings />
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="w-[4.75rem] justify-center text-[#fff8e8] hover:bg-white/10 hover:text-[#fff8e8]"
        onClick={() => setLanguage(language === "en" ? "zh" : "en")}
      >
        <Languages className="size-4 shrink-0" />
        <span className="inline-block w-7 text-center tabular-nums">
          {language === "en" ? "中文" : "EN"}
        </span>
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="text-[#fff8e8] hover:bg-white/10 hover:text-[#fff8e8]"
        onClick={() => setTheme(theme === "day" ? "night" : "day")}
        aria-label={
          theme === "day" ? t("themeNight", language) : t("themeDay", language)
        }
      >
        {theme === "day" ? (
          <Moon className="size-4" />
        ) : (
          <Sun className="size-4" />
        )}
      </Button>
      <BearResortLink />
    </div>
  );
}

/** Compact 3-row menu for narrow / icon-only top bars. */
function OverflowPanel({ includeHome }: { includeHome?: boolean }) {
  const language = useStore($language);
  const theme = useStore($theme);
  const confirmTap = useStore($confirmTap);
  const [name, setName] = useState(() => getDisplayName());
  const [savedFlash, setSavedFlash] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function save() {
    if (!name.trim()) {
      setError(t("needName", language));
      return;
    }
    setDisplayName(name);
    setError(null);
    setSavedFlash(true);
    window.setTimeout(() => setSavedFlash(false), 1200);
  }

  return (
    <div className="flex w-[min(calc(100vw-2rem),18rem)] flex-col gap-3">
      {includeHome ? (
        <button
          type="button"
          className="flex items-center gap-2 rounded-lg px-1 py-1 text-left hover:bg-muted/60"
          onClick={() => {
            void (async () => {
              if (await requestLeave()) {
                goHome();
              }
            })();
          }}
        >
          <img
            src={publicUrl("icon.gif")}
            alt=""
            className="size-7 shrink-0 rounded-md bg-[#e2d8b7] object-cover"
          />
          <span className="font-display text-sm font-semibold text-primary">
            {t("brandShort", language)}
          </span>
        </button>
      ) : null}

      {/* Line 1 — profile */}
      <div className="space-y-2 rounded-lg border border-border/70 bg-muted/30 p-2.5">
        <div className="flex items-center gap-2">
          <GuestAvatar />
          <Label htmlFor="topbar-menu-name" className="text-xs">
            {t("yourName", language)}
          </Label>
        </div>
        <div className="flex gap-2">
          <Input
            id="topbar-menu-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t("namePlaceholder", language)}
            onKeyDown={(e) => {
              if (e.key === "Enter") save();
            }}
          />
          <Button type="button" variant="secondary" size="sm" onClick={save}>
            {savedFlash ? "✓" : t("saveName", language)}
          </Button>
        </div>
        {error ? (
          <p className="text-xs text-destructive" role="alert">
            {error}
          </p>
        ) : null}
      </div>

      {/* Line 2 — play + language + theme */}
      <div className="space-y-2.5 rounded-lg border border-border/70 bg-muted/30 p-2.5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs font-medium">
              <Settings2 className="size-3.5 shrink-0" />
              {t("confirmTap", language)}
            </div>
            <p className="mt-1 text-[11px] leading-snug text-muted-foreground">
              {t("confirmTapHint", language)}
            </p>
          </div>
          <Switch
            id="topbar-menu-confirm-tap"
            checked={confirmTap}
            onCheckedChange={setConfirmTap}
            aria-label={t("confirmTap", language)}
          />
        </div>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="flex-1 justify-center"
            onClick={() => setLanguage(language === "en" ? "zh" : "en")}
          >
            <Languages className="size-4 shrink-0" />
            {language === "en" ? "中文" : "EN"}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="flex-1 justify-center"
            onClick={() => setTheme(theme === "day" ? "night" : "day")}
          >
            {theme === "day" ? (
              <Moon className="size-4 shrink-0" />
            ) : (
              <Sun className="size-4 shrink-0" />
            )}
            {theme === "day"
              ? t("themeNight", language)
              : t("themeDay", language)}
          </Button>
        </div>
      </div>

      {/* Line 3 — Bear Resort */}
      <div className="flex items-center justify-between gap-2 rounded-lg border border-border/70 bg-muted/30 px-2.5 py-2">
        <span className="text-xs font-medium text-muted-foreground">
          {t("bearResort", language)}
        </span>
        <BearResortLink />
      </div>
    </div>
  );
}

function OverflowMenu({
  trigger,
  includeHome,
  align = "end",
}: {
  trigger: ReactNode;
  includeHome?: boolean;
  align?: "start" | "center" | "end";
}) {
  const language = useStore($language);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
      <DropdownMenuContent align={align} className="p-2.5">
        <div className="sr-only">{t("topBarMenu", language)}</div>
        <OverflowPanel includeHome={includeHome} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function TopBar() {
  const language = useStore($language);

  return (
    <header className="glass-nav sticky top-0 z-40 text-[#fff8e8]">
      {/* Wide — full brand + inline controls */}
      <div className="mx-auto hidden h-14 max-w-5xl items-center justify-between gap-3 px-4 md:flex">
        <BrandMark showLabel />
        <WideControls />
      </div>

      {/* Narrow — brand + collapsed menu */}
      <div className="mx-auto hidden h-14 max-w-5xl items-center justify-between gap-3 px-4 sm:flex md:hidden">
        <BrandMark showLabel />
        <OverflowMenu
          trigger={
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="text-[#fff8e8] hover:bg-white/10 hover:text-[#fff8e8]"
              aria-label={t("topBarMenu", language)}
            >
              <Menu className="size-5" />
            </Button>
          }
        />
      </div>

      {/* Narrower — centered icon opens menu (home inside) */}
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-center px-4 sm:hidden">
        <OverflowMenu
          includeHome
          align="center"
          trigger={
            <button
              type="button"
              className="rounded-md hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f7ed9f]"
              aria-label={t("topBarMenu", language)}
            >
              <img
                src={publicUrl("icon.gif")}
                alt=""
                className="size-8 shrink-0 rounded-md bg-[#e2d8b7] object-cover"
              />
            </button>
          }
        />
      </div>
    </header>
  );
}
