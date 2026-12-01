// Admin › Analyse › Einstiege (CLAUDE.md "Einstiege in Open a House"): per entry into Open a House how often the flow was opened from it,
// how many Houses it brought (house_published with the same entry) and the share. Pure.
import { OPEN_ENTRIES, type OpenEntry } from "@/config/open-house-entries";
import type { GrowthEvent } from "@/lib/growth";

export interface EntryRow {
  entry: OpenEntry;
  opened: number;
  houses: number;
  /** houses ÷ opened; null without an opening */
  rate: number | null;
}

/** The entries in the period, the most Houses first. */
export function entryRows(events: readonly GrowthEvent[], range: { from: string; to: string }): EntryRow[] {
  const opened = new Map<OpenEntry, number>();
  const houses = new Map<OpenEntry, number>();
  for (const e of events) {
    if (!e.entry) continue;
    const day = e.at.slice(0, 10);
    if (day < range.from || day > range.to) continue;
    if (e.name === "open_house_entry") opened.set(e.entry, (opened.get(e.entry) ?? 0) + 1);
    else if (e.name === "house_published") houses.set(e.entry, (houses.get(e.entry) ?? 0) + 1);
  }
  return OPEN_ENTRIES.map((entry) => {
    const o = opened.get(entry) ?? 0;
    const h = houses.get(entry) ?? 0;
    return { entry, opened: o, houses: h, rate: o ? h / o : null };
  }).toSorted((a, b) => b.houses - a.houses || b.opened - a.opened);
}
