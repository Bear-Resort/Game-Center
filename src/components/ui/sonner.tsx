import { useStore } from "@nanostores/react";
import { Toaster as Sonner, type ToasterProps } from "sonner";

import { $theme } from "@/lib/states";

export function Toaster({ ...props }: ToasterProps) {
  const theme = useStore($theme);

  return (
    <Sonner
      theme={theme === "night" ? "dark" : "light"}
      className="toaster group"
      position="top-center"
      richColors
      closeButton
      {...props}
    />
  );
}
