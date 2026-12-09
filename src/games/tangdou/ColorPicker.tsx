import { useStore } from "@nanostores/react";

import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { $language } from "@/lib/states";

import {
  CANDY_FILL,
  CANDY_LABEL,
  TANGDOU_COLORS,
  type TangdouColor,
} from "./colors";

type Props = {
  disabled?: boolean;
  onPick: (color: TangdouColor) => void;
};

/** Fog of war: all colors offered; server rejects if absent from opponent bag. */
export function ColorPicker({ disabled, onPick }: Props) {
  const language = useStore($language);

  return (
    <div className="flex flex-nowrap items-center justify-center gap-1.5">
      {TANGDOU_COLORS.map((color) => (
        <Button
          key={color}
          type="button"
          variant="outline"
          size="sm"
          disabled={disabled}
          className="gap-1.5 px-2"
          onClick={() => onPick(color)}
        >
          <span
            className={`size-3.5 rounded-full shadow-sm ${CANDY_FILL[color]}`}
          />
          {t(CANDY_LABEL[color], language)}
        </Button>
      ))}
    </div>
  );
}
