"use client";

import { allHouseNeeds, BADGE_NEEDS, byUrgency, type HouseNeed } from "@/lib/houseNeeds";
import { useStore } from "@/lib/store";
import type { Stay } from "@/lib/types";
import { useNow } from "@/lib/useNow";
import { verificationOf } from "@/lib/verification";

export type NeedEntry = { key: string; stay: Stay; need: HouseNeed; due?: string } | { key: "verify"; stay?: undefined; need?: undefined; due?: undefined };

/**
 * The open tasks behind the Houses badge AND its dropdown (CLAUDE.md "Beitrittsanfragen in Needs you") – one list, so the number on the
 * badge is the number of entries: per House the badge kinds of lib/houseNeeds.ts (join requests bundled, pay, confirm payments, choose
 * the place, confirm the booking, the draw, your room pick) plus the missing payout verification while a payout waits. Most urgent first.
 * Read after the mount (the clock): the first render is empty, like the server's.
 */
export function useNeedEntries(): NeedEntry[] {
  const store = useStore();
  const now = useNow();
  const me = store.currentUserId;
  if (!me || now === null || !Array.isArray(store.stays)) return [];
  // Never throw (it runs in the nav on every page): broken or half-loaded data gives an empty list, not a dead app.
  try {
    const house: NeedEntry[] = allHouseNeeds(store, me, now).flatMap(({ stay, needs }) =>
      needs.filter((n) => BADGE_NEEDS.includes(n.kind)).map((need) => ({ key: need.key, stay, need, due: "dueAt" in need ? need.dueAt : undefined })),
    );
    const mine = new Set(store.stays.filter((s) => s.hostId === me).map((s) => s.id));
    const payoutWaiting = (store.payments ?? []).some((p) => mine.has(p.stayId) && p.status === "paid" && p.userId !== me);
    const user = (store.users ?? []).find((u) => u.id === me);
    const verify: NeedEntry[] = payoutWaiting && user && verificationOf(user).level !== "payouts_ready" ? [{ key: "verify" }] : [];
    return [...house.toSorted(byUrgency(now)), ...verify];
  } catch (error) {
    if (process.env.NODE_ENV !== "production") console.error("[needs] could not read the open tasks", error);
    return [];
  }
}
