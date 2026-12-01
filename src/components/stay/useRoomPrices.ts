"use client";

// A House's rooms with their price per person (CLAUDE.md "Preis pro Zimmer über Stufen") in the viewer's currency, formatted – for the House
// page ("Rooms from €…" and the list), the request sheet (the wish room) and the move-in sheet. Only for a House with a room plan (or rooms
// of its own with tiers); else null – it keeps one price per person.
import { useFormatLocale } from "@/i18n/formatLocale";
import { useRooms } from "@/lib/houses/useRooms";
import { useRoomFactors } from "@/lib/houses/useRoomFactors";
import { guestRoomPrices } from "@/lib/pricing";
import { useStore } from "@/lib/store";
import type { Stay } from "@/lib/types";
import { usePreferredCurrency } from "@/lib/usePreferredCurrency";

export function hasRoomTiers(stay: Pick<Stay, "roomPlan" | "rooms">): boolean {
  return Boolean(stay.roomPlan?.length || stay.rooms?.some((r) => r.tier));
}

export function useRoomPrices(stay: Stay) {
  const rooms = useRooms(stay);
  const factors = useRoomFactors();
  const currency = usePreferredCurrency() ?? "EUR";
  const locale = useFormatLocale();
  const me = useStore().currentUserId;
  if (!hasRoomTiers(stay)) return null;
  const money = new Intl.NumberFormat(locale, { style: "currency", currency, maximumFractionDigits: 0 });
  const list = guestRoomPrices(stay, rooms, factors, currency).map((p) => ({
    ...p,
    label: money.format(p.amount),
    capLabel: p.cap === null ? null : money.format(p.cap),
    mine: Boolean(me && p.room.stays.some((s) => s.personId === me)),
    host: p.room.stays.some((s) => s.personId === stay.hostId),
  }));
  const free = list.filter((p) => p.free > 0);
  const min = (free.length ? free : list).reduce((a, b) => (b.amount < a.amount ? b : a), list[0]);
  return { list, min, estimate: list.some((p) => p.estimate) };
}
