import type { CSSProperties } from "react";

type CandyColor = "R" | "G" | "Y" | "B" | "P";

/** Decorative candy pile for hub card background (aria-hidden). */
const CANDIES: Array<{
  x: number;
  y: number;
  color: CandyColor;
  size: number;
  rot: number;
}> = [
  { x: 18, y: 22, color: "R", size: 1.15, rot: -12 },
  { x: 38, y: 16, color: "Y", size: 0.95, rot: 8 },
  { x: 58, y: 24, color: "B", size: 1.2, rot: -4 },
  { x: 76, y: 18, color: "G", size: 1.0, rot: 14 },
  { x: 88, y: 34, color: "P", size: 1.1, rot: -18 },
  { x: 12, y: 48, color: "B", size: 0.9, rot: 6 },
  { x: 28, y: 42, color: "G", size: 1.25, rot: -8 },
  { x: 48, y: 50, color: "R", size: 1.05, rot: 20 },
  { x: 66, y: 44, color: "P", size: 0.95, rot: -10 },
  { x: 82, y: 56, color: "Y", size: 1.15, rot: 4 },
  { x: 22, y: 68, color: "Y", size: 1.0, rot: -16 },
  { x: 42, y: 72, color: "B", size: 1.1, rot: 12 },
  { x: 60, y: 66, color: "R", size: 0.9, rot: -6 },
  { x: 74, y: 78, color: "G", size: 1.2, rot: 18 },
  { x: 90, y: 70, color: "P", size: 1.0, rot: -14 },
  { x: 34, y: 88, color: "P", size: 0.95, rot: 8 },
  { x: 54, y: 90, color: "Y", size: 1.1, rot: -20 },
  { x: 70, y: 92, color: "B", size: 0.85, rot: 10 },
];

export function CandyBackdrop({ page = false }: { page?: boolean }) {
  return (
    <div
      className={`candy-backdrop${page ? " candy-backdrop--page" : ""}`}
      aria-hidden="true"
    >
      <div className="candy-backdrop__pile">
        {CANDIES.map((candy, i) => (
          <span
            key={i}
            className={`candy-backdrop__disc candy-backdrop__disc--${candy.color}`}
            style={
              {
                "--cx": `${candy.x}%`,
                "--cy": `${candy.y}%`,
                "--cs": candy.size,
                "--cr": `${candy.rot}deg`,
              } as CSSProperties
            }
          />
        ))}
      </div>
    </div>
  );
}
