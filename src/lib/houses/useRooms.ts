"use client";

import { useStore } from "@/lib/store";
import type { Stay } from "@/lib/types";
import { freeRoomWindows, hasWholeRoom, nextFreeFrom, roomsOf } from "./rules";
import { HOUSE_RULES } from "@/config/houses";
import { daysBetween } from "./rules";
import { useTodayIso } from "@/lib/birthDate";

/** A House's rooms (lib/houses/rules.ts) with the store's requests. */
export function useRooms(stay: Stay) {
  const store = useStore();
  return roomsOf(stay, store.joinRequests);
}

/**
 * The card's line for a flowing House (CLAUDE.md "Fließendes House"): no whole room free from the start, but a room from a later day – how
 * many rooms are free from that day on (for at least the minimum stay) and the day. null otherwise (the usual "2 spots left" stays).
 */
export function useRoomHint(stay: Stay): { count: number; from: string } | null {
  const rooms = useRooms(stay);
  const today = useTodayIso() ?? undefined;
  if (hasWholeRoom(stay, rooms, today)) return null;
  const from = nextFreeFrom(stay, rooms, today);
  if (!from) return null;
  const count = freeRoomWindows(stay, rooms, today).filter((w) => w.from === from && daysBetween(w.from, w.to) >= HOUSE_RULES.minStayDays).length;
  return { count, from };
}
