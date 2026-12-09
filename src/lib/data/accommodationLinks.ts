// Unterkunfts-Links (CLAUDE.md "Unterkunfts-Links"): every place link a host brings into a House, stored structured – the ground for later
// evaluations and suggestions to hosts (not built yet). Only the link itself, normalised (no tracking parameters – lib/listings.ts), never
// photos or texts from the other site. A link used again is a new entry with the same `normalizedUrl` (the usage count follows from that).
// Never shown with a person: suggestions later only aggregated ("used by N crews"). Firestore later: accommodationLinks/{id}, written with
// the House (a Function), read only aggregated outside the admin.
import { linkSourceOf, normalizeListing, type LinkSource } from "@/lib/listings";
import type { Stay } from "@/lib/types";

export interface AccommodationLink {
  id: string;
  url: string;
  /** The link without tracking parameters – the same place pasted again has the same one */
  normalizedUrl: string;
  source: LinkSource;
  houseId: string;
  city: string;
  region: string;
  country: string;
  crewSize: number;
  startDate: string;
  endDate: string;
  /** The place's price a month, when the flow gave one (in `currency`) */
  totalPricePerMonth: number | null;
  currency: string;
  createdAt: string;
  outcome: {
    filled: boolean;
    crewCount: number;
    stayCompleted: boolean;
    /** 0–1, later from the after-stay question; null until asked */
    wouldBookAgainShare: number | null;
  };
}

const DAY_MS = 86_400_000;
/** Deterministic 0–1 from an id (mock values). */
const unit = (id: string) => [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 1000, 7) / 1000;

/** The links of the Houses (each House with a place link is one entry). */
export function accommodationLinksOf(stays: readonly Stay[], today: string): AccommodationLink[] {
  return stays.flatMap((s) => {
    const raw = s.listing?.url ?? s.accommodationLink;
    const ref = normalizeListing(raw);
    if (!raw || !ref || s.isExample) return [];
    const nights = Math.max(1, Math.round((Date.parse(s.endDate.slice(0, 10)) - Date.parse(s.startDate.slice(0, 10))) / DAY_MS));
    const completed = s.endDate.slice(0, 10) < today;
    return [
      {
        id: `al-${s.id}`,
        url: raw,
        normalizedUrl: ref.url,
        source: linkSourceOf(ref.domain),
        houseId: s.id,
        city: s.location?.city ?? s.city ?? "",
        region: s.region ?? "",
        country: s.location?.country ?? "",
        crewSize: s.spotsTotal,
        startDate: s.startDate.slice(0, 10),
        endDate: s.endDate.slice(0, 10),
        totalPricePerMonth: s.totalPrice ? Math.round((s.totalPrice / nights) * 30.44) : null,
        currency: s.currency,
        createdAt: s.createdAt ?? s.startDate,
        outcome: {
          filled: s.spotsFilled >= s.spotsTotal,
          crewCount: s.spotsFilled,
          stayCompleted: completed,
          wouldBookAgainShare: completed ? Math.round((0.55 + unit(s.id) * 0.45) * 100) / 100 : null,
        },
      },
    ];
  });
}

/**
 * ⚠ MOCK: about 30 entries from the mock Houses – a few links used again by a later House (the same place pasted again: a new entry, the
 * same normalizedUrl), so the usage count shows.
 */
export function mockAccommodationLinks(stays: readonly Stay[], today: string): AccommodationLink[] {
  const links = accommodationLinksOf(stays, today).slice(0, 30);
  return links.map((l, i) => (i > 0 && i % 6 === 0 ? { ...l, url: links[i - 1].url, normalizedUrl: links[i - 1].normalizedUrl, source: links[i - 1].source } : l));
}

/** How often each place link was used (by normalizedUrl). */
export function usageOf(links: readonly AccommodationLink[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const l of links) counts.set(l.normalizedUrl, (counts.get(l.normalizedUrl) ?? 0) + 1);
  return counts;
}
