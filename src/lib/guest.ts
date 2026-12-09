const PLAYER_ID_KEY = "bear-game-center-player-id";
const DISPLAY_NAME_KEY = "bear-game-center-display-name";

function createId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `guest-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function getOrCreatePlayerId(): string {
  const existing = localStorage.getItem(PLAYER_ID_KEY);
  if (existing) return existing;
  const id = createId();
  localStorage.setItem(PLAYER_ID_KEY, id);
  return id;
}

export function getDisplayName(): string {
  return localStorage.getItem(DISPLAY_NAME_KEY) ?? "";
}

export function setDisplayName(name: string) {
  localStorage.setItem(DISPLAY_NAME_KEY, name.trim());
}

export function ensureDisplayName(fallback: string): string {
  const current = getDisplayName().trim();
  if (current) return current;
  const name = fallback.trim() || "Guest";
  setDisplayName(name);
  return name;
}
