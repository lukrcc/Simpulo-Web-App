"use client";

// "Start this House" from a Suggested House (CLAUDE.md "Suggested → Start this House"): one sheet for the whole app
// (components/stay/StartHouseSheet.tsx, mounted once in AppShell), opened with openStartHouse(id) from a Suggested card's hover action and the
// proposal's page – no page change.
import { useSyncExternalStore } from "react";
import { placeByName } from "./data/places";
import type { Stay } from "./types";

let openId: string | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function openStartHouse(stayId: string) {
  openId = stayId;
  emit();
}
export function closeStartHouse() {
  openId = null;
  emit();
}
export function useStartHouseOpen(): string | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => openId,
    () => null,
  );
}

const DAY = 86_400_000;
const addMonths = (iso: string, n: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 10);
};

/** The proposal's dates – or, if they've begun already, the same length from the next month on that still lies ahead (month by month). */
export function datesFromTemplate(template: Pick<Stay, "startDate" | "endDate">, today: string): { start: string; end: string } {
  let start = template.startDate.slice(0, 10);
  let end = template.endDate.slice(0, 10);
  for (let i = 0; i < 36 && start < today; i++) {
    start = addMonths(start, 1);
    end = addMonths(end, 1);
  }
  return { start, end };
}

/** Nights between two days (for the one-night minimum). */
export const nightsBetween = (start: string, end: string) => Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / DAY);

/** The spots a started House can have (CLAUDE.md "Suggested → Start this House"). */
export const START_SPOTS = { min: 2, max: 8 } as const;

/** "Edit details": the full Open a House flow with everything from the proposal (?template= – title, photos, text, crew – plus the place,
 *  the dates, the vibe, the lifestyle and the budget as the flow's own parameters). */
export function templateHref(template: Stay, pick?: { start: string; end: string; spots: number; min: number; max: number }): string {
  const q = new URLSearchParams({ template: template.id });
  const place = placeByName(template.location?.city ?? template.city ?? "");
  if (place) q.set("place", place.id);
  q.set("vibe", template.vibe);
  if (template.lifestyle) q.set("life", template.lifestyle);
  if (pick) {
    q.set("from", pick.start);
    q.set("to", pick.end);
    q.set("spots", String(pick.spots));
  } else q.set("month", template.startDate.slice(0, 7));
  const min = pick?.min ?? template.budgetPerPerson?.min;
  const max = pick?.max ?? template.budgetPerPerson?.max;
  if (min && max && max >= min) {
    q.set("min", String(Math.round(min)));
    q.set("max", String(Math.round(max)));
    q.set("cur", template.currency ?? "EUR");
  }
  return `/create?${q}`;
}
