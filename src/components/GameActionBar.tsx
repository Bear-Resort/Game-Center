import type { ReactNode } from "react";
import { Eye } from "lucide-react";

import { cn } from "@/lib/utils";

type Props = {
  children: ReactNode;
  className?: string;
  /** Widen the card (e.g. color attack row). */
  wide?: boolean;
  /** Spectator count — eye + number, bottom-right of the bar. */
  observers?: number;
  /** 0–1 remaining fraction; when set, shows a depleting bar along the top of the bar. */
  progress?: number | null;
};

/**
 * Fixed bottom action bar for in-game controls (Pass, Resign, …).
 * Always mounted on the play surface — pass disabled buttons when inactive.
 */
export function GameActionBar({
  children,
  className,
  wide,
  observers = 0,
  progress,
}: Props) {
  const showProgress = progress != null;
  const fill = showProgress ? Math.max(0, Math.min(1, progress)) : 0;

  return (
    <div
      className={cn(
        "pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2",
        className,
      )}
    >
      <div
        className={cn(
          "pointer-events-auto relative w-full overflow-hidden rounded-2xl border border-border/80 bg-card/95 shadow-[0_-8px_32px_rgba(0,0,0,0.16)] backdrop-blur-md",
          wide ? "max-w-2xl" : "max-w-lg",
        )}
      >
        {showProgress ? (
          <div
            className="absolute inset-x-0 top-0 h-1 bg-muted/80"
            aria-hidden
          >
            <div
              className="h-full origin-left bg-primary transition-[width] duration-100 ease-linear"
              style={{ width: `${Math.round(fill * 1000) / 10}%` }}
            />
          </div>
        ) : null}
        <div
          className={cn(
            "relative flex w-full items-center justify-center gap-2 px-3 py-3",
            wide ? "flex-nowrap overflow-x-auto" : "flex-wrap",
            showProgress && "pt-3.5",
            observers > 0 && "pr-14",
          )}
        >
          {children}
          {observers > 0 ? (
            <div
              className="pointer-events-none absolute bottom-2 right-3 flex items-center gap-1 text-muted-foreground"
              title={`${observers}`}
              aria-label={`${observers} observers`}
            >
              <Eye className="size-3.5" strokeWidth={2} />
              <span className="text-xs font-medium tabular-nums">{observers}</span>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
