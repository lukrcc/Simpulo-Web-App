// Mock (dev, demo): links to the place for the House page's "The place" (CLAUDE.md "Öffentliche House-Seite im Karten-Stil") – realistic URLs
// from Airbnb, Booking.com, Vrbo, Agoda, Flatio (monthly rents) and a private villa site, about 30 % of all Houses without one (with those that had a link already) (the area
// photo then). Fixed per House id, so server and browser agree. In dev the preview of each is read for real (/api/link-preview).
import { normalizeListing } from "./listings";
import { getPlatform } from "./platforms";
import type { Stay } from "./mock";

const hash = (s: string) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
const slug = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

const SOURCES: ReadonlyArray<(s: Stay, n: number) => { url: string; title?: string }> = [
  (_s, n) => ({ url: `https://www.airbnb.com/rooms/${(n % 900_000_000) + 40_000_000}` }),
  (s) => ({ url: `https://www.booking.com/hotel/${countryCode(s)}/${slug(s.city || s.region)}-house-${s.id}.html` }),
  (_s, n) => ({ url: `https://www.vrbo.com/${(n % 9_000_000) + 1_000_000}` }),
  (s, n) => ({ url: `https://www.agoda.com/${slug(s.city || s.region)}-villa-${n % 1000}/hotel/${slug(s.city || s.region)}.html` }),
  (s, n) => ({ url: `https://www.flatio.com/rent/flat-${slug(s.city || s.region)}-${n % 100_000}`, title: undefined }),
  (s) => ({ url: `https://villa-${slug(s.city || s.region)}.com/`, title: `Villa ${s.city || s.region}` }),
];

function countryCode(s: Stay): string {
  const country = (s.region.split(",").at(-1) ?? "").trim().toLowerCase();
  return ({ indonesia: "id", thailand: "th", portugal: "pt", spain: "es", mexico: "mx", germany: "de", italy: "it", greece: "gr", colombia: "co", georgia: "ge", morocco: "ma", "south africa": "za" } as Record<string, string>)[country] ?? "xx";
}

/** A House with its link to the place – unless it already has one, or it's one of the ~30 % without. */
export function withMockListing(stay: Stay): Stay {
  // Every link is kept normalised too (CLAUDE.md "Unterkunfts-Links auswerten").
  const withRef = (s: Stay): Stay => {
    const ref = normalizeListing(s.listing?.url ?? s.accommodationLink);
    return ref ? { ...s, listingRef: ref } : s;
  };
  const n = hash(stay.id);
  const own = stay.listing?.url ?? stay.accommodationLink;
  // Real platform domains (CLAUDE.md "House-Seite: linksbündig, Fakten-Panel, Extras"): a link on an invented domain moves to a known
  // platform, so the page shows its coloured icon – about one in six keeps its own site ("Own site").
  if (own && getPlatform(own)?.id === null && n % 6 !== 5) {
    const next = SOURCES[n % (SOURCES.length - 1)](stay, n).url;
    return withRef({ ...stay, ...(stay.listing ? { listing: { ...stay.listing, url: next } } : {}), ...(stay.accommodationLink ? { accommodationLink: next } : {}) });
  }
  if (stay.listing || stay.accommodationLink) return withRef(stay);
  if (n % 100 < 47) return stay;
  return withRef({ ...stay, listing: SOURCES[n % SOURCES.length](stay, n) });
}
