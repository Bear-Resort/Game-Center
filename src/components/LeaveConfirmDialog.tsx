import { useState } from "react";
import { useStore } from "@nanostores/react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { t } from "@/lib/i18n";
import { $leavePrompt } from "@/lib/leaveGuard";
import { $language } from "@/lib/states";

export function LeaveConfirmDialog() {
  const language = useStore($language);
  const prompt = useStore($leavePrompt);
  const [busy, setBusy] = useState(false);

  const open = prompt !== null;

  function finish(ok: boolean) {
    const current = $leavePrompt.get();
    $leavePrompt.set(null);
    current?.resolve(ok);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !busy) finish(false);
      }}
    >
      <DialogContent
        onPointerDownOutside={(e) => {
          if (busy) e.preventDefault();
        }}
        onEscapeKeyDown={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        <DialogHeader>
          <DialogTitle>
            {prompt ? t(prompt.titleKey, language) : ""}
          </DialogTitle>
          <DialogDescription>
            {prompt ? t(prompt.messageKey, language) : ""}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => finish(false)}
          >
            {t("stay", language)}
          </Button>
          <Button
            type="button"
            variant={prompt?.destructive ? "destructive" : "default"}
            disabled={busy || !prompt}
            onClick={() => {
              if (!prompt) return;
              void (async () => {
                setBusy(true);
                try {
                  await prompt.run();
                  finish(true);
                } catch {
                  finish(false);
                } finally {
                  setBusy(false);
                }
              })();
            }}
          >
            {prompt ? t(prompt.confirmLabelKey, language) : ""}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
