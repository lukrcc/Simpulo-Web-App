// "Where to look" (CLAUDE.md "Where to look"): links the team keeps per country and city – platforms, villa sites, coliving, managers,
// communities. The users see the ones for their place, grouped by category, each opening in a new tab; nothing is loaded from those sites.
// A platform link (Airbnb, Booking, Flatio) is the site's own search, prefiltered with the month and the people when known.
import { searchUrl, type SearchSite } from "@/lib/findOwnPlace";
import { placeByName } from "@/lib/data/places";

export const SOURCE_CATEGORIES = ["platform", "villa", "coliving", "manager", "community"] as const;
export type SourceCategory = (typeof SOURCE_CATEGORIES)[number];

export interface PlaceSource {
  id: string;
  country: string;
  /** Empty: the whole country */
  city: string;
  category: SourceCategory;
  name: string;
  /** May point straight at one house */
  url: string;
  /** "Private group – you need to join" */
  note: string;
  active: boolean;
  /** Mock count (later counted on the server) – to find partners */
  clicks: number;
  /** A platform's own search: prefiltered with month and people */
  site?: SearchSite;
  /** WhatsApp only with the group admin's permission */
  waPermission?: boolean;
}

export const isWhatsApp = (url: string) => /(^|\/\/)(chat\.whatsapp\.com|wa\.me|api\.whatsapp\.com)\//i.test(url);
/** A WhatsApp link without the permission can't be saved. */
export const canSaveSource = (s: Pick<PlaceSource, "url" | "name" | "country" | "waPermission">) =>
  s.name.trim() !== "" && s.country.trim() !== "" && /^https?:\/\/\S+\.\S+/i.test(s.url.trim()) && (!isWhatsApp(s.url) || Boolean(s.waPermission));

const norm = (s: string) => s.trim().toLowerCase();

/**
 * The sources for a place: those of its city (or a city whose name it contains), with the country-wide ones; no city match – the whole
 * country. The place's country comes from the search's places (placeByName), or is given.
 */
export function sourcesFor(all: readonly PlaceSource[], place: { city: string; country?: string }): PlaceSource[] {
  const active = all.filter((s) => s.active && canSaveSource(s));
  const q = norm(place.city);
  if (!q && !place.country) return [];
  const country = norm(place.country || placeByName(place.city)?.country || "");
  const byCity = q ? active.filter((s) => s.city && (norm(s.city) === q || q.includes(norm(s.city)) || norm(s.city).includes(q))) : [];
  if (byCity.length > 0) {
    const countries = new Set(byCity.map((s) => norm(s.country)));
    return [...byCity, ...active.filter((s) => !s.city && countries.has(norm(s.country)))];
  }
  return country ? active.filter((s) => norm(s.country) === country) : [];
}

/** The link a row opens: a platform's search prefiltered (city, month, people); everything else as kept. */
export function sourceHref(s: PlaceSource, q: { city: string; month: string; people: number }): string {
  if (!s.site) return s.url;
  return searchUrl(s.site, { city: s.city || q.city, month: q.month, people: q.people || 2 });
}

const S = (id: string, country: string, city: string, category: SourceCategory, name: string, url: string, note: string, clicks: number, extra: Partial<PlaceSource> = {}): PlaceSource => ({ id, country, city, category, name, url, note, active: true, clicks, ...extra });
const fb = (q: string) => `https://www.facebook.com/search/groups/?q=${encodeURIComponent(q)}`;

/** ⚠ MOCK: Bali, Lisbon, Chiang Mai, Bangkok – 6 to 10 sources each, every category. Villa sites and managers are invented (example.org). */
export function mockPlaceSources(): PlaceSource[] {
  return [
    S("ps-b1", "Indonesia", "Bali", "platform", "Airbnb", "https://www.airbnb.com", "Whole villas, filter by bedrooms", 412, { site: "airbnb" }),
    S("ps-b2", "Indonesia", "Bali", "platform", "Booking.com", "https://www.booking.com", "Good for shorter stays", 188, { site: "booking" }),
    S("ps-b3", "Indonesia", "Bali", "platform", "Flatio", "https://www.flatio.com", "Monthly rentals, no deposit", 96, { site: "flatio" }),
    S("ps-b4", "Indonesia", "Bali", "villa", "Canggu Villa Collective", "https://example.org/canggu-villas/5-bedroom-pererenan", "5-bedroom villa with pool – direct", 154),
    S("ps-b5", "Indonesia", "Bali", "villa", "Ubud Jungle Homes", "https://example.org/ubud-jungle-homes", "Quiet houses near the rice fields", 71),
    S("ps-b6", "Indonesia", "Bali", "coliving", "Coliving in Canggu (directory)", "https://example.org/coliving-canggu", "Whole-house buyouts on request", 63),
    S("ps-b7", "Indonesia", "Bali", "manager", "Berawa Property Care", "https://example.org/berawa-property-care", "Long-stay discounts from 1 month", 48),
    S("ps-b8", "Indonesia", "Bali", "community", "Bali long-term rentals", fb("Bali long term rentals"), "Private group – you need to join", 221),
    S("ps-b9", "Indonesia", "Bali", "community", "Canggu housing WhatsApp", "https://chat.whatsapp.com/EXAMPLEcanggu", "Ask before posting", 39, { waPermission: true }),
    S("ps-l1", "Portugal", "Lisbon", "platform", "Airbnb", "https://www.airbnb.com", "Whole homes, monthly discount", 287, { site: "airbnb" }),
    S("ps-l2", "Portugal", "Lisbon", "platform", "Flatio", "https://www.flatio.com", "Strong in Lisbon, no deposit", 140, { site: "flatio" }),
    S("ps-l3", "Portugal", "Lisbon", "villa", "Alfama Townhouses", "https://example.org/alfama-townhouses/4-bed-terrace", "4-bed townhouse with terrace", 58),
    S("ps-l4", "Portugal", "Lisbon", "coliving", "Lisbon coliving list", "https://example.org/lisbon-coliving", "Some rent whole floors", 44),
    S("ps-l5", "Portugal", "Lisbon", "manager", "Graça Stays", "https://example.org/graca-stays", "Agency – ask for 1–3 months", 37),
    S("ps-l6", "Portugal", "Lisbon", "community", "Lisbon housing for expats", fb("Lisbon housing expats"), "Private group – you need to join", 166),
    S("ps-l7", "Portugal", "", "community", "Portugal digital nomads", fb("Portugal digital nomads"), "Country-wide", 52),
    S("ps-c1", "Thailand", "Chiang Mai", "platform", "Airbnb", "https://www.airbnb.com", "Houses in Nimman and the old town", 133, { site: "airbnb" }),
    S("ps-c2", "Thailand", "Chiang Mai", "platform", "Booking.com", "https://www.booking.com", "Serviced apartments", 61, { site: "booking" }),
    S("ps-c3", "Thailand", "Chiang Mai", "villa", "Nimman Houses", "https://example.org/nimman-houses/garden-house", "Garden house, 4 bedrooms", 29),
    S("ps-c4", "Thailand", "Chiang Mai", "coliving", "Chiang Mai coliving guide", "https://example.org/chiang-mai-coliving", "Whole-house deals in low season", 33),
    S("ps-c5", "Thailand", "Chiang Mai", "manager", "Old Town Rentals", "https://example.org/old-town-rentals", "Monthly leases, Thai and English", 21),
    S("ps-c6", "Thailand", "Chiang Mai", "community", "Chiang Mai housing", fb("Chiang Mai housing rentals"), "Private group – you need to join", 94),
    S("ps-k1", "Thailand", "Bangkok", "platform", "Airbnb", "https://www.airbnb.com", "Big condos and townhouses", 176, { site: "airbnb" }),
    S("ps-k2", "Thailand", "Bangkok", "platform", "Booking.com", "https://www.booking.com", "Apartments with weekly rates", 82, { site: "booking" }),
    S("ps-k3", "Thailand", "Bangkok", "villa", "Ari Townhouse Rentals", "https://example.org/ari-townhouses/4-floor", "4-floor townhouse in Ari", 41),
    S("ps-k4", "Thailand", "Bangkok", "coliving", "Bangkok coliving list", "https://example.org/bangkok-coliving", "Some rent the whole house", 26),
    S("ps-k5", "Thailand", "Bangkok", "manager", "Thonglor Living", "https://example.org/thonglor-living", "Agency – long stays", 19),
    S("ps-k6", "Thailand", "Bangkok", "community", "Bangkok condos for rent", fb("Bangkok condos for rent"), "Private group – you need to join", 108),
    S("ps-k7", "Thailand", "", "community", "Thailand nomads", fb("Thailand digital nomads"), "Country-wide", 47),
  ];
}
