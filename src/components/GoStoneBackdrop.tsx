import type { CSSProperties } from "react";

/** Decorative HTML go board: stones sit on line intersections (aria-hidden). */
const SIZE = 9; // 9 lines → 9×9 intersections
const PAD = 8; // % inset matching CSS --go-pad

const STONES: Array<{ row: number; col: number; color: "black" | "white" }> = [
  { row: 1, col: 2, color: "black" },
  { row: 1, col: 5, color: "white" },
  { row: 1, col: 7, color: "black" },
  { row: 2, col: 3, color: "white" },
  { row: 2, col: 6, color: "black" },
  { row: 3, col: 1, color: "black" },
  { row: 3, col: 4, color: "white" },
  { row: 3, col: 7, color: "white" },
  { row: 4, col: 2, color: "white" },
  { row: 4, col: 4, color: "black" },
  { row: 4, col: 6, color: "white" },
  { row: 5, col: 3, color: "black" },
  { row: 5, col: 5, color: "white" },
  { row: 5, col: 8, color: "black" },
  { row: 6, col: 1, color: "white" },
  { row: 6, col: 4, color: "black" },
  { row: 6, col: 7, color: "black" },
  { row: 7, col: 3, color: "white" },
  { row: 7, col: 6, color: "black" },
  { row: 8, col: 2, color: "black" },
  { row: 8, col: 5, color: "white" },
];

function lineCoord(index: number): number {
  return PAD + ((100 - 2 * PAD) * index) / (SIZE - 1);
}

export function GoStoneBackdrop({ page = false }: { page?: boolean }) {
  const lines = Array.from({ length: SIZE }, (_, i) => i);

  return (
    <div
      className={`go-stone-backdrop${page ? " go-stone-backdrop--page" : ""}`}
      aria-hidden="true"
    >
      <div
        className="go-stone-backdrop__board"
        style={{ "--go-lines": SIZE, "--go-pad": `${PAD}%` } as CSSProperties}
      >
        <svg
          className="go-stone-backdrop__lines"
          viewBox="0 0 100 100"
          preserveAspectRatio="xMidYMid meet"
        >
          {lines.map((i) => {
            const c = lineCoord(i);
            return (
              <g key={i}>
                <line x1={PAD} y1={c} x2={100 - PAD} y2={c} />
                <line x1={c} y1={PAD} x2={c} y2={100 - PAD} />
              </g>
            );
          })}
        </svg>
        {STONES.map((stone) => (
          <span
            key={`s-${stone.row}-${stone.col}`}
            className={`go-stone-backdrop__stone go-stone-backdrop__stone--${stone.color}`}
            style={
              {
                "--gx": stone.col / (SIZE - 1),
                "--gy": stone.row / (SIZE - 1),
              } as CSSProperties
            }
          />
        ))}
      </div>
    </div>
  );
}
