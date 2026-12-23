"use client";

import { allHouseNeeds, BADGE_NEEDS } from "@/lib/houseNeeds";
import { useStore, unreadMessageCount } from "@/lib/store";
import { useNow } from "@/lib/useNow";
import { verificationOf } from "@/lib/verification";

/**
 * The badges, in ONE place (CLAUDE.md "Nachrichten vs. Aufgaben vs. House-Seite"):
 *   messages – unread messages from others in conversations; the Simpulo thread is history only and never counts
 *   manage   – the Houses tab: the open tasks of Needs you – per House from lib/houseNeeds.ts (pay your share, requests to review, shares to
 *              confirm, "Who picks first?", your turn to pick a room) plus your missing payout verification while a payout is waiting. It only
 *              drops when the task is done – opening the page doesn't change it.
 * Read after the mount (the clock) – the first render is 0, like the server's.
 */
export function useNavBadges(): { messages: number; manage: number } {
  const store = useStore();
  const now = useNow();
  const me = store.currentUserId;
  if (!me) return { messages: 0, manage: 0 };
  const tasks = now === null ? 0 : allHouseNeeds(store, me, now).reduce((sum, h) => sum + h.needs.filter((n) => BADGE_NEEDS.includes(n.kind)).length, 0);
  const mine = new Set(store.stays.filter((s) => s.hostId === me).map((s) => s.id));
  const payoutWaiting = store.payments.some((p) => mine.has(p.stayId) && p.status === "paid" && p.userId !== me);
  const user = store.users.find((u) => u.id === me);
  const verify = payoutWaiting && user && verificationOf(user).level !== "payouts_ready" ? 1 : 0;
  return { messages: unreadMessageCount(store), manage: tasks + verify };
}
