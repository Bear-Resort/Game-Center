import { useStore } from "@nanostores/react";
import { Languages, Moon, Sun } from "lucide-react";

import { BearResortLink } from "@/components/BearResortLink";
import { GameSettings } from "@/components/GameSettings";
import { Button } from "@/components/ui/button";
import { UserCenter } from "@/components/UserCenter";
import { publicUrl } from "@/lib/assets";
import { t } from "@/lib/i18n";
import { requestLeave } from "@/lib/leaveGuard";
import { goHome } from "@/lib/router";
import {
  $language,
  $theme,
  setLanguage,
  setTheme,
} from "@/lib/states";

export function TopBar() {
  const language = useStore($language);
  const theme = useStore($theme);

  return (
    <header className="glass-nav sticky top-0 z-40 text-[#fff8e8]">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4">
        <button
          type="button"
          onClick={() => {
            void (async () => {
              if (await requestLeave()) {
                goHome();
              }
            })();
          }}
          className="flex min-w-0 items-center gap-2 font-display text-lg font-semibold tracking-tight text-[#fff8e8] hover:opacity-90"
        >
          <img
            src={publicUrl("icon.gif")}
            alt=""
            className="size-8 shrink-0 rounded-md bg-[#e2d8b7] object-cover"
          />
          <span className="truncate">{t("brand", language)}</span>
        </button>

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
            aria-label={theme === "day" ? t("themeNight", language) : t("themeDay", language)}
          >
            {theme === "day" ? <Moon className="size-4" /> : <Sun className="size-4" />}
          </Button>
          <BearResortLink />
        </div>
      </div>
    </header>
  );
}
