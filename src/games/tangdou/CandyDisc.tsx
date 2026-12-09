import type { CSSProperties, PointerEvent } from "react";

import { CANDY_FILL, type TangdouColor } from "./colors";

type Props = {
  color: TangdouColor;
  size?: "sm" | "md" | "lg";
  dim?: boolean;
  marked?: boolean;
  selected?: boolean;
  className?: string;
  style?: CSSProperties;
  onPointerDown?: (e: PointerEvent) => void;
};

const SIZE = {
  sm: "size-7 sm:size-8",
  md: "size-9 sm:size-10",
  lg: "size-11 sm:size-12",
} as const;

export function CandyDisc({
  color,
  size = "md",
  dim,
  marked,
  selected,
  className,
  style,
  onPointerDown,
}: Props) {
  return (
    <span
      role="img"
      aria-label={color}
      onPointerDown={onPointerDown}
      className={[
        "inline-flex shrink-0 items-center justify-center rounded-full shadow-md",
        SIZE[size],
        CANDY_FILL[color],
        dim ? "scale-90 opacity-35" : "",
        marked ? "ring-2 ring-primary ring-offset-2 ring-offset-background" : "",
        selected ? "scale-110 ring-2 ring-amber-400 ring-offset-2" : "",
        onPointerDown ? "cursor-grab touch-none active:cursor-grabbing" : "",
        className ?? "",
      ]
        .filter(Boolean)
        .join(" ")}
      style={style}
    />
  );
}
