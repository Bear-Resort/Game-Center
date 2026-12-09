import type { StringKey } from "@/lib/i18n";

export const TANGDOU_COLORS = ["R", "G", "Y", "B", "P"] as const;
export type TangdouColor = (typeof TANGDOU_COLORS)[number];
/** Attack line length — pick this many from the generated tray pool. */
export const LINE_SIZE = 10;

export const CANDY_FILL: Record<TangdouColor, string> = {
  R: "bg-[radial-gradient(circle_at_32%_28%,#ff8a8a,#c62828)]",
  G: "bg-[radial-gradient(circle_at_32%_28%,#a5d6a7,#2e7d32)]",
  Y: "bg-[radial-gradient(circle_at_32%_28%,#fff59d,#f9a825)]",
  B: "bg-[radial-gradient(circle_at_32%_28%,#90caf9,#1565c0)]",
  P: "bg-[radial-gradient(circle_at_32%_28%,#ce93d8,#6a1b9a)]",
};

export const CANDY_LABEL: Record<TangdouColor, StringKey> = {
  R: "candyRed",
  G: "candyGreen",
  Y: "candyYellow",
  B: "candyBlue",
  P: "candyPurple",
};

export function isTangdouColor(c: string): c is TangdouColor {
  return (TANGDOU_COLORS as readonly string[]).includes(c);
}

/** Candies in `generated` not used on the attack `line` (multiset difference). */
export function leftoverColors(
  generated: string,
  line: string,
): TangdouColor[] {
  const counts: Record<TangdouColor, number> = {
    R: 0,
    G: 0,
    Y: 0,
    B: 0,
    P: 0,
  };
  for (const ch of generated) {
    if (isTangdouColor(ch)) counts[ch] += 1;
  }
  for (const ch of line) {
    if (isTangdouColor(ch) && counts[ch] > 0) counts[ch] -= 1;
  }
  const out: TangdouColor[] = [];
  for (const c of TANGDOU_COLORS) {
    for (let i = 0; i < counts[c]; i++) out.push(c);
  }
  return out;
}
