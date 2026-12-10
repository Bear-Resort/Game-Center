import { Button } from "@/components/ui/button";
import { UNO_COLOR_HEX, type UnoColor } from "./cards";

const COLORS: UnoColor[] = ["R", "Y", "G", "B"];

type Props = {
  disabled?: boolean;
  onPick: (color: UnoColor) => void;
};

export function UnoColorPicker({ disabled, onPick }: Props) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      {COLORS.map((c) => (
        <Button
          key={c}
          type="button"
          size="sm"
          disabled={disabled}
          className="min-w-16 text-white"
          style={{ backgroundColor: UNO_COLOR_HEX[c] }}
          onClick={() => onPick(c)}
        >
          {c}
        </Button>
      ))}
    </div>
  );
}
