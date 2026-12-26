// In-app notifications (CLAUDE.md "In-App-Benachrichtigungen"): the data model, the 15-minute bundling (pure) and a tiny in-tab store.
// Mock, no real push, no bell and no inbox: a notice only ever shows as the toast. TODO(backend): a Firestore collection + FCM.
import { useSyncExternalStore } from "react";
import { NOTICE_BUNDLE_MS, NOTICE_KEEP } from "@/config/inAppNotices";

export type NoticeType = "join_request" | "payment_due" | "vote" | "chat";

export interface InAppNotice {
  id: string;
  type: NoticeType;
  houseId: string;
  /** Who did it – newest first, each once (bundled notices collect them) */
  actorIds: string[];
  /** ISO, the newest event in it */
  createdAt: string;
  read: boolean;
  deepLink: string;
  /** How many events are bundled in it */
  count: number;
  /** A single join request: answered right in the toast */
  requestId?: string;
  /** A chat line's text (one message only) */
  preview?: string;
}

/** PURE: add an event – the same type + House within NOTICE_BUNDLE_MS joins the existing notice (moved to the front, unread again). */
export function bundleNotice(list: readonly InAppNotice[], incoming: InAppNotice, windowMs = NOTICE_BUNDLE_MS): InAppNotice[] {
  const at = Date.parse(incoming.createdAt);
  const same = list.find((n) => n.type === incoming.type && n.houseId === incoming.houseId && Math.abs(at - Date.parse(n.createdAt)) <= windowMs);
  if (!same) return [incoming, ...list].slice(0, NOTICE_KEEP);
  const merged: InAppNotice = {
    ...same,
    actorIds: [...new Set([...incoming.actorIds, ...same.actorIds])],
    createdAt: incoming.createdAt,
    count: same.count + incoming.count,
    read: false,
    // A bundle has no single request or line any more.
    requestId: undefined,
    preview: undefined,
  };
  return [merged, ...list.filter((n) => n.id !== same.id)];
}

let notices: InAppNotice[] = [];
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function pushNotice(n: InAppNotice) {
  notices = bundleNotice(notices, n);
  emit();
}

export function markNoticeRead(id: string) {
  notices = notices.map((n) => (n.id === id ? { ...n, read: true } : n));
  emit();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const EMPTY: InAppNotice[] = [];

/** The notices of this tab; the server (and the first render) has none. */
export function useNotices(): readonly InAppNotice[] {
  return useSyncExternalStore(subscribe, () => notices, () => EMPTY);
}
