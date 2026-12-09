import { useStore } from "@nanostores/react";
import { Settings2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { t } from "@/lib/i18n";
import { $confirmTap, $language, setConfirmTap } from "@/lib/states";

export function GameSettings() {
  const language = useStore($language);
  const confirmTap = useStore($confirmTap);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="text-[#fff8e8] hover:bg-white/10 hover:text-[#fff8e8]"
          aria-label={t("gameSettings", language)}
        >
          <Settings2 className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72 space-y-3 p-3">
        <div className="font-display text-sm font-semibold text-primary">
          {t("gameSettings", language)}
        </div>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Label htmlFor="confirm-tap" className="text-foreground">
              {t("confirmTap", language)}
            </Label>
            <p className="mt-1 text-xs text-muted-foreground">
              {t("confirmTapHint", language)}
            </p>
          </div>
          <Switch
            id="confirm-tap"
            checked={confirmTap}
            onCheckedChange={setConfirmTap}
            aria-label={t("confirmTap", language)}
          />
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
