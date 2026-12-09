import { toast } from "sonner";

import { t, type StringKey } from "@/lib/i18n";
import { $language } from "@/lib/states";

/** Show a short toast using the current UI language. */
export function notify(key: StringKey, kind: "info" | "error" = "info") {
  const message = t(key, $language.get());
  if (kind === "error") {
    toast.error(message);
  } else {
    toast(message);
  }
}
