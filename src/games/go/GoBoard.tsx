import { useEffect, useMemo, useState } from "react";

import { cn } from "@/lib/utils";

type Point = { x: number; y: number };

type Props = {
  board: string;
  boardSize: number;
  interactive: boolean;
  previewColor?: "B" | "W";
  confirmTap?: boolean;
  onPlay?: (x: number, y: number) => void;
  className?: string;
};

const STAR_POINTS: Record<number, Array<[number, number]>> = {
  9: [
    [2, 2],
    [6, 2],
    [4, 4],
    [2, 6],
    [6, 6],
  ],
  13: [
    [3, 3],
    [9, 3],
    [6, 6],
    [3, 9],
    [9, 9],
  ],
  19: [
    [3, 3],
    [9, 3],
    [15, 3],
    [3, 9],
    [9, 9],
    [15, 9],
    [3, 15],
    [9, 15],
    [15, 15],
  ],
};

function Stone({
  cx,
  cy,
  r,
  color,
  opacity = 1,
  ghost = false,
  pending = false,
}: {
  cx: number;
  cy: number;
  r: number;
  color: "B" | "W";
  opacity?: number;
  ghost?: boolean;
  pending?: boolean;
}) {
  const fill = color === "B" ? "url(#go-black-stone)" : "url(#go-white-stone)";
  return (
    <g
      opacity={opacity}
      style={{ transition: "opacity 120ms ease", pointerEvents: "none" }}
    >
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill={fill}
        stroke={color === "B" ? "rgba(0,0,0,0.55)" : "rgba(90,58,20,0.35)"}
        strokeWidth={ghost || pending ? 1.2 : 0.9}
      />
      <ellipse
        cx={cx - r * 0.28}
        cy={cy - r * 0.32}
        rx={r * 0.34}
        ry={r * 0.26}
        fill={
          color === "B"
            ? "rgba(255,255,255,0.28)"
            : "rgba(255,255,255,0.75)"
        }
        style={{ filter: "url(#go-soft-blur)" }}
      />
      {ghost || pending ? (
        <circle
          cx={cx}
          cy={cy}
          r={r + 2.5}
          fill="none"
          stroke={
            pending
              ? "rgba(107,74,31,0.85)"
              : color === "B"
                ? "rgba(32,32,32,0.45)"
                : "rgba(107,74,31,0.5)"
          }
          strokeWidth={pending ? 2 : 1.5}
          strokeDasharray={pending ? "4 2" : "3 2"}
        />
      ) : null}
    </g>
  );
}

export function GoBoard({
  board,
  boardSize,
  interactive,
  previewColor = "B",
  confirmTap = false,
  onPlay,
  className,
}: Props) {
  const pad = 24;
  const cell = 28;
  const size = pad * 2 + cell * (boardSize - 1);
  const stars = STAR_POINTS[boardSize] ?? [];
  const [hover, setHover] = useState<Point | null>(null);
  const [pending, setPending] = useState<Point | null>(null);

  useEffect(() => {
    setPending(null);
  }, [board, confirmTap, interactive]);

  const cells = useMemo(() => {
    const out: Array<{ x: number; y: number; stone: string }> = [];
    for (let y = 0; y < boardSize; y++) {
      for (let x = 0; x < boardSize; x++) {
        out.push({ x, y, stone: board[y * boardSize + x] ?? "." });
      }
    }
    return out;
  }, [board, boardSize]);

  function handlePoint(x: number, y: number) {
    if (!interactive) return;
    if (!confirmTap) {
      onPlay?.(x, y);
      return;
    }
    if (pending && pending.x === x && pending.y === y) {
      setPending(null);
      onPlay?.(x, y);
      return;
    }
    setPending({ x, y });
  }

  const ghostPoint = pending ?? hover;

  return (
    <div
      className={cn(
        "mx-auto aspect-square h-full max-h-full w-full max-w-full",
        className,
      )}
    >
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="h-full w-full rounded-lg shadow-md"
        role="img"
        aria-label={`Go board ${boardSize}x${boardSize}`}
        onMouseLeave={() => setHover(null)}
      >
        <defs>
          <radialGradient id="go-black-stone" cx="32%" cy="28%" r="70%">
            <stop offset="0%" stopColor="#5a5a5a" />
            <stop offset="45%" stopColor="#222" />
            <stop offset="100%" stopColor="#050505" />
          </radialGradient>
          <radialGradient id="go-white-stone" cx="32%" cy="28%" r="70%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="40%" stopColor="#f6f1e6" />
            <stop offset="100%" stopColor="#d4c9b0" />
          </radialGradient>
          <filter id="go-soft-blur" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="1.1" />
          </filter>
          <radialGradient id="go-board-wood" cx="50%" cy="40%" r="75%">
            <stop offset="0%" stopColor="#efe4c4" />
            <stop offset="100%" stopColor="#d6c49a" />
          </radialGradient>
        </defs>

        <rect
          x={0}
          y={0}
          width={size}
          height={size}
          fill="url(#go-board-wood)"
          rx={8}
        />
        {Array.from({ length: boardSize }, (_, i) => {
          const p = pad + i * cell;
          return (
            <g key={`grid-${i}`}>
              <line
                x1={pad}
                y1={p}
                x2={pad + cell * (boardSize - 1)}
                y2={p}
                stroke="#5a3a14"
                strokeWidth={1}
                opacity={0.85}
              />
              <line
                x1={p}
                y1={pad}
                x2={p}
                y2={pad + cell * (boardSize - 1)}
                stroke="#5a3a14"
                strokeWidth={1}
                opacity={0.85}
              />
            </g>
          );
        })}
        {stars.map(([x, y]) => (
          <circle
            key={`star-${x}-${y}`}
            cx={pad + x * cell}
            cy={pad + y * cell}
            r={3}
            fill="#5a3a14"
          />
        ))}

        {cells.map(({ x, y, stone }) => {
          if (stone !== "B" && stone !== "W") return null;
          return (
            <Stone
              key={`s-${x}-${y}`}
              cx={pad + x * cell}
              cy={pad + y * cell}
              r={cell * 0.42}
              color={stone}
            />
          );
        })}

        {interactive &&
        ghostPoint &&
        (board[ghostPoint.y * boardSize + ghostPoint.x] ?? ".") === "." ? (
          <Stone
            cx={pad + ghostPoint.x * cell}
            cy={pad + ghostPoint.y * cell}
            r={cell * 0.42}
            color={previewColor}
            opacity={pending ? 0.9 : 0.72}
            ghost={!pending}
            pending={!!pending}
          />
        ) : null}

        {/* Hit targets last so they always receive clicks */}
        {interactive
          ? cells.map(({ x, y, stone }) => {
              if (stone !== ".") return null;
              const cx = pad + x * cell;
              const cy = pad + y * cell;
              return (
                <circle
                  key={`hit-${x}-${y}`}
                  cx={cx}
                  cy={cy}
                  r={cell * 0.48}
                  fill="transparent"
                  className="cursor-pointer"
                  onMouseEnter={() => setHover({ x, y })}
                  onFocus={() => setHover({ x, y })}
                  onClick={() => handlePoint(x, y)}
                />
              );
            })
          : null}
      </svg>
    </div>
  );
}
