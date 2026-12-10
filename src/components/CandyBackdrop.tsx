import type { CSSProperties } from "react";

type CandyColor = "R" | "G" | "Y" | "B" | "P";

/** Decorative candy pile for hub card / lobby (aria-hidden). */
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

const PLAY_BAGS: Array<{
  side: "left" | "right";
  x: string;
  y: string;
  rot: number;
  scale: number;
  accent: string;
}> = [
  { side: "left", x: "4%", y: "58%", rot: -18, scale: 1, accent: "#c0392b" },
  { side: "left", x: "14%", y: "72%", rot: 8, scale: 0.85, accent: "#2471a3" },
  { side: "right", x: "78%", y: "62%", rot: 14, scale: 1.05, accent: "#d4a017" },
  { side: "right", x: "86%", y: "48%", rot: -10, scale: 0.9, accent: "#1e7a46" },
];

const PLAY_SPILL: Array<{
  x: number;
  y: number;
  color: CandyColor;
  size: number;
  rot: number;
}> = [
  { x: 22, y: 78, color: "R", size: 0.7, rot: -20 },
  { x: 28, y: 84, color: "Y", size: 0.55, rot: 12 },
  { x: 18, y: 88, color: "B", size: 0.6, rot: 6 },
  { x: 80, y: 80, color: "G", size: 0.65, rot: -8 },
  { x: 86, y: 86, color: "P", size: 0.5, rot: 16 },
  { x: 74, y: 90, color: "R", size: 0.55, rot: -14 },
  { x: 12, y: 70, color: "P", size: 0.45, rot: 22 },
  { x: 90, y: 70, color: "Y", size: 0.5, rot: -6 },
];

function MmBag({
  accent,
  rot,
  scale,
  x,
  y,
}: {
  accent: string;
  rot: number;
  scale: number;
  x: string;
  y: string;
}) {
  return (
    <div
      className="tangdou-play-bg__bag"
      style={
        {
          left: x,
          top: y,
          "--bag-rot": `${rot}deg`,
          "--bag-scale": scale,
          "--bag-accent": accent,
        } as CSSProperties
      }
    >
      <span className="tangdou-play-bg__bag-body" />
      <span className="tangdou-play-bg__bag-band" />
      <span className="tangdou-play-bg__bag-m">m</span>
      <span className="tangdou-play-bg__bag-candies" aria-hidden>
        <i className="tangdou-play-bg__bag-candy tangdou-play-bg__bag-candy--r" />
        <i className="tangdou-play-bg__bag-candy tangdou-play-bg__bag-candy--y" />
        <i className="tangdou-play-bg__bag-candy tangdou-play-bg__bag-candy--b" />
        <i className="tangdou-play-bg__bag-candy tangdou-play-bg__bag-candy--g" />
      </span>
    </div>
  );
}

export function CandyBackdrop({
  page = false,
  play = false,
}: {
  page?: boolean;
  /** Wooden table + candy bags for the live M&M board. */
  play?: boolean;
}) {
  if (play) {
    return (
      <div className="candy-backdrop candy-backdrop--play" aria-hidden>
        <div className="tangdou-play-bg__wood" />
        <div className="tangdou-play-bg__grain" />
        <div className="tangdou-play-bg__shine" />
        {PLAY_BAGS.map((bag, i) => (
          <MmBag key={i} {...bag} />
        ))}
        <div className="tangdou-play-bg__spill">
          {PLAY_SPILL.map((candy, i) => (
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
        <div className="tangdou-play-bg__vignette" />
      </div>
    );
  }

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
