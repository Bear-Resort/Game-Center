import { CandyDisc } from "./CandyDisc";
import { isTangdouColor, type TangdouColor } from "./colors";

type Props = {
  bag: string;
  /** How many prefix candies are marked for removal */
  markedCount?: number;
  /** Marked indices already dragged away — leave empty holes (no compact) */
  emptyIndices?: number[];
  /** Indices within the marked prefix that are selected */
  selectedIndices?: number[];
  interactive?: boolean;
  onToggleIndex?: (index: number) => void;
  onDragMarked?: (e: React.PointerEvent, indices: number[]) => void;
  label?: string;
  className?: string;
};

export function BagLine({
  bag,
  markedCount = 0,
  emptyIndices = [],
  selectedIndices = [],
  interactive,
  onToggleIndex,
  onDragMarked,
  label,
  className,
}: Props) {
  const candies = bag.split("").filter(isTangdouColor) as TangdouColor[];
  const selected = new Set(selectedIndices);
  const empty = new Set(emptyIndices);

  return (
    <div
      className={`relative flex h-full w-12 shrink-0 flex-col items-center overflow-hidden rounded-2xl border bg-card/95 px-2 py-1.5 sm:w-14 ${className ?? ""}`}
    >
      {label ? (
        <div className="relative z-20 mb-1 max-w-[5.5rem] shrink-0 truncate bg-card/95 px-0.5 text-center text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
          {label}
        </div>
      ) : null}
      <div className="relative z-0 flex min-h-0 w-full flex-1 flex-col items-center justify-end gap-0.5 pb-0.5">
        {candies.length === 0 ? (
          <p className="text-sm text-muted-foreground">—</p>
        ) : (
          candies.map((color, i) => {
            const marked = i < markedCount;
            const isEmpty = empty.has(i);
            const isSelected = selected.has(i);
            if (isEmpty) {
              return (
                <span
                  key={`hole-${i}`}
                  className="inline-flex size-7 shrink-0 sm:size-8"
                  aria-hidden
                />
              );
            }
            return (
              <CandyDisc
                key={`${i}-${color}`}
                color={color}
                size="sm"
                marked={marked}
                selected={isSelected}
                className="relative z-0 shrink-0"
                onPointerDown={
                  interactive && marked
                    ? (e) => {
                        if (isSelected && selectedIndices.length > 0) {
                          onDragMarked?.(e, selectedIndices);
                        } else if (
                          selectedIndices.length > 0 &&
                          !isSelected
                        ) {
                          onToggleIndex?.(i);
                        } else {
                          onToggleIndex?.(i);
                          onDragMarked?.(e, [i]);
                        }
                      }
                    : undefined
                }
              />
            );
          })
        )}
      </div>
    </div>
  );
}
