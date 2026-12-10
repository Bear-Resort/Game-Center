export type UnoColor = "R" | "Y" | "G" | "B";

export const UNO_COLOR_HEX: Record<UnoColor, string> = {
  R: "#c0392b",
  Y: "#d4a017",
  G: "#1e7a46",
  B: "#2471a3",
};

export function isWild(card: string): boolean {
  return card === "W" || card === "W+4";
}

export function cardColor(card: string): UnoColor | null {
  if (isWild(card)) return null;
  const c = card[0];
  return c === "R" || c === "Y" || c === "G" || c === "B" ? c : null;
}

export function cardLabel(card: string): string {
  if (card === "W") return "W";
  if (card === "W+4") return "+4";
  if (/^\wS$/.test(card)) return "⊘";
  if (/^\wR$/.test(card) && !isWild(card)) return "⇄";
  return card.slice(1);
}

export function isDrawCard(card: string): boolean {
  if (card === "W+4") return true;
  return /^\w\+(?:2|8|16)$/.test(card);
}

export function isSkip(card: string): boolean {
  return /^\wS$/.test(card);
}

export function isReverse(card: string): boolean {
  return /^\wR$/.test(card) && !isWild(card);
}

export function drawAmount(card: string): number {
  if (card === "W+4") return 4;
  const m = card.match(/\+(\d+)$/);
  return m ? Number(m[1]) : 0;
}

/** Action cards that show a hover tip in the hand. */
export function isActionCard(card: string): boolean {
  return isWild(card) || isDrawCard(card) || isSkip(card) || isReverse(card);
}
