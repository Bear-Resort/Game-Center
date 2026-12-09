export type Cell = "." | "B" | "W";
export type Color = "B" | "W";

export function emptyBoard(size: number): string {
  return ".".repeat(size * size);
}

export function opponent(color: Color): Color {
  return color === "B" ? "W" : "B";
}

export function idx(size: number, x: number, y: number): number {
  return y * size + x;
}

export function inBounds(size: number, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < size && y < size;
}

function neighbors(size: number, x: number, y: number): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const) {
    const nx = x + dx;
    const ny = y + dy;
    if (inBounds(size, nx, ny)) out.push([nx, ny]);
  }
  return out;
}

function getGroup(
  board: string,
  size: number,
  x: number,
  y: number,
): { stones: number[]; liberties: Set<number> } {
  const color = board[idx(size, x, y)] as Cell;
  if (color === ".") {
    return { stones: [], liberties: new Set() };
  }

  const stones: number[] = [];
  const liberties = new Set<number>();
  const visited = new Set<number>();
  const stack: Array<[number, number]> = [[x, y]];

  while (stack.length > 0) {
    const [cx, cy] = stack.pop()!;
    const i = idx(size, cx, cy);
    if (visited.has(i)) continue;
    visited.add(i);
    stones.push(i);

    for (const [nx, ny] of neighbors(size, cx, cy)) {
      const ni = idx(size, nx, ny);
      const cell = board[ni] as Cell;
      if (cell === ".") {
        liberties.add(ni);
      } else if (cell === color && !visited.has(ni)) {
        stack.push([nx, ny]);
      }
    }
  }

  return { stones, liberties };
}

function removeStones(board: string, stones: number[]): string {
  const chars = board.split("");
  for (const i of stones) chars[i] = ".";
  return chars.join("");
}

/** Stable error codes — client maps these to readable copy. */
export type PlayErrorCode =
  | "OUT_OF_BOUNDS"
  | "OCCUPIED"
  | "KO"
  | "SUICIDE";

export type PlayResult =
  | {
      ok: true;
      board: string;
      captured: number;
      koPoint: number | null;
    }
  | { ok: false; error: PlayErrorCode };

export function tryPlay(
  board: string,
  size: number,
  x: number,
  y: number,
  color: Color,
  koPoint: number | null,
): PlayResult {
  if (!inBounds(size, x, y)) {
    return { ok: false, error: "OUT_OF_BOUNDS" };
  }
  const place = idx(size, x, y);
  if (board[place] !== ".") {
    return { ok: false, error: "OCCUPIED" };
  }
  if (koPoint !== null && place === koPoint) {
    return { ok: false, error: "KO" };
  }

  let next = board.split("");
  next[place] = color;
  let nextBoard = next.join("");

  const opp = opponent(color);
  let capturedStones: number[] = [];
  for (const [nx, ny] of neighbors(size, x, y)) {
    if (nextBoard[idx(size, nx, ny)] !== opp) continue;
    const group = getGroup(nextBoard, size, nx, ny);
    if (group.liberties.size === 0) {
      capturedStones.push(...group.stones);
    }
  }

  capturedStones = [...new Set(capturedStones)];
  if (capturedStones.length > 0) {
    nextBoard = removeStones(nextBoard, capturedStones);
  }

  const own = getGroup(nextBoard, size, x, y);
  if (own.liberties.size === 0) {
    return { ok: false, error: "SUICIDE" };
  }

  let newKo: number | null = null;
  if (capturedStones.length === 1) {
    newKo = capturedStones[0]!;
  }

  return {
    ok: true,
    board: nextBoard,
    captured: capturedStones.length,
    koPoint: newKo,
  };
}

export type ChineseScore = {
  blackStones: number;
  whiteStones: number;
  blackTerritory: number;
  whiteTerritory: number;
  blackScore: number;
  whiteScore: number;
  komi: number;
  winner: Color | "draw";
};

/**
 * Chinese (area) scoring without dead-stone marking:
 * empty regions owned only if surrounded by a single color; dame (touching both) score for neither.
 * White receives komi (default 7.5).
 */
export function scoreChinese(
  board: string,
  size: number,
  komi = 7.5,
): ChineseScore {
  let blackStones = 0;
  let whiteStones = 0;
  for (let i = 0; i < board.length; i++) {
    if (board[i] === "B") blackStones++;
    else if (board[i] === "W") whiteStones++;
  }

  const visited = new Set<number>();
  let blackTerritory = 0;
  let whiteTerritory = 0;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const start = idx(size, x, y);
      if (board[start] !== "." || visited.has(start)) continue;

      const region: number[] = [];
      const stack: Array<[number, number]> = [[x, y]];
      let touchesB = false;
      let touchesW = false;

      while (stack.length > 0) {
        const [cx, cy] = stack.pop()!;
        const i = idx(size, cx, cy);
        if (visited.has(i)) continue;
        if (board[i] !== ".") {
          if (board[i] === "B") touchesB = true;
          if (board[i] === "W") touchesW = true;
          continue;
        }
        visited.add(i);
        region.push(i);
        for (const [nx, ny] of neighbors(size, cx, cy)) {
          const ni = idx(size, nx, ny);
          const cell = board[ni] as Cell;
          if (cell === ".") {
            if (!visited.has(ni)) stack.push([nx, ny]);
          } else if (cell === "B") {
            touchesB = true;
          } else if (cell === "W") {
            touchesW = true;
          }
        }
      }

      if (touchesB && !touchesW) blackTerritory += region.length;
      else if (touchesW && !touchesB) whiteTerritory += region.length;
    }
  }

  const blackScore = blackStones + blackTerritory;
  const whiteScore = whiteStones + whiteTerritory + komi;
  let winner: Color | "draw" = "draw";
  if (blackScore > whiteScore) winner = "B";
  else if (whiteScore > blackScore) winner = "W";

  return {
    blackStones,
    whiteStones,
    blackTerritory,
    whiteTerritory,
    blackScore,
    whiteScore,
    komi,
    winner,
  };
}
