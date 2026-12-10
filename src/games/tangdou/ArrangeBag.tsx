import { useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "@nanostores/react";

import { t } from "@/lib/i18n";
import { $language } from "@/lib/states";

import { CandyDisc } from "./CandyDisc";
import { LINE_SIZE, isTangdouColor, type TangdouColor } from "./colors";

export type ArrangeController = {
  clear: () => void;
  confirm: () => void;
  canConfirm: boolean;
  hasAny: boolean;
  filled: number;
  total: number;
};

type CandyToken = {
  id: string;
  color: TangdouColor;
};

type Pos = { x: number; y: number };

type Props = {
  generated: string;
  busy?: boolean;
  onConfirm: (bag: string) => void;
  onController?: (controller: ArrangeController) => void;
};

const SNAP_PX = 44;
/** Disc radius in CSS px (matches size-9 / size-10). */
const DISC_R_PX = 18;
const PAD_PX = 4;

function initialScatter(generated: string): {
  tokens: CandyToken[];
  positions: Record<string, Pos>;
} {
  const colors = generated.split("").filter(isTangdouColor);
  const tokens: CandyToken[] = [];
  const positions: Record<string, Pos> = {};
  colors.forEach((color, i) => {
    const id = `c-${i}-${color}`;
    const col = i % 3;
    const row = Math.floor(i / 3);
    tokens.push({ id, color });
    positions[id] = {
      x: 20 + col * 30 + (((i * 17) % 7) - 3),
      y: 12 + row * 13 + ((i * 11) % 5),
    };
  });
  return { tokens, positions };
}

function traySize(el: HTMLElement | null): { w: number; h: number } {
  if (!el) return { w: 160, h: 360 };
  const r = el.getBoundingClientRect();
  return { w: Math.max(1, r.width), h: Math.max(1, r.height) };
}

function clampPos(p: Pos, w: number, h: number): Pos {
  const minX = ((DISC_R_PX + PAD_PX) / w) * 100;
  const maxX = 100 - minX;
  const minY = ((DISC_R_PX + PAD_PX) / h) * 100;
  const maxY = 100 - minY;
  return {
    x: Math.max(minX, Math.min(maxX, p.x)),
    y: Math.max(minY, Math.min(maxY, p.y)),
  };
}

/**
 * Separate overlapping discs in pixel space so tall trays don't warp collisions.
 * When `movingId` is set, only others are pushed (dragged candy stays under the finger).
 */
function resolveCollisions(
  positions: Record<string, Pos>,
  trayIds: Set<string>,
  movingId: string | null,
  w: number,
  h: number,
): { next: Record<string, Pos>; bumped: string[] } {
  const ids = [...trayIds];
  const next = { ...positions };
  const bumped = new Set<string>();
  const minDist = DISC_R_PX * 2 + 2;

  const toPx = (p: Pos) => ({ x: (p.x / 100) * w, y: (p.y / 100) * h });
  const toPct = (px: number, py: number): Pos =>
    clampPos({ x: (px / w) * 100, y: (py / h) * 100 }, w, h);

  const passes = movingId ? 2 : 5;
  for (let pass = 0; pass < passes; pass++) {
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const a = ids[i]!;
        const b = ids[j]!;
        if (!next[a] || !next[b]) continue;
        const pa = toPx(next[a]!);
        const pb = toPx(next[b]!);
        let dx = pb.x - pa.x;
        let dy = pb.y - pa.y;
        let dist = Math.hypot(dx, dy);
        if (dist < 0.001) {
          dx = 1;
          dy = 0.35;
          dist = Math.hypot(dx, dy);
        }
        if (dist >= minDist) continue;

        const overlap = minDist - dist;
        const nx = dx / dist;
        const ny = dy / dist;
        const aMoving = a === movingId;
        const bMoving = b === movingId;

        if (aMoving) {
          // Keep a fixed; shove b fully
          next[b] = toPct(pb.x + nx * overlap, pb.y + ny * overlap);
          bumped.add(b);
        } else if (bMoving) {
          next[a] = toPct(pa.x - nx * overlap, pa.y - ny * overlap);
          bumped.add(a);
        } else {
          const half = overlap / 2;
          next[a] = toPct(pa.x - nx * half, pa.y - ny * half);
          next[b] = toPct(pb.x + nx * half, pb.y + ny * half);
          bumped.add(a);
          bumped.add(b);
        }
      }
    }
  }

  // Never move the dragged candy away from the pointer
  if (movingId && positions[movingId]) {
    next[movingId] = clampPos(positions[movingId]!, w, h);
  }

  return {
    next,
    bumped: [...bumped].filter((id) => id !== movingId),
  };
}

export function ArrangeBag({
  generated,
  busy,
  onConfirm,
  onController,
}: Props) {
  const language = useStore($language);
  const seed = useMemo(() => initialScatter(generated), [generated]);
  const tokens = seed.tokens;
  const tokenMap = useMemo(
    () => new Map(tokens.map((t) => [t.id, t])),
    [tokens],
  );

  const [line, setLine] = useState<(string | null)[]>(() =>
    Array.from({ length: LINE_SIZE }, () => null),
  );
  const [trayIds, setTrayIds] = useState(() => new Set(tokens.map((t) => t.id)));
  const [positions, setPositions] = useState<Record<string, Pos>>(
    () => seed.positions,
  );
  const [bumpIds, setBumpIds] = useState<Set<string>>(() => new Set());
  const [drag, setDrag] = useState<{
    id: string;
    x: number;
    y: number;
    origin: "tray" | "line";
    fromSlot?: number;
    /** Following pointer inside tray (not floating to line yet) */
    inTray: boolean;
  } | null>(null);

  const lineRef = useRef<HTMLDivElement>(null);
  const trayRef = useRef<HTMLDivElement>(null);
  const bumpTimer = useRef<number | null>(null);

  const filledCount = line.filter(Boolean).length;
  const filled = filledCount === LINE_SIZE;
  const canConfirm = filled && !busy;
  const hasAny = filledCount > 0;

  function bagString() {
    return line
      .map((lid) => (lid ? tokenMap.get(lid)?.color : null))
      .filter((c): c is TangdouColor => !!c)
      .join("");
  }

  function clearLine() {
    setLine(Array.from({ length: LINE_SIZE }, () => null));
    setTrayIds(new Set(tokens.map((t) => t.id)));
    setPositions({ ...seed.positions });
    setBumpIds(new Set());
  }

  useEffect(() => {
    onController?.({
      clear: clearLine,
      confirm: () => {
        if (!canConfirm) return;
        onConfirm(bagString());
      },
      canConfirm,
      hasAny,
      filled: filledCount,
      total: LINE_SIZE,
    });
  }, [canConfirm, hasAny, filledCount, line, busy]);

  const lastBumpAt = useRef(0);
  function flashBump(ids: string[]) {
    if (ids.length === 0) return;
    const now = performance.now();
    if (now - lastBumpAt.current < 90) return;
    lastBumpAt.current = now;
    setBumpIds(new Set(ids));
    if (bumpTimer.current) window.clearTimeout(bumpTimer.current);
    bumpTimer.current = window.setTimeout(() => setBumpIds(new Set()), 260);
  }

  function clientToTray(clientX: number, clientY: number): Pos | null {
    const tray = trayRef.current;
    if (!tray) return null;
    const r = tray.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return null;
    const { w, h } = traySize(tray);
    return clampPos(
      {
        x: ((clientX - r.left) / r.width) * 100,
        y: ((clientY - r.top) / r.height) * 100,
      },
      w,
      h,
    );
  }

  function settle(
    positionsIn: Record<string, Pos>,
    tray: Set<string>,
    movingId: string | null,
  ) {
    const { w, h } = traySize(trayRef.current);
    return resolveCollisions(positionsIn, tray, movingId, w, h);
  }

  function overTray(clientX: number, clientY: number): boolean {
    const tray = trayRef.current;
    if (!tray) return false;
    const r = tray.getBoundingClientRect();
    return (
      clientX >= r.left &&
      clientX <= r.right &&
      clientY >= r.top &&
      clientY <= r.bottom
    );
  }

  function nearestSlot(x: number, y: number): number | null {
    const root = lineRef.current;
    if (!root) return null;
    const rects = Array.from(
      root.querySelectorAll<HTMLElement>("[data-slot]"),
    ).map((el) => el.getBoundingClientRect());
    let best = -1;
    let bestDist = SNAP_PX;
    rects.forEach((r, i) => {
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const d = Math.hypot(x - cx, y - cy);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    });
    return best >= 0 ? best : null;
  }

  function beginDrag(
    e: React.PointerEvent,
    id: string,
    origin: "tray" | "line",
    fromSlot?: number,
  ) {
    if (busy) return;
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    setDrag({
      id,
      x: e.clientX,
      y: e.clientY,
      origin,
      fromSlot,
      inTray: origin === "tray",
    });
  }

  function onPointerMove(e: React.PointerEvent) {
    if (!drag) return;
    const slot = nearestSlot(e.clientX, e.clientY);
    const stayInTray =
      drag.origin === "tray" && slot == null && overTray(e.clientX, e.clientY);

    if (stayInTray) {
      const local = clientToTray(e.clientX, e.clientY);
      if (local) {
        setPositions((prev) => {
          const withMove = { ...prev, [drag.id]: local };
          const { next, bumped } = settle(withMove, trayIds, drag.id);
          if (bumped.length) flashBump(bumped);
          return next;
        });
      }
      setDrag({ ...drag, x: e.clientX, y: e.clientY, inTray: true });
      return;
    }

    setDrag({ ...drag, x: e.clientX, y: e.clientY, inTray: false });
  }

  function onPointerUp(e: React.PointerEvent) {
    if (!drag) return;
    const slot = nearestSlot(e.clientX, e.clientY);
    const id = drag.id;
    const fromSlot = drag.fromSlot;
    const origin = drag.origin;

    // Dropped back inside tray (rearrange only)
    if (slot == null && overTray(e.clientX, e.clientY)) {
      const local = clientToTray(e.clientX, e.clientY);
      if (local) {
        setPositions((prev) => {
          const withMove = { ...prev, [id]: local };
          const tray =
            origin === "line" ? new Set([...trayIds, id]) : trayIds;
          if (origin === "line" && fromSlot != null) {
            setLine((linePrev) => {
              const next = [...linePrev];
              next[fromSlot] = null;
              return next;
            });
            setTrayIds(tray);
          }
          const { next, bumped } = settle(withMove, tray, null);
          if (bumped.length) flashBump(bumped);
          return next;
        });
      }
      setDrag(null);
      return;
    }

    setLine((prev) => {
      const next = [...prev];
      let displaced: string | null = null;

      if (origin === "line" && fromSlot != null) {
        next[fromSlot] = null;
      }

      if (slot != null) {
        displaced = next[slot];
        next[slot] = id;
      }

      setTrayIds((tray) => {
        const t = new Set(tray);
        if (slot != null) {
          t.delete(id);
          if (displaced) {
            t.add(displaced);
            setPositions((prev) => {
              const { w, h } = traySize(trayRef.current);
              const drop = clampPos(
                prev[displaced] ?? {
                  x: 50 + (Math.random() * 16 - 8),
                  y: 42 + (Math.random() * 16 - 8),
                },
                w,
                h,
              );
              const withMove = { ...prev, [displaced!]: drop };
              const { next: settled, bumped } = settle(
                withMove,
                new Set(t),
                null,
              );
              if (bumped.length) flashBump(bumped);
              return settled;
            });
          }
        } else {
          t.add(id);
          const local = clientToTray(e.clientX, e.clientY);
          if (local) {
            setPositions((prev) => {
              const withMove = { ...prev, [id]: local };
              const { next: settled, bumped } = settle(withMove, t, null);
              if (bumped.length) flashBump(bumped);
              return settled;
            });
          }
        }
        return t;
      });

      return next;
    });

    setDrag(null);
  }

  const dragToken = drag ? tokenMap.get(drag.id) : null;
  const showFloating = drag && dragToken && !drag.inTray;

  return (
    <div
      className="tangdou-arrange mx-auto flex h-full min-h-0 w-full max-w-lg flex-col overflow-hidden"
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <div className="grid min-h-0 flex-1 grid-cols-[10.5rem_auto_auto] justify-center gap-5 sm:grid-cols-[12rem_auto_auto] sm:gap-7">
        <div
          ref={trayRef}
          className="tangdou-tray relative min-h-0 overflow-hidden rounded-2xl border border-dashed border-primary/30 bg-card/95"
        >
          <div className="pointer-events-none absolute left-2 top-2 z-10 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
            {t("candyTray", language)}
          </div>
          {tokens
            .filter((tok) => trayIds.has(tok.id))
            .map((tok) => {
              const pos = positions[tok.id] ?? { x: 50, y: 50 };
              const isDragging = drag?.id === tok.id;
              const hiddenFloat = isDragging && !drag.inTray;
              const bump = bumpIds.has(tok.id);
              return (
                <CandyDisc
                  key={tok.id}
                  color={tok.color}
                  size="md"
                  className={`absolute z-[1] ${
                    isDragging && drag.inTray ? "z-20" : ""
                  } ${bump ? "candy-bump" : ""} ${
                    hiddenFloat ? "opacity-0" : ""
                  } ${!isDragging ? "candy-tray-settle" : ""}`}
                  style={{
                    left: `${pos.x}%`,
                    top: `${pos.y}%`,
                    transform: "translate(-50%, -50%)",
                  }}
                  onPointerDown={(e) => beginDrag(e, tok.id, "tray")}
                />
              );
            })}
        </div>

        <div
          ref={lineRef}
          className="tangdou-line flex h-full min-h-0 w-12 flex-col items-center rounded-2xl border bg-card/80 py-1.5 sm:w-14"
        >
          <div className="shrink-0 px-1 pb-0.5 text-center text-[9px] font-medium uppercase tracking-wide text-muted-foreground">
            {t("candyLine", language)}
          </div>
          <div className="flex min-h-0 w-full flex-1 flex-col">
            {line.map((id, i) => {
              const tok = id ? tokenMap.get(id) : null;
              const show = tok && drag?.id !== id;
              return (
                <div
                  key={i}
                  data-slot={i}
                  className="flex min-h-0 flex-1 items-center justify-center"
                >
                  {show ? (
                    <CandyDisc
                      color={tok.color}
                      size="sm"
                      onPointerDown={(e) => beginDrag(e, id!, "line", i)}
                    />
                  ) : (
                    <span className="size-1.5 rounded-full bg-muted-foreground/20" />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div
          className="flex h-full min-h-0 w-10 flex-col items-center py-1.5"
          aria-label={t("attackOrder", language)}
          title={t("attackOrder", language)}
        >
          <span className="shrink-0 px-0.5 pb-1 text-center text-[9px] font-bold uppercase tracking-wide text-[#3d2412]/90">
            {t("attackOrderShort", language)}
          </span>
          <div
            className="flex min-h-0 w-full flex-1 flex-col items-center"
            aria-hidden
          >
            <div className="w-[3px] min-h-0 flex-1 bg-[#3d2412]" />
            {/* Tip overlaps shaft so the arrow reads as one continuous mark. */}
            <div
              className="-mt-[2px] h-0 w-0 shrink-0 border-x-[8px] border-t-[14px] border-x-transparent border-t-[#3d2412]"
            />
          </div>
        </div>
      </div>

      {showFloating ? (
        <CandyDisc
          color={dragToken.color}
          size="md"
          className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-1/2 opacity-95 shadow-xl"
          style={{ left: drag.x, top: drag.y }}
        />
      ) : null}
    </div>
  );
}
