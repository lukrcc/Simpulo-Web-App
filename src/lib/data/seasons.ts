// Admin › Owner › Saison (CLAUDE.md "Admin › Owner › Saison"): where and when places stand empty while crews want to go there – mock only.
// Pure, no clock: the caller passes the current month. Per region the seasons (Peak / Shoulder / Off-season, months 1–12) and the mock demand
// (crews/intents per month); per place its season prices (monthlyPrice, EUR) and maxGuests, and per month booked yes/no (deterministic –
// off-season mostly free). TODO(backend): seasons and maxGuests on the listing, demand from the intents, booked from the windows.
import { convert } from "@/lib/currency";
import type { Place } from "@/lib/types";

export type SeasonKind = "peak" | "shoulder" | "off";
export interface Season {
  kind: SeasonKind;
  /** Months 1–12 */
  months: number[];
  /** The whole place a month in this season, EUR */
  monthlyPrice: number;
}

export interface SeasonRegion {
  id: string;
  /** Matches a place's city, area or region (lower case) */
  match: readonly string[];
  /** Months 1–12 per season */
  peak: readonly number[];
  shoulder: readonly number[];
  /** Crews/intents that want to go there, January … December */
  demand: readonly number[];
}

/** The regions (German names in admin.de.ts ownerLeads.season.regions). Mallorca and Kapstadt have no place yet – demand without supply. */
export const SEASON_REGIONS: readonly SeasonRegion[] = [
  { id: "bali", match: ["bali", "canggu", "ubud", "uluwatu"], peak: [7, 8, 12], shoulder: [4, 5, 6, 9], demand: [4, 3, 3, 4, 5, 6, 8, 8, 5, 4, 3, 7] },
  { id: "chiangmai", match: ["chiang mai"], peak: [11, 12, 1, 2], shoulder: [3, 10], demand: [5, 4, 3, 2, 1, 2, 2, 2, 2, 3, 4, 5] },
  { id: "lisbon", match: ["lisbon", "ericeira"], peak: [6, 7, 8, 9], shoulder: [4, 5, 10], demand: [2, 2, 3, 4, 5, 6, 6, 6, 5, 3, 2, 2] },
  { id: "mallorca", match: ["mallorca", "palma"], peak: [6, 7, 8, 9], shoulder: [4, 5, 10], demand: [1, 1, 2, 3, 3, 4, 5, 4, 4, 2, 1, 1] },
  { id: "capetown", match: ["cape town"], peak: [12, 1, 2], shoulder: [3, 4, 11], demand: [3, 3, 3, 2, 1, 1, 1, 1, 1, 2, 3, 4] },
  { id: "mexicocity", match: ["mexico city"], peak: [11, 12, 1, 2, 3], shoulder: [4, 10], demand: [3, 3, 3, 2, 2, 1, 1, 1, 2, 2, 3, 3] },
  { id: "bangkok", match: ["bangkok"], peak: [11, 12, 1, 2], shoulder: [3, 10], demand: [3, 3, 2, 1, 1, 1, 1, 1, 1, 2, 3, 3] },
];

/** A season's price against the place's rent (shoulder = the rent). */
const PRICE_FACTOR: Record<SeasonKind, number> = { peak: 1.15, shoulder: 1, off: 0.8 };
/** How often a place is booked in a month of that season (mock). */
const BOOKED_SHARE: Record<SeasonKind, number> = { peak: 0.85, shoulder: 0.5, off: 0.15 };

export function regionOf(place: Place): SeasonRegion | null {
  const keys = [place.listing?.location.city, place.listing?.location.area, place.listing?.location.region, place.address.city, place.address.region].filter(Boolean).map((s) => s!.toLowerCase());
  return SEASON_REGIONS.find((r) => r.match.some((m) => keys.includes(m))) ?? null;
}

export function seasonKind(region: SeasonRegion, month: number): SeasonKind {
  return region.peak.includes(month) ? "peak" : region.shoulder.includes(month) ? "shoulder" : "off";
}

/** Guests a place takes (mock): one per bed, a shared room one more, a villa two more (couples' rooms). */
export function maxGuestsOf(place: Place): number {
  const l = place.listing;
  if (!l) return place.rooms;
  return l.beds + l.roomKinds.filter((k) => k === "shared").length + (l.type === "villa" ? 2 : 0);
}

export function seasonsOf(place: Place, region: SeasonRegion): Season[] {
  const rent = convert(place.monthlyRent, place.currency, "EUR");
  const all = Array.from({ length: 12 }, (_, i) => i + 1);
  return (["peak", "shoulder", "off"] as const).map((kind) => ({ kind, months: all.filter((m) => seasonKind(region, m) === kind), monthlyPrice: Math.round(rent * PRICE_FACTOR[kind]) }));
}

/** A small stable hash 0–1 of a text – the mock's dice. */
function dice(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return ((h >>> 0) % 1000) / 1000;
}

/** Booked in this month (1–12)? Mock: by the season's share, the same answer every render. */
export function bookedIn(place: Place, region: SeasonRegion, month: number): boolean {
  return dice(`${place.id}:${month}`) < BOOKED_SHARE[seasonKind(region, month)];
}

/** "YYYY-MM" of the 12 months from the current one on. */
export function nextMonths(current: string, count = 12): string[] {
  const [y, m] = current.split("-").map(Number);
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 + i, 1));
    return d.toISOString().slice(0, 7);
  });
}
const monthNo = (ym: string) => Number(ym.slice(5, 7));

export interface SeasonPlace {
  place: Place;
  region: SeasonRegion | null;
  maxGuests: number;
  seasons: Season[];
}

/** The live listed places with their season facts. */
export function seasonPlaces(places: readonly Place[]): SeasonPlace[] {
  return places
    .filter((p) => p.listing?.status === "live")
    .map((place) => {
      const region = regionOf(place);
      return { place, region, maxGuests: maxGuestsOf(place), seasons: region ? seasonsOf(place, region) : [] };
    });
}

export interface SeasonMonthRow {
  month: string;
  demand: number;
  free: number;
  /** Demand − free places: above 0 more crews than free places */
  gap: number;
}

/** Demand and free places per month for one region (or all, `regionId` null). */
export function seasonRows(list: readonly SeasonPlace[], months: readonly string[], regionId: string | null): SeasonMonthRow[] {
  const regions = SEASON_REGIONS.filter((r) => regionId === null || r.id === regionId);
  return months.map((month) => {
    const m = monthNo(month);
    const demand = regions.reduce((s, r) => s + r.demand[m - 1], 0);
    const free = list.filter((p) => p.region && regions.includes(p.region) && !bookedIn(p.place, p.region, m)).length;
    return { month, demand, free, gap: demand - free };
  });
}

export interface SeasonChance {
  region: SeasonRegion;
  month: string;
  demand: number;
  free: number;
  gap: number;
  /** Places free (steer crews there) or missing (find owners) */
  kind: "free" | "missing";
}

/** Demand at least this many crews counts as high (mock). */
export const HIGH_DEMAND = 3;

/** Region and month with high demand where places are free or missing – the biggest demand first. */
export function seasonChances(list: readonly SeasonPlace[], months: readonly string[]): SeasonChance[] {
  return SEASON_REGIONS.flatMap((region) =>
    months.map((month) => {
      const [row] = seasonRows(list, [month], region.id);
      const offered = list.filter((p) => p.region === region).length;
      return { region, month, demand: row.demand, free: row.free, gap: row.gap, kind: offered === 0 || row.free === 0 ? ("missing" as const) : ("free" as const) };
    }),
  )
    .filter((c) => c.demand >= HIGH_DEMAND)
    .toSorted((a, b) => b.gap - a.gap || b.demand - a.demand);
}

/** The region with the biggest gap (demand above free places) over these months. */
export function biggestGap(list: readonly SeasonPlace[], months: readonly string[]): { region: SeasonRegion; gap: number } | null {
  const rows = SEASON_REGIONS.map((region) => ({ region, gap: seasonRows(list, months, region.id).reduce((s, r) => s + Math.max(0, r.gap), 0) }));
  const top = rows.toSorted((a, b) => b.gap - a.gap)[0];
  return top && top.gap > 0 ? top : null;
}

/** Free months of a place in these months. */
export function freeMonths(p: SeasonPlace, months: readonly string[]): string[] {
  return p.region ? months.filter((m) => !bookedIn(p.place, p.region!, monthNo(m))) : [];
}

/** Places this big or bigger count as large. */
export const LARGE_GUESTS = 6;

/** The cheapest price per person and month (the cheapest season ÷ guests), EUR. */
export function cheapestPerPerson(p: SeasonPlace): number | null {
  const min = Math.min(...p.seasons.map((s) => s.monthlyPrice));
  return Number.isFinite(min) && p.maxGuests > 0 ? Math.round(min / p.maxGuests) : null;
}

export function seasonNow(p: SeasonPlace, current: string): SeasonKind | null {
  return p.region ? seasonKind(p.region, monthNo(current)) : null;
}
