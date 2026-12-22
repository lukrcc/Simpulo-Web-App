"use client";

// A House's rooms with their price per person (CLAUDE.md "Preis pro Zimmer über Stufen") in the viewer's currency, formatted – for the House
// page ("Rooms from €…" and the list), the request sheet (the wish room) and the move-in sheet. Only for a House with a room plan (or rooms
// of its own with tiers); else null – it keeps one price per person.
import { useFormatLocale } from "@/i18n/formatLocale";
import { useRooms } from "@/lib/houses/useRooms";
import { useRoomFactors } from "@/lib/houses/useRoomFactors";
import { guestRoomPrices, isExternalHouse } from "@/lib/pricing";
import { useStore } from "@/lib/store";
import type { Stay } from "@/lib/types";
import { usePreferredCurrency } from "@/lib/usePreferredCurrency";

/** An outside House has no rooms – one even price (CLAUDE.md "Preisaufteilung"). */
export function hasRoomTiers(stay: Pick<Stay, "roomPlan" | "rooms"> & Partial<Stay>): boolean {
  if (isExternalHouse(stay as Stay)) return false;
  return Boolean(stay.roomPlan?.length || stay.rooms?.some((r) => r.tier));
}

export function useRoomPrices(stay: Stay) {
  const rooms = useRooms(stay);
  const factors = useRoomFactors();
  const currency = usePreferredCurrency() ?? "EUR";
  const locale = useFormatLocale();
  const me = useStore().currentUserId;
  if (!hasRoomTiers(stay)) return null;
  const nf = new Intl.NumberFormat(locale, { style: "currency", currency, maximumFractionDigits: 0 });
  // Converted from the House's currency: "≈" (CLAUDE.md "Einheitliche Währung pro Nutzer").
  const money = { format: (n: number) => (currency !== stay.currency ? "≈ " : "") + nf.format(n).replace(/\s/g, " ") };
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
