import { useState } from "react";
import { useStore } from "@nanostores/react";

import { GuestAvatar } from "@/components/GuestAvatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getDisplayName, setDisplayName } from "@/lib/guest";
import { t } from "@/lib/i18n";
import { $language } from "@/lib/states";

export function UserCenter() {
  const language = useStore($language);
  const [name, setName] = useState(() => getDisplayName());
  const [savedFlash, setSavedFlash] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const label = name.trim() || t("namePlaceholder", language);

  function save() {
    if (!name.trim()) {
      setError(t("needName", language));
      return;
    }
    setDisplayName(name);
    setError(null);
    setSavedFlash(true);
    window.setTimeout(() => setSavedFlash(false), 1200);
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="inline-flex max-w-[10rem] items-center gap-2 rounded-full border border-white/25 bg-black/15 py-1 pl-1 pr-3 text-left text-[#fff8e8] transition hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f7ed9f]"
          aria-label={t("yourName", language)}
        >
          <GuestAvatar />
          <span className="truncate text-xs font-medium">{label}</span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <Label htmlFor="topbar-display-name">{t("yourName", language)}</Label>
        <div className="mt-2 flex gap-2">
          <Input
            id="topbar-display-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t("namePlaceholder", language)}
            onKeyDown={(e) => {
              if (e.key === "Enter") save();
            }}
          />
          <Button type="button" variant="secondary" size="sm" onClick={save}>
            {savedFlash ? "✓" : t("saveName", language)}
          </Button>
        </div>
        {error ? (
          <p className="mt-2 text-xs text-destructive" role="alert">
            {error}
          </p>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
