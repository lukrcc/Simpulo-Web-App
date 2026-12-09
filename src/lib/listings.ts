// Links to the place, read as data (CLAUDE.md "Unterkunfts-Links auswerten"): every link normalised – domain, the listing's id where the site
// shows one, a clean URL – and per House the place, whether it filled, its fill rate. Nothing of the other site is kept but the link preview
// (title, image URL, domain – Stay.linkPreview). Admin › Analyse › Orte › Unterkünfte reads the records; Open a House shows "Places crews
// loved in {place}" (listings with at least LOVED_MIN_FULL full Houses) where the admin switched it on. Pure.
import type { HouseOutcome } from "@/lib/data";

export interface ListingRef {
  /** The site without "www." – "airbnb.com" */
  domain: string;
  /** The listing's id on that site, where the URL shows one ("40312345", "canggu-house-s1") */
  listingId: string | null;
  /** https, lower-case host, no query, no fragment, no trailing slash */
  url: string;
}

/** A listing becomes "loved" in a place from this many full Houses on. */
export const LOVED_MIN_FULL = 2;

/** The id per site: the path part that names the listing. */
const ID_PATTERNS: readonly [RegExp, RegExp][] = [
  [/(^|\.)airbnb\.[a-z.]+$/, /\/rooms\/(?:plus\/)?(\d+)/],
  [/(^|\.)booking\.com$/, /\/hotel\/[a-z]{2}\/([a-z0-9-]+)(?:\.[a-z-]+)?\.html/],
  [/(^|\.)vrbo\.com$/, /^\/(\d+)(?:ha)?(?:\/|$)/],
  [/(^|\.)agoda\.com$/, /^\/([a-z0-9-]+)\/hotel\//],
  [/(^|\.)flatio\.[a-z.]+$/, /\/rent\/([a-z0-9-]+)/],
  [/(^|\.)hostelworld\.com$/, /\/(?:pwa\/)?hosteldetails\.php\/[^/]+\/[^/]+\/(\d+)/],
];

/** A link, normalised; null when it isn't a web link. */
export function normalizeListing(raw: string | null | undefined): ListingRef | null {
  if (!raw?.trim()) return null;
  let parsed: URL;
  try {
    parsed = new URL(/^https?:\/\//i.test(raw.trim()) ? raw.trim() : `https://${raw.trim()}`);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
  const host = parsed.hostname.toLowerCase();
  if (!host.includes(".")) return null;
  const domain = host.replace(/^(www|m|de|en)\./, "");
  const path = parsed.pathname.replace(/\/+$/, "");
  const pattern = ID_PATTERNS.find(([site]) => site.test(domain));
  const listingId = pattern ? (path.toLowerCase().match(pattern[1])?.[1] ?? null) : null;
  return { domain, listingId, url: `https://${host}${path}` };
}

/** One listing across Houses: the site and id (else the whole URL). */
export const listingKeyOf = (ref: ListingRef) => (ref.listingId ? `${ref.domain}:${ref.listingId}` : ref.url);

export interface ListingRecord extends ListingRef {
  key: string;
  houseId: string;
  place: string;
  full: boolean;
  fillRate: number;
  title?: string;
}

/** The records from the Houses' outcomes (those with a link). */
export function listingRecordsOf(outcomes: readonly HouseOutcome[]): ListingRecord[] {
  return outcomes.flatMap((o) =>
    o.listing ? [{ ...o.listing, key: listingKeyOf(o.listing), houseId: o.id, place: o.hub, full: o.fillRate >= 0.999, fillRate: Math.min(1, o.fillRate), ...(o.listing.title && { title: o.listing.title }) }] : [],
  );
}

export interface DomainRow {
  domain: string;
  houses: number;
  full: number;
}

export function topDomains(records: readonly ListingRecord[]): DomainRow[] {
  const by = new Map<string, DomainRow>();
  for (const r of records) {
    const row = by.get(r.domain) ?? { domain: r.domain, houses: 0, full: 0 };
    row.houses++;
    if (r.full) row.full++;
    by.set(r.domain, row);
  }
  return [...by.values()].toSorted((a, b) => b.houses - a.houses || a.domain.localeCompare(b.domain));
}

export interface ListingRow {
  key: string;
  url: string;
  domain: string;
  title: string | null;
  place: string;
  houses: number;
  full: number;
  fillRate: number;
}

/** The listings, most Houses first, then the better fill rate. */
export function topListings(records: readonly ListingRecord[]): ListingRow[] {
  const by = new Map<string, ListingRecord[]>();
  for (const r of records) by.set(r.key, [...(by.get(r.key) ?? []), r]);
  return [...by.entries()]
    .map(([key, list]) => ({
      key,
      url: list[0].url,
      domain: list[0].domain,
      title: list.find((r) => r.title)?.title ?? null,
      place: list[0].place,
      houses: list.length,
      full: list.filter((r) => r.full).length,
      fillRate: list.reduce((n, r) => n + r.fillRate, 0) / list.length,
    }))
    .toSorted((a, b) => b.houses - a.houses || b.fillRate - a.fillRate);
}

/** "Places crews loved in {place}": listings there with at least LOVED_MIN_FULL full Houses, the most full first. */
export function lovedListings(records: readonly ListingRecord[], place: string): ListingRow[] {
  const here = place.trim().toLowerCase();
  return topListings(records.filter((r) => r.place.toLowerCase() === here))
    .filter((r) => r.full >= LOVED_MIN_FULL)
    .toSorted((a, b) => b.full - a.full || b.fillRate - a.fillRate);
}

/** Where a place's link comes from (CLAUDE.md "Unterkunfts-Links"): the known sites, else "other". */
export const LINK_SOURCES = ["airbnb", "booking", "vrbo", "flatio", "coliving", "facebook", "other"] as const;
export type LinkSource = (typeof LINK_SOURCES)[number];
export function linkSourceOf(domain: string): LinkSource {
  const d = domain.toLowerCase();
  if (d.includes("airbnb")) return "airbnb";
  if (d.includes("booking.com")) return "booking";
  if (d.includes("vrbo") || d.includes("homeaway")) return "vrbo";
  if (d.includes("flatio")) return "flatio";
  if (d.includes("coliving.com")) return "coliving";
  if (d.includes("facebook.com") || d === "fb.com" || d.includes("fb.me")) return "facebook";
  return "other";
}
