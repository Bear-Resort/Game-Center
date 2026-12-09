import { createRouter, openPage } from "@nanostores/router";

export const router = createRouter({
  home: "/",
  room: "/room/:code",
  play: "/play/:code",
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
