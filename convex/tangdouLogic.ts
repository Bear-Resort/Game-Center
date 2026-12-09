export const TANGDOU_COLORS = ["R", "G", "Y", "B", "P"] as const;
export type TangdouColor = (typeof TANGDOU_COLORS)[number];
export const BAG_SIZES = [10, 15, 20] as const;
export type BagSize = (typeof BAG_SIZES)[number];
/** Attack line always holds this many candies (chosen from the generated pool). */
export const LINE_SIZE = 10;

export function isTangdouColor(c: string): c is TangdouColor {
  return (TANGDOU_COLORS as readonly string[]).includes(c);
}

export function isBagSize(n: number): n is BagSize {
  return (BAG_SIZES as readonly number[]).includes(n);
}

export function countColors(bag: string): Record<TangdouColor, number> {
  const counts = { R: 0, G: 0, Y: 0, B: 0, P: 0 };
  for (const ch of bag) {
    if (isTangdouColor(ch)) counts[ch] += 1;
  }
  return counts;
}

export function colorsPresent(bag: string): TangdouColor[] {
  const counts = countColors(bag);
  return TANGDOU_COLORS.filter((c) => counts[c] > 0);
}

export function sameMultiset(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  const ca = countColors(a);
  const cb = countColors(b);
  return TANGDOU_COLORS.every((c) => ca[c] === cb[c]);
}

/** Random bag: exact size, each color ≥ 1. */
export function generateBag(bagSize: number): string {
  if (!isBagSize(bagSize)) {
    throw new Error("Bag size must be 10, 15, or 20");
  }
  const bag: TangdouColor[] = [...TANGDOU_COLORS];
  while (bag.length < bagSize) {
    const pick =
      TANGDOU_COLORS[Math.floor(Math.random() * TANGDOU_COLORS.length)]!;
    bag.push(pick);
  }
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = bag[i]!;
    bag[i] = bag[j]!;
    bag[j] = tmp;
  }
  return bag.join("");
}

/** True if `sub` color counts are ≤ `full` (subset multiset). */
export function isSubMultiset(sub: string, full: string): boolean {
  const cs = countColors(sub);
  const cf = countColors(full);
  return TANGDOU_COLORS.every((c) => cs[c] <= cf[c]);
}

/**
 * Arrangement: exactly LINE_SIZE candies, each legal, chosen from the
 * generated pool (subset — leftover candies stay unused on the tray).
 */
export function validateArrangement(
  bag: string,
  generated: string,
): { ok: true } | { ok: false; error: string } {
  if (bag.length !== LINE_SIZE) {
    return { ok: false, error: `Attack line must have exactly ${LINE_SIZE} candies` };
  }
  for (const ch of bag) {
    if (!isTangdouColor(ch)) {
      return { ok: false, error: "Invalid candy color" };
    }
  }
  if (!isSubMultiset(bag, generated)) {
    return { ok: false, error: "Bag must match the generated candies" };
  }
  return { ok: true };
}

export function firstIndexOf(bag: string, color: TangdouColor): number {
  return bag.indexOf(color);
}

/**
 * Prefix through first occurrence of color (inclusive).
 * clearedColors: present in initial, present before removal, absent after.
 */
export function applyPick(
  bag: string,
  initialBag: string,
  color: TangdouColor,
):
  | {
      ok: true;
      remaining: string;
      removed: string;
      clearedColors: TangdouColor[];
    }
  | { ok: false; error: string } {
  if (!bag.includes(color)) {
    return { ok: false, error: "Color not in bag" };
  }
  const idx = firstIndexOf(bag, color);
  if (idx < 0) return { ok: false, error: "Color not in bag" };

  const removed = bag.slice(0, idx + 1);
  const remaining = bag.slice(idx + 1);

  const before = countColors(bag);
  const after = countColors(remaining);
  const initial = countColors(initialBag);
  const clearedColors = TANGDOU_COLORS.filter(
    (c) => initial[c] > 0 && before[c] > 0 && after[c] === 0,
  );

  return { ok: true, remaining, removed, clearedColors };
}

/** Remove one occurrence of color from a multiset string. */
export function removeOneColor(
  multiset: string,
  color: TangdouColor,
): string | null {
  const idx = multiset.indexOf(color);
  if (idx < 0) return null;
  return multiset.slice(0, idx) + multiset.slice(idx + 1);
}

/**
 * Clear one marked slot by color without compacting the bag.
 * Picks the first uncleared index in the original marked prefix matching `color`.
 */
export function clearMarkedSlot(
  bag: string,
  marked: string,
  remainingMarked: string,
  clearedIndices: number[],
  color: TangdouColor,
): { remainingMarked: string; clearedIndices: number[] } | null {
  if (!remainingMarked.includes(color)) return null;
  if (marked.length > bag.length) return null;
  const cleared = new Set(clearedIndices);
  for (let i = 0; i < marked.length; i++) {
    if (cleared.has(i)) continue;
    if (bag[i] !== color) continue;
    const nextMarked = removeOneColor(remainingMarked, color);
    if (nextMarked === null) return null;
    return {
      remainingMarked: nextMarked,
      clearedIndices: [...clearedIndices, i].sort((a, b) => a - b),
    };
  }
  return null;
}
