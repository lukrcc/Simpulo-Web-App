// "Find your own place" (CLAUDE.md "Find your own place"): links to the big sites' searches, prefiltered – a whole place, at least as many
// bedrooms as people, the month – opened in a new tab; nothing is loaded from them. And the crew-ready check of a pasted place.
import { CREW_READY } from "@/config/policies";
import type { FoundPlace } from "@/lib/types";

export type SearchSite = "airbnb" | "booking" | "flatio";
export const SEARCH_SITES: readonly SearchSite[] = ["airbnb", "booking", "flatio"];

export interface FindQuery {
  city: string;
  /** YYYY-MM */
  month: string;
  people: number;
}

/** First and last day of a month (YYYY-MM-DD); no month: none. */
function monthSpan(month: string): { from: string; to: string } | null {
  if (!/^\d{4}-\d{2}$/.test(month)) return null;
  const [y, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from: `${month}-01`, to: `${month}-${String(last).padStart(2, "0")}` };
}

/** The site's own search, prefiltered. Only a link – the person opens it themselves. */
export function searchUrl(site: SearchSite, q: FindQuery): string {
  const span = monthSpan(q.month);
  const people = Math.max(1, q.people);
  const city = q.city.trim();
  const p = new URLSearchParams();
  if (site === "airbnb") {
    if (span) {
      p.set("checkin", span.from);
      p.set("checkout", span.to);
    }
    p.set("adults", String(people));
    p.set("min_bedrooms", String(people));
    p.append("room_types[]", "Entire home/apt");
    return `https://www.airbnb.com/s/${encodeURIComponent(city || "anywhere")}/homes?${p}`;
  }
  if (site === "booking") {
    p.set("ss", city);
    if (span) {
      p.set("checkin", span.from);
      p.set("checkout", span.to);
    }
    p.set("group_adults", String(people));
    p.set("no_rooms", String(people));
    p.set("nflt", `entire_place_bedroom_count=${people}`);
    return `https://www.booking.com/searchresults.html?${p}`;
  }
  if (span) {
    p.set("dateFrom", span.from);
    p.set("dateTo", span.to);
  }
  p.set("bedrooms", String(people));
  return `https://www.flatio.com/s/${encodeURIComponent(city.toLowerCase() || "")}?${p}`;
}

export type CrewCheckKey = "doors" | "bathrooms" | "common" | "wifi";
export const CREW_CHECKS: readonly CrewCheckKey[] = ["doors", "bathrooms", "common", "wifi"];

type CheckInput = Pick<FoundPlace, "bedrooms" | "bathrooms" | "commonArea" | "kitchen" | "wifiMbps" | "people">;

/** Each point of the crew-ready check: rooms with a door ≥ people, ≤ 2 people per bathroom, a common room and a kitchen, Wi-Fi ≥ 50 Mbit. */
export function crewCheck(p: CheckInput): Record<CrewCheckKey, boolean> {
  return {
    doors: p.bedrooms >= p.people,
    bathrooms: p.bathrooms > 0 && p.people / p.bathrooms <= CREW_READY.maxPeoplePerBathroom,
    common: p.commonArea && p.kitchen,
    wifi: (p.wifiMbps ?? 0) >= CREW_READY.minWifiMbps,
  };
}

/** The points still open (empty: crew-ready). */
export function crewMissingOf(p: CheckInput): CrewCheckKey[] {
  const c = crewCheck(p);
  return CREW_CHECKS.filter((k) => !c[k]);
}

export function scoreOf(f: Pick<FoundPlace, "votes">): number {
  return Object.values(f.votes).reduce<number>((s, v) => s + v, 0);
}

/** The shortlist: the chosen place first, then by votes (👍 − 👎), then the newest. */
export function shortlistOf(all: readonly FoundPlace[], stayId: string): FoundPlace[] {
  return all
    .filter((f) => f.stayId === stayId)
    .toSorted((a, b) => Number(Boolean(b.chosen)) - Number(Boolean(a.chosen)) || scoreOf(b) - scoreOf(a) || b.createdAt.localeCompare(a.createdAt));
}

/** Price per person for the whole stay. */
export function perPersonOf(f: Pick<FoundPlace, "priceTotal" | "people">): number {
  return f.people > 0 ? Math.round(f.priceTotal / f.people) : f.priceTotal;
}

/** ⚠ MOCK: Founder House Lisbon (s3, host Tom u3, Lukas u1 in the crew) has a shortlist to vote on. */
export function mockFoundPlaces(): FoundPlace[] {
  const base = { city: "Lisbon", month: "2027-01", people: 4, currency: "EUR", stayId: "s3" } as const;
  return [
    { ...base, id: "fp-1", url: "https://www.airbnb.com/rooms/48213977", title: "Sunny flat in Graça", bedrooms: 4, bathrooms: 2, priceTotal: 3600, commonArea: true, kitchen: true, wifiMbps: 200, addedBy: "u3", createdAt: "2026-10-18T10:00:00Z", votes: { u3: 1, u1: 1 } },
    { ...base, id: "fp-2", url: "https://www.flatio.com/rent/lisbon/apartment-alfama-41022", title: "Alfama house with terrace", bedrooms: 3, bathrooms: 1, priceTotal: 3100, commonArea: true, kitchen: true, wifiMbps: 80, addedBy: "u1", createdAt: "2026-10-19T08:30:00Z", votes: { u1: 1, u3: -1 } },
    { ...base, id: "fp-3", url: "https://www.booking.com/hotel/pt/principe-real-loft.html", title: "Loft near Príncipe Real", bedrooms: 4, bathrooms: 2, priceTotal: 4200, commonArea: false, kitchen: true, wifiMbps: 30, addedBy: "u3", createdAt: "2026-10-20T17:00:00Z", votes: {} },
  ];
}
