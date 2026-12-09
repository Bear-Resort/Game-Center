import { atom } from "nanostores";

import type { StringKey } from "@/lib/i18n";

/** Runs when the player confirms leaving (leave room / close room / resign). */
export type LeaveHandler = () => Promise<void> | void;

export type LeaveGuard = {
  run: LeaveHandler;
  /** If set, show a button dialog with this message before leaving. */
  confirmKey: StringKey | null;
  confirmLabelKey: StringKey;
  titleKey: StringKey;
  destructive?: boolean;
};

export type LeavePrompt = {
  titleKey: StringKey;
  messageKey: StringKey;
  confirmLabelKey: StringKey;
  destructive?: boolean;
  run: LeaveHandler;
  resolve: (ok: boolean) => void;
};

export const $leaveGuard = atom<LeaveGuard | null>(null);
export const $leavePrompt = atom<LeavePrompt | null>(null);

export function setLeaveGuard(guard: LeaveGuard | null) {
  $leaveGuard.set(guard);
}

/** Used by the play page: resign warning when navigating away. */
export function setLeaveGameHandler(handler: LeaveHandler | null) {
  if (!handler) {
    $leaveGuard.set(null);
    return;
  }
  $leaveGuard.set({
    run: handler,
    confirmKey: "leaveResignWarn",
    confirmLabelKey: "resign",
    titleKey: "resignConfirmTitle",
    destructive: true,
  });
}

/**
 * Open the leave/close/resign dialog and run `run` only if the user confirms.
 */
export function askLeaveConfirm(options: {
  titleKey: StringKey;
  messageKey: StringKey;
  confirmLabelKey: StringKey;
  destructive?: boolean;
  run: LeaveHandler;
}): Promise<boolean> {
  return new Promise((resolve) => {
    $leavePrompt.set({
      ...options,
      resolve,
    });
  });
}

/**
 * If a leave guard is active, show the confirm dialog, then run it.
 * Returns true when navigation may proceed.
 */
export async function requestLeave(): Promise<boolean> {
  const guard = $leaveGuard.get();
  if (!guard) return true;

  if (!guard.confirmKey) {
    try {
      await guard.run();
    } catch {
      // ignore
    }
    $leaveGuard.set(null);
    return true;
  }

  const ok = await askLeaveConfirm({
    titleKey: guard.titleKey,
    messageKey: guard.confirmKey,
    confirmLabelKey: guard.confirmLabelKey,
    destructive: guard.destructive,
    run: async () => {
      await guard.run();
      $leaveGuard.set(null);
    },
  });
  return ok;
}
