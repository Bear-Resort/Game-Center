/** Compact Uno card codes: R5, R+2, R+8, R+16, RS, RR, W, W+4 */

export type UnoColor = "R" | "Y" | "G" | "B";
export type UnoDeckMode = "normal" | "hard";
export type UnoDeckSize = 50 | 100 | 200 | "inf";

export const UNO_COLORS: UnoColor[] = ["R", "Y", "G", "B"];
export const UNO_DECK_SIZES: UnoDeckSize[] = [50, 100, 200, "inf"];

export function isUnoColor(s: string): s is UnoColor {
  return s === "R" || s === "Y" || s === "G" || s === "B";
}

export function isWild(card: string): boolean {
  return card === "W" || card === "W+4";
}

export function isDrawCard(card: string): boolean {
  if (card === "W+4") return true;
  return /^\w\+(?:2|8|16)$/.test(card);
}

export function drawAmount(card: string): number {
  if (card === "W+4") return 4;
  const m = card.match(/^\w\+(\d+)$/);
  return m ? Number(m[1]) : 0;
}

export function cardColor(card: string): UnoColor | null {
  if (isWild(card)) return null;
  const c = card[0];
  return isUnoColor(c) ? c : null;
}

export function isSkip(card: string): boolean {
  return /^\wS$/.test(card);
}

export function isReverse(card: string): boolean {
  return /^\wR$/.test(card) && !isWild(card);
}

export function isNumberCard(card: string): boolean {
  return /^[RYGB]\d$/.test(card);
}

function pushColored(
  deck: string[],
  color: UnoColor,
  suffix: string,
  count: number,
) {
  for (let i = 0; i < count; i++) deck.push(`${color}${suffix}`);
}

function isHeavy(card: string): boolean {
  return card === "W+4" || /\+(?:8|16)$/.test(card);
}

/** Canonical mix for a mode (before sizing). */
export function buildComposition(mode: UnoDeckMode): string[] {
  const deck: string[] = [];
  if (mode === "normal") {
    for (const color of UNO_COLORS) {
      pushColored(deck, color, "0", 1);
      for (let n = 1; n <= 9; n++) pushColored(deck, color, String(n), 2);
      pushColored(deck, color, "S", 2);
      pushColored(deck, color, "R", 2);
      pushColored(deck, color, "+2", 2);
    }
    for (let i = 0; i < 4; i++) {
      deck.push("W");
      deck.push("W+4");
    }
    return deck;
  }

  // Hard — scarce heavies, thicker mid cards
  for (const color of UNO_COLORS) {
    pushColored(deck, color, "0", 2);
    for (let n = 1; n <= 9; n++) pushColored(deck, color, String(n), 4);
    pushColored(deck, color, "S", 3);
    pushColored(deck, color, "R", 3);
    pushColored(deck, color, "+2", 3);
  }
  deck.push("R+8", "B+8", "G+16");
  for (let i = 0; i < 8; i++) deck.push("W");
  deck.push("W+4");
  return deck;
}

/** Resize a composition to an exact count (keeps a few heavies when shrinking). */
export function scaleDeck(unit: string[], target: number): string[] {
  if (target <= 0 || unit.length === 0) return [];
  if (unit.length === target) return [...unit];
  if (unit.length > target) {
    const heavies = shuffle(unit.filter(isHeavy));
    const rest = shuffle(unit.filter((c) => !isHeavy(c)));
    const maxHeavy = Math.min(
      heavies.length,
      Math.max(0, Math.floor(target / 40)),
    );
    const keptH = heavies.slice(0, maxHeavy);
    const need = target - keptH.length;
    return shuffle([...keptH, ...rest.slice(0, need)]);
  }
  const out: string[] = [];
  while (out.length < target) out.push(...unit);
  return shuffle(out).slice(0, target);
}

/**
 * Build a sized deck.
 * - normal / hard sets the mix
 * - size 50 | 100 | 200 | inf (inf starts at 200 and refills in play)
 */
export function buildDeck(
  mode: UnoDeckMode,
  size: UnoDeckSize = 100,
): string[] {
  const unit = buildComposition(mode);
  const target = size === "inf" ? 200 : size;
  return scaleDeck(unit, target);
}

/** Fisher–Yates using Math.random (Convex-safe). */
export function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

export function dealHands(
  deck: string[],
  playerCount: number,
  handSize = 7,
): { hands: string[][]; drawPile: string[] } {
  const hands: string[][] = Array.from({ length: playerCount }, () => []);
  let i = 0;
  for (let c = 0; c < handSize; c++) {
    for (let p = 0; p < playerCount; p++) {
      hands[p]!.push(deck[i++]!);
    }
  }
  return { hands, drawPile: deck.slice(i) };
}

/** Flip until a non-wild starter (or accept wild if deck exhausted). */
export function flipStarter(drawPile: string[]): {
  top: string;
  drawPile: string[];
  chosenColor: UnoColor | null;
} {
  const pile = [...drawPile];
  const discarded: string[] = [];
  while (pile.length > 0) {
    const top = pile.shift()!;
    if (!isWild(top) && !isDrawCard(top)) {
      return { top, drawPile: [...discarded, ...pile], chosenColor: null };
    }
    discarded.push(top);
  }
  const reshuffled = shuffle(discarded);
  const top = reshuffled.shift() ?? "R0";
  return {
    top,
    drawPile: reshuffled,
    chosenColor: isWild(top) ? "R" : null,
  };
}

/**
 * Effective match color of discard top (wilds use chosenColor).
 */
export function topMatchColor(
  top: string,
  chosenColor: UnoColor | null,
): UnoColor | null {
  if (isWild(top)) return chosenColor;
  return cardColor(top);
}

/**
 * When pendingDraw > 0, only draw cards may be played (any draw stacks).
 * When pendingSkip, only Skip cards (any color) may be played.
 */
export function canPlay(
  card: string,
  top: string,
  chosenColor: UnoColor | null,
  pendingDraw: number,
  pendingSkip = false,
): boolean {
  if (pendingDraw > 0) {
    return isDrawCard(card);
  }
  if (pendingSkip) {
    return isSkip(card);
  }
  if (isWild(card)) return true;
  const color = cardColor(card);
  const match = topMatchColor(top, chosenColor);
  if (color && match && color === match) return true;
  if (isNumberCard(card) && isNumberCard(top) && card.slice(1) === top.slice(1)) {
    return true;
  }
  if (isSkip(card) && isSkip(top)) return true;
  if (isReverse(card) && isReverse(top)) return true;
  if (isDrawCard(card) && isDrawCard(top) && drawAmount(card) === drawAmount(top)) {
    return true;
  }
  return false;
}

export function nextSeat(
  current: number,
  direction: 1 | -1,
  seatCount: number,
  skipExtra = 0,
): number {
  let s = current;
  const steps = 1 + skipExtra;
  for (let i = 0; i < steps; i++) {
    s = (s + direction + seatCount * 10) % seatCount;
  }
  return s;
}

export function recycleDrawPile(
  drawPile: string[],
  discardPile: string[],
): { drawPile: string[]; discardPile: string[] } {
  if (drawPile.length > 0) return { drawPile, discardPile };
  if (discardPile.length <= 1) return { drawPile, discardPile };
  const top = discardPile[discardPile.length - 1]!;
  const rest = discardPile.slice(0, -1);
  return { drawPile: shuffle(rest), discardPile: [top] };
}

export function takeFromDraw(
  drawPile: string[],
  discardPile: string[],
  count: number,
  opts?: { infinite?: boolean; mode?: UnoDeckMode },
): { cards: string[]; drawPile: string[]; discardPile: string[] } {
  let draw = [...drawPile];
  let discard = [...discardPile];
  const cards: string[] = [];
  const infinite = !!opts?.infinite;
  const mode = opts?.mode ?? "normal";
  for (let i = 0; i < count; i++) {
    if (draw.length === 0) {
      if (infinite) {
        draw = scaleDeck(buildComposition(mode), 100);
      } else {
        ({ drawPile: draw, discardPile: discard } = recycleDrawPile(
          draw,
          discard,
        ));
      }
    }
    if (draw.length === 0) break;
    cards.push(draw.shift()!);
  }
  return { cards, drawPile: draw, discardPile: discard };
}
