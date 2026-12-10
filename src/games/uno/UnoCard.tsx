import { cn } from "@/lib/utils";
import { cardColor, cardLabel, isWild, UNO_COLOR_HEX } from "./cards";

type Props = {
  card: string;
  chosenColor?: string | null;
  selected?: boolean;
  disabled?: boolean;
  faceDown?: boolean;
  size?: "sm" | "md" | "lg";
  /** Built-in hover lift; turn off when a parent fan controls motion. */
  lift?: boolean;
  className?: string;
  onClick?: () => void;
};

export function UnoCard({
  card,
  chosenColor,
  selected,
  disabled,
  faceDown,
  size = "md",
  lift = true,
  className,
  onClick,
}: Props) {
  const color = isWild(card)
    ? chosenColor && chosenColor in UNO_COLOR_HEX
      ? (chosenColor as keyof typeof UNO_COLOR_HEX)
      : null
    : cardColor(card);
  const label = cardLabel(card);
  const wild = isWild(card) && !faceDown;
  /** Wild with an active match color (after the player picks). */
  const coloredWild = wild && !!color;
  const unresolvedWild = wild && !color;
  const hex = color ? UNO_COLOR_HEX[color] : "#1a1a1a";
  const colorFace = `linear-gradient(160deg, color-mix(in oklab, ${hex} 78%, white) 0%, ${hex} 38%, color-mix(in oklab, ${hex} 72%, black) 100%)`;
  const wildFace =
    "conic-gradient(from 210deg, #c0392b 0 90deg, #d4a017 90deg 180deg, #1e7a46 180deg 270deg, #2471a3 270deg 360deg)";

  const dims =
    size === "sm"
      ? "h-[4.25rem] w-[2.85rem] text-[0.65rem]"
      : size === "lg"
        ? "h-32 w-[5.5rem] text-2xl"
        : "h-[5.5rem] w-[3.75rem] text-sm";

  return (
    <button
      type="button"
      disabled={disabled || !onClick}
      onClick={onClick}
      className={cn(
        "uno-card group relative shrink-0 overflow-hidden rounded-[0.7rem]",
        "border-[2.5px] border-white font-bold text-white outline-none",
        "shadow-[0_3px_0_rgba(0,0,0,0.4),0_10px_22px_rgba(0,0,0,0.32),inset_0_1px_0_rgba(255,255,255,0.35)]",
        "transition-[transform,box-shadow,background] duration-200 ease-out will-change-transform",
        dims,
        selected &&
          lift &&
          "-translate-y-3 scale-105 shadow-[0_8px_0_rgba(0,0,0,0.35),0_18px_28px_rgba(0,0,0,0.35)] ring-2 ring-primary ring-offset-2",
        selected && !lift && "ring-2 ring-primary ring-offset-2",
        onClick && !disabled && "cursor-pointer",
        onClick &&
          !disabled &&
          lift &&
          "hover:-translate-y-2 hover:shadow-[0_6px_0_rgba(0,0,0,0.38),0_16px_26px_rgba(0,0,0,0.34)] active:translate-y-0 active:shadow-[0_2px_0_rgba(0,0,0,0.4),0_6px_12px_rgba(0,0,0,0.28)]",
        (disabled || !onClick) && "cursor-default",
        className,
      )}
      style={{
        background: faceDown
          ? "radial-gradient(ellipse at 32% 22%, #4a4a4a 0%, #1c1c1c 42%, #0a0a0a 100%)"
          : unresolvedWild
            ? wildFace
            : colorFace,
      }}
    >
      {/* Inner frame */}
      <span
        className="pointer-events-none absolute inset-[3px] rounded-[0.48rem] border border-black/20"
        aria-hidden
      />
      {/* Rim highlight */}
      <span
        className="pointer-events-none absolute inset-0 rounded-[0.55rem] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.22)]"
        aria-hidden
      />

      {faceDown ? (
        <span className="relative z-[1] flex h-full w-full items-center justify-center">
          <span
            className="absolute inset-[6px] rounded-[0.35rem] opacity-40"
            style={{
              backgroundImage:
                "repeating-linear-gradient(45deg, transparent, transparent 4px, rgba(231,76,60,0.35) 4px, rgba(231,76,60,0.35) 5px), repeating-linear-gradient(-45deg, transparent, transparent 4px, rgba(245,215,110,0.25) 4px, rgba(245,215,110,0.25) 5px)",
            }}
            aria-hidden
          />
          <span className="relative rotate-[-18deg] rounded-full border-[2.5px] border-[#e74c3c] bg-gradient-to-b from-[#2a2a2a] to-[#0d0d0d] px-1.5 py-2 text-[0.55em] tracking-[0.18em] text-[#f5d76e] shadow-[0_2px_6px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.12)]">
            UNO
          </span>
        </span>
      ) : (
        <>
          {unresolvedWild ? (
            <span
              className="pointer-events-none absolute inset-[3px] rounded-[0.48rem] bg-[#121212]/88"
              aria-hidden
            />
          ) : null}

          <span className="absolute left-1 top-0.5 z-[1] text-[0.85em] leading-none drop-shadow-[0_1px_1px_rgba(0,0,0,0.55)]">
            {label}
          </span>
          <span className="absolute bottom-0.5 right-1 z-[1] rotate-180 text-[0.85em] leading-none drop-shadow-[0_1px_1px_rgba(0,0,0,0.55)]">
            {label}
          </span>

          <span
            className={cn(
              "absolute left-1/2 top-1/2 z-[1] flex -translate-x-1/2 -translate-y-1/2 items-center justify-center",
              "rounded-[50%] border-[2.5px] border-white bg-white font-black",
              "shadow-[0_3px_8px_rgba(0,0,0,0.35),inset_0_-2px_4px_rgba(0,0,0,0.08)]",
              size === "lg" ? "h-[2.7rem] w-[3.55rem]" : "h-[1.6rem] w-[2.1rem]",
              "text-[1.05em]",
            )}
            style={{ color: unresolvedWild ? "#1a1a1a" : hex }}
          >
            {unresolvedWild ? (
              <span
                className="absolute inset-[3px] rounded-[50%] opacity-90"
                style={{ background: wildFace }}
                aria-hidden
              />
            ) : coloredWild ? (
              <span
                className="absolute inset-[3px] rounded-[50%] opacity-35"
                style={{ background: wildFace }}
                aria-hidden
              />
            ) : null}
            <span className="relative z-[1] drop-shadow-sm">{label}</span>
          </span>

          {/* Gloss */}
          <span
            className="pointer-events-none absolute inset-0 rounded-[0.55rem] bg-gradient-to-br from-white/40 via-white/5 to-transparent opacity-90"
            aria-hidden
          />
          <span
            className="pointer-events-none absolute -left-1/3 top-0 h-full w-1/2 skew-x-[-18deg] bg-gradient-to-r from-transparent via-white/25 to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100"
            aria-hidden
          />
          <span
            className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 rounded-b-[0.55rem] bg-gradient-to-t from-black/30 to-transparent"
            aria-hidden
          />
        </>
      )}
    </button>
  );
}
