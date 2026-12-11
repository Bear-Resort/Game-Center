import type { Language } from "@/lib/states";
import { t, type StringKey } from "@/lib/i18n";

const CODE_TO_KEY: Record<string, StringKey> = {
  KO: "errKo",
  "Illegal ko recapture": "errKo",
  SUICIDE: "errSuicide",
  "Suicide is illegal": "errSuicide",
  OCCUPIED: "errOccupied",
  "Intersection occupied": "errOccupied",
  OUT_OF_BOUNDS: "errOutOfBounds",
  "Out of bounds": "errOutOfBounds",
  "Not your turn": "errNotYourTurn",
  "Game is not in progress": "errNotInProgress",
  "Game already finished": "errAlreadyFinished",
  "Game already started": "errAlreadyStarted",
  "No seat assigned": "errNoSeat",
  "Room not found": "roomNotFound",
  "Room is full": "roomFull",
  "Too many active rooms": "tooManyRooms",
  "Need at least two players": "errNeedTwoPlayers",
  "Illegal play": "errIllegalMove",
  "Invalid card": "errIllegalMove",
  "Choose a color first": "unoChooseColor",
  "Cannot draw now": "errNotYourTurn",
  "Already drew this turn": "unoAfterDraw",
  "Draw before passing": "unoAfterDraw",
  "Cannot pass now": "errNotYourTurn",
  "Must resolve draw stack": "errIllegalMove",
  "Must resolve skip": "errIllegalMove",
  "Not an Uno room": "errorGeneric",
  "Invalid room code": "invalidCode",
  "Display name required": "needName",
  "Only the host can start the game": "onlyHostStarts",
  "Only the host can kick players": "errOnlyHost",
  "Only the host can close the room": "errOnlyHost",
  "Only the host can choose colors": "errOnlyHost",
  "Only the host can change board size": "errOnlyHost",
  "Only the host can choose the game": "errOnlyHost",
  "Only the host can change Uno settings": "errOnlyHost",
  "Host changes settings directly": "errOnlyHost",
  "Only the host or suggester can dismiss": "errOnlyHost",
  "Not in this room": "errorGeneric",
  "Game coming soon": "gameComingSoon",
  "Cannot kick yourself": "errCannotKickSelf",
  "Need two players": "errNeedTwoPlayers",
  "Rematch already pending": "errRematchPending",
  "Offer already pending": "errOfferPending",
  "No pending offer": "errNoPendingOffer",
  "No pending rematch": "errNoPendingOffer",
  "Opponent left — rematch unavailable": "errRematchOpponentLeft",
  "Color not in bag": "errColorNotInBag",
  "Each color must appear at least once": "errBagColors",
  "Bag must have exactly": "errBagLength",
  "Attack line must have exactly": "errBagLength",
  "Only the arranger can set the bag": "errOnlyArranger",
  "Arrange phase is over": "errArrangeOver",
  "Not a Tangdou room": "errNotTangdou",
};

function extractMessage(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err ?? "");
  // Convex wraps: [CONVEX M(...)] ... Uncaught Error: Actual message
  const uncaught = raw.match(/Uncaught Error:\s*([^\n]+)/i);
  if (uncaught?.[1]) return uncaught[1].trim();
  const convex = raw.match(/Server Error[\s\S]*?(?:Error|error):\s*([^\n]+)/i);
  if (convex?.[1]) return convex[1].trim().replace(/^Uncaught\s+/i, "");
  // Strip Convex request metadata prefixes when present.
  const stripped = raw
    .replace(/\[CONVEX[^\]]*\]\s*/gi, "")
    .replace(/\[Request ID:[^\]]*\]\s*/gi, "")
    .replace(/Server Error\s*/gi, "")
    .trim();
  const plain = stripped.match(/(?:^|\n)(?:Uncaught\s+)?Error:\s*([^\n]+)/i);
  if (plain?.[1]) return plain[1].trim();
  return stripped || raw.trim();
}

function mapMessage(msg: string): StringKey | null {
  const exact = CODE_TO_KEY[msg];
  if (exact) return exact;

  for (const [needle, stringKey] of Object.entries(CODE_TO_KEY)) {
    if (msg.includes(needle)) return stringKey;
  }
  return null;
}

/** Map any Convex / app error to short user-facing copy. */
export function friendlyError(
  err: unknown,
  language: Language,
  fallback: StringKey = "errorGeneric",
): string {
  const msg = extractMessage(err);
  const key = mapMessage(msg);
  if (key) return t(key, language);
  return t(fallback, language);
}

/** Map Convex / Go engine errors (illegal-move fallback). */
export function friendlyGameError(err: unknown, language: Language): string {
  const msg = extractMessage(err);
  const key = mapMessage(msg);
  if (key) return t(key, language);

  if (/cannot|illegal|invalid/i.test(msg)) {
    return t("errIllegalMove", language);
  }

  return t("errIllegalMove", language);
}
