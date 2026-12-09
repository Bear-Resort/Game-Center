import { useEffect, useState } from "react";
import { useStore } from "@nanostores/react";

import { t } from "@/lib/i18n";
import { $language } from "@/lib/states";

type Props = {
  /** Final face after the flip */
  result: "black" | "white";
  /** Whose color this result represents for the viewer */
  youAreBlack: boolean;
  onDone: () => void;
  durationMs?: number;
};

export function ColorFlip({
  result,
  youAreBlack,
  onDone,
  durationMs = 1600,
}: Props) {
  const language = useStore($language);
  const [phase, setPhase] = useState<"spin" | "land">("spin");

  useEffect(() => {
    const landAt = window.setTimeout(() => setPhase("land"), durationMs * 0.72);
    const doneAt = window.setTimeout(onDone, durationMs);
    return () => {
      window.clearTimeout(landAt);
      window.clearTimeout(doneAt);
    };
  }, [durationMs, onDone]);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-foreground/45 backdrop-blur-[2px]">
      <div className="fade-in flex w-[min(100%-2rem,20rem)] flex-col items-center gap-5 rounded-2xl border bg-card px-6 py-8 text-center shadow-xl">
        <p className="font-display text-lg font-semibold text-primary">
          {t("colorFlipTitle", language)}
        </p>
        <div
          className={`go-flip-stone go-flip-stone--${phase} go-flip-stone--${result}`}
          aria-hidden
        >
          <div className="go-flip-stone__inner">
            <div className="go-flip-stone__face go-flip-stone__face--black" />
            <div className="go-flip-stone__face go-flip-stone__face--white" />
          </div>
        </div>
        <p className="text-sm text-muted-foreground">
          {phase === "spin"
            ? t("colorFlipSpinning", language)
            : youAreBlack
              ? t("colorFlipYouBlack", language)
              : t("colorFlipYouWhite", language)}
        </p>
      </div>
    </div>
  );
}
