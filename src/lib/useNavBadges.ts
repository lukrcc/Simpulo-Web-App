"use client";

import { useStore, unreadMessageCount } from "@/lib/store";
import { verificationOf } from "@/lib/verification";

/**
 * The top bar's badges, in ONE place (CLAUDE.md "Badges nur für Dinge, die eine Aktion brauchen"):
 *   messages – unread messages from others (gone once everything is read)
 *   manage   – open tasks that need you: each own House with requests not yet answered (one task, "Review 4 requests" – as Your houses
 *              shows it) · your own payments still due · your missing payout
 *              verification while a payout is waiting (a House of yours with a paid share). It only drops when the task is done – opening
 *              Manage doesn't change it.
 * Saved has none. The store's first render is the server's (logged out: 0) – no hydration difference.
 */
export function useNavBadges(): { messages: number; manage: number } {
  const store = useStore();
  const me = store.currentUserId;
  if (!me) return { messages: 0, manage: 0 };
  const mine = new Set(store.stays.filter((s) => s.hostId === me).map((s) => s.id));
  const requests = new Set(store.joinRequests.filter((r) => mine.has(r.stayId) && (r.status === "pending" || r.status === "waitlist_requested")).map((r) => r.stayId)).size;
  const payments = store.payments.filter((p) => p.userId === me && p.status === "pending").length;
  const payoutWaiting = store.payments.some((p) => mine.has(p.stayId) && p.status === "paid" && p.userId !== me);
  const user = store.users.find((u) => u.id === me);
  const verify = payoutWaiting && user && verificationOf(user).level !== "payouts_ready" ? 1 : 0;
  return { messages: unreadMessageCount(store), manage: requests + payments + verify };
}
