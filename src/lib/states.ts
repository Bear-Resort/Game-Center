import Cookies from "js-cookie";
import { atom } from "nanostores";

export type Language = "en" | "zh";
export type Theme = "day" | "night";

function getInitialLanguage(): Language {
  const saved = Cookies.get("language");
  if (saved === "en" || saved === "zh") return saved;
  return "en";
}

function getInitialTheme(): Theme {
  const saved = Cookies.get("theme");
  if (saved === "day" || saved === "night") return saved;
  return "day";
}

export const $language = atom<Language>(getInitialLanguage());
export const $theme = atom<Theme>(getInitialTheme());

/** Mobile/tablet: require two taps to place a stone (select, then confirm). */
function getInitialConfirmTap(): boolean {
  return Cookies.get("confirmTap") === "1";
}

export const $confirmTap = atom<boolean>(getInitialConfirmTap());

export function setLanguage(language: Language) {
  $language.set(language);
  Cookies.set("language", language, { expires: 365 });
}

export function setTheme(theme: Theme) {
  $theme.set(theme);
  Cookies.set("theme", theme, { expires: 365 });
  document.documentElement.classList.toggle("night", theme === "night");
}

export function setConfirmTap(enabled: boolean) {
  $confirmTap.set(enabled);
  Cookies.set("confirmTap", enabled ? "1" : "0", { expires: 365 });
}

export function initTheme() {
  document.documentElement.classList.toggle("night", $theme.get() === "night");
}
