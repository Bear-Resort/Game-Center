import { createRouter, openPage } from "@nanostores/router";

/** Vite `base` without trailing slash ("" locally, "/Game-Center" on Pages). */
const base = (import.meta.env.BASE_URL.replace(/\/$/, "") || "") as string;

export const router = createRouter({
  home: base || "/",
  room: `${base}/room/:code`,
  play: `${base}/play/:code`,
});

export function goHome() {
  openPage(router, "home");
}

export function goRoom(code: string) {
  openPage(router, "room", { code: code.toUpperCase() });
}

export function goPlay(code: string) {
  openPage(router, "play", { code: code.toUpperCase() });
}
