// Admin › Analyse › Orte (CLAUDE.md "Analyse › Orte"): the numbers per place – from the Houses' outcomes (the same source as the rest of
// Analyse) in the admin's period, grouped by region, country or hub; the labels by the rules; the searches without a result. Pure.
import { AREA_HUB_CITIES, HUB_PLACES, PLACE_RULES, type PlaceLabel, type PlaceRules, type RegionId } from "@/config/admin/places";
import type { AdminData, HouseOutcome } from "@/lib/data";
import type { GrowthEvent } from "@/lib/growth";

export type PlaceLevel = "region" | "country" | "hub";
export const PLACE_LEVELS: readonly PlaceLevel[] = ["region", "country", "hub"];

export interface PlaceOf {
  hub: string;
  country: string | null;
  region: RegionId | null;
}

/** Where an outcome is: its hub, the hub's country and region (the admin's additions first, then the table, then the country's region). */
export function placeOfHub(hub: string, data?: Pick<AdminData, "places">): PlaceOf {
  const own = data?.places?.hubRegions?.[hub] ?? HUB_PLACES[hub];
  if (own) return { hub, ...own };
  return { hub, country: null, region: null };
}

export interface PlaceRow {
  key: string;
  houses: number;
  full: number;
  fillRate: number;
  /** EUR per person (share + host fee) */
  avgPrice: number | null;
  /** EUR: what guests paid (shares, host fees, service fees) */
  volume: number;
  /** EUR: what Simpulo kept */
  revenue: number;
  /** EUR: revenue of the full Houses ÷ their number */
  revenuePerFull: number | null;
  /** Guests who found it on Explore */
  exploreShare: number | null;
  /** Guests who came to a second House (any time, anywhere) */
  secondShare: number | null;
  topics: { topic: string; houses: number; fill: number }[];
  origins: { country: string; guests: number }[];
  label: PlaceLabel;
}

const keyOf = (p: PlaceOf, level: PlaceLevel) => (level === "hub" ? p.hub : level === "country" ? (p.country ?? "?") : (p.region ?? "?"));
const top = <T extends string>(counts: Map<T, number>, n: number) => [...counts].toSorted((a, b) => b[1] - a[1]).slice(0, n);

export const rulesOf = (data?: Pick<AdminData, "places">): PlaceRules => ({ ...PLACE_RULES, ...data?.places?.rules });

/** The places in the period ({from, to}: Houses starting then), grouped by level, most Houses first – with their label. */
export function placeRows(outcomes: readonly HouseOutcome[], range: { from: string; to: string }, level: PlaceLevel, data?: Pick<AdminData, "places">): PlaceRow[] {
  const inRange = outcomes.filter((o) => o.startDate >= range.from && o.startDate <= range.to);
  // A guest's second House: anyone in two or more outcomes, at any time.
  const housesPerGuest = new Map<string, number>();
  for (const o of outcomes) for (const g of o.guestIds) housesPerGuest.set(g, (housesPerGuest.get(g) ?? 0) + 1);
  const groups = new Map<string, HouseOutcome[]>();
  for (const o of inRange) {
    const k = keyOf(placeOfHub(o.hub, data), level);
    groups.set(k, [...(groups.get(k) ?? []), o]);
  }
  const rows = [...groups].map(([key, list]): Omit<PlaceRow, "label"> => {
    const full = list.filter((o) => o.fillRate >= 0.999);
    const guests = list.reduce((n, o) => n + o.guestIds.length, 0);
    const priced = list.filter((o) => o.pricePerPerson);
    const revenueOf = (o: HouseOutcome) => o.serviceFee + o.hostFeeShare;
    const unique = new Set(list.flatMap((o) => o.guestIds));
    const explored = list.filter((o) => o.viaExplore !== undefined);
    const topicCount = new Map<string, number>();
    const topicFill = new Map<string, number>();
    for (const o of list) {
      topicCount.set(o.topic, (topicCount.get(o.topic) ?? 0) + 1);
      topicFill.set(o.topic, (topicFill.get(o.topic) ?? 0) + o.fillRate);
    }
    const origin = new Map<string, number>();
    for (const o of list) for (const c of o.guestCountries ?? []) if (c) origin.set(c, (origin.get(c) ?? 0) + 1);
    return {
      key,
      houses: list.length,
      full: full.length,
      fillRate: list.reduce((n, o) => n + Math.min(1, o.fillRate), 0) / list.length,
      avgPrice: priced.length ? Math.round(priced.reduce((n, o) => n + o.pricePerPerson!, 0) / priced.length) : null,
      volume: Math.round(list.reduce((n, o) => n + (o.pricePerPerson ?? 0) * o.guestIds.length + o.serviceFee, 0)),
      revenue: Math.round(list.reduce((n, o) => n + revenueOf(o), 0)),
      revenuePerFull: full.length ? Math.round(full.reduce((n, o) => n + revenueOf(o), 0) / full.length) : null,
      exploreShare: explored.length && guests ? explored.reduce((n, o) => n + (o.viaExplore ?? 0), 0) / explored.reduce((n, o) => n + o.guestIds.length, 0) : null,
      secondShare: unique.size ? [...unique].filter((g) => (housesPerGuest.get(g) ?? 0) >= 2).length / unique.size : null,
      topics: top(topicCount, 8).map(([topic, houses]) => ({ topic, houses, fill: topicFill.get(topic)! / houses })),
      origins: top(origin, 3).map(([country, n]) => ({ country, guests: n })),
    };
  });
  return labelled(rows, rulesOf(data)).toSorted((a, b) => b.houses - a.houses);
}

/** The average revenue per full House over all places (the "value" bar). */
export function avgRevenuePerFull(rows: readonly Pick<PlaceRow, "revenuePerFull" | "full">[]): number | null {
  const full = rows.reduce((n, r) => n + r.full, 0);
  return full ? rows.reduce((n, r) => n + (r.revenuePerFull ?? 0) * r.full, 0) / full : null;
}

/** Stern: many + fill ≥ target + value · Motor: many + fill ≥ target · Wert: value · Beobachten: the rest. */
function labelled(rows: Omit<PlaceRow, "label">[], rules: PlaceRules): PlaceRow[] {
  const total = rows.reduce((n, r) => n + r.houses, 0);
  const avg = avgRevenuePerFull(rows);
  return rows.map((r) => {
    const many = total > 0 && r.houses / total >= rules.manyShare;
    const filled = r.fillRate >= rules.fillTarget;
    const value = avg !== null && r.revenuePerFull !== null && r.revenuePerFull >= rules.valueFactor * avg;
    const label: PlaceLabel = many && filled && value ? "star" : many && filled ? "motor" : value ? "value" : "watch";
    return { ...r, label };
  });
}

export interface NoResultRow {
  place: string;
  searches: number;
  /** How many chose "Tell me when one opens" */
  notify: number;
  countries: { country: string; searches: number }[];
}

/** "Gesucht, nicht gefunden": searches without a result in the period, by place, most first, with where the searchers come from. */
export function noResultRows(events: readonly GrowthEvent[], range: { from: string; to: string }): NoResultRow[] {
  const by = new Map<string, Map<string, number>>();
  const notify = new Map<string, number>();
  for (const e of events) {
    if (e.name !== "search_no_results" || !e.query) continue;
    const day = e.at.slice(0, 10);
    if (day < range.from || day > range.to) continue;
    const place = normalizePlace(e.query);
    const countries = by.get(place) ?? new Map<string, number>();
    countries.set(e.country ?? "?", (countries.get(e.country ?? "?") ?? 0) + 1);
    by.set(place, countries);
    if (e.way === "notify") notify.set(place, (notify.get(place) ?? 0) + 1);
  }
  return [...by]
    .map(([place, countries]) => ({ place, searches: [...countries.values()].reduce((a, b) => a + b, 0), notify: notify.get(place) ?? 0, countries: top(countries, 3).map(([country, searches]) => ({ country, searches })) }))
    .toSorted((a, b) => b.searches - a.searches);
}

/** One spelling per place: trimmed, single spaces, first letter of each word large. */
export const normalizePlace = (query: string) =>
  query
    .trim()
    .replace(/\s+/g, " ")
    .split(" ")
    .map((w) => (w ? w[0].toLocaleUpperCase() + w.slice(1) : w))
    .join(" ");

/** The hubs Simpulo has (outcomes and the admin's table) – for the Fokus-Hubs list and Marketing's filter. */
export function knownHubs(outcomes: readonly HouseOutcome[]): string[] {
  return [...new Set(outcomes.map((o) => o.hub))].filter((h) => !(AREA_HUB_CITIES as readonly string[]).includes(h)).toSorted();
}
