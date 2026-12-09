import { useStore } from "@nanostores/react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { publicUrl } from "@/lib/assets";
import { t } from "@/lib/i18n";
import { requestLeave } from "@/lib/leaveGuard";
import { $language } from "@/lib/states";

const RESORT_URL = "https://bear-resort.github.io/";

export function BearResortLink() {
  const language = useStore($language);

  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          className="ml-1 inline-flex size-8 items-center justify-center rounded-md border border-white/20 bg-black/10 transition hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f7ed9f]"
          aria-label={t("bearResort", language)}
          title={t("bearResort", language)}
        >
          <img
            src={publicUrl("default-bear.gif")}
            alt=""
            width={25}
            height={25}
            className="size-[25px] object-contain"
          />
        </button>
      </DialogTrigger>
      <DialogContent className="w-[min(100%-2rem,24rem)]">
        <DialogHeader>
          <div className="mb-2 flex items-center gap-3">
            <img
              src={publicUrl("default-bear.gif")}
              alt=""
              className="size-12 rounded-lg bg-[#e2d8b7] object-contain p-1"
            />
            <DialogTitle>{t("bearResort", language)}</DialogTitle>
          </div>
          <DialogDescription className="text-left leading-relaxed">
            {t("bearResortIntro", language)}
          </DialogDescription>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">{t("bearResortMore", language)}</p>
        <DialogFooter>
          <Button
            type="button"
            variant="chrome"
            onClick={() => {
              void (async () => {
                if (await requestLeave()) {
                  window.location.assign(RESORT_URL);
                }
              })();
            }}
          >
            {t("backToResort", language)}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
