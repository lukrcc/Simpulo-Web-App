// Where a host looks for a place (CLAUDE.md "Start a House – Schritt 3 Crew & place"): ONE list of outside booking sites with a search-URL
// template, and per country a sorted pick (global first, then regional – at most 4 buttons). Only links leave Simpulo: nothing of these
// sites is ever loaded or taken (no photos, no texts). Placeholders: {location} {checkin} {checkout} {guests} – a site that can't take one
// simply hasn't got it in its template.
import { placeByName } from "@/lib/data/places";

export interface PlaceSearchSource {
  id: string;
  name: string;
  /** "global", or the countries (English names, as in lib/data/places) it is good for */
  regions: "global" | readonly string[];
  /** The search URL with {location}, {checkin}, {checkout} (YYYY-MM-DD), {guests} */
  urlTemplate: string;
  /** Its small logo, self-hosted under public/brands (no request to the site at runtime); null → a neutral globe */
  logo: string | null;
  /** A link's path that is one place (an Airbnb /rooms/123) – checked locally, nothing of the page is loaded */
  placePattern: RegExp;
  /** A link's path that is a search page (an Airbnb /s/…) – not a place yet */
  searchPattern: RegExp;
}

export const PLACE_SEARCH_SOURCES: readonly PlaceSearchSource[] = [
  { id: "airbnb", logo: "/brands/airbnb.png", placePattern: /^\/rooms\/(plus\/)?\d+/, searchPattern: /^\/s\//, name: "Airbnb", regions: "global", urlTemplate: "https://www.airbnb.com/s/{location}/homes?checkin={checkin}&checkout={checkout}&adults={guests}&room_types%5B%5D=Entire%20home%2Fapt" },
  { id: "booking", logo: "/brands/booking.png", placePattern: /^\/hotel\/[a-z]{2}\/[^/]+\.html/, searchPattern: /^\/searchresults/, name: "Booking.com", regions: "global", urlTemplate: "https://www.booking.com/searchresults.html?ss={location}&checkin={checkin}&checkout={checkout}&group_adults={guests}&no_rooms=1" },
  { id: "vrbo", logo: "/brands/vrbo.png", placePattern: /^\/(\d+(ha)?|vacation-rental\/.+)\/?$/, searchPattern: /^\/search/, name: "Vrbo", regions: ["United States", "Mexico", "Costa Rica", "Portugal", "Spain", "France", "Italy", "Greece"], urlTemplate: "https://www.vrbo.com/search?destination={location}&startDate={checkin}&endDate={checkout}&adults={guests}" },
  { id: "agoda", logo: "/brands/agoda.png", placePattern: /\/hotel\/[^/]+\.html/, searchPattern: /^\/search/, name: "Agoda", regions: ["Indonesia", "Thailand", "Vietnam", "Malaysia", "Philippines", "Japan", "Sri Lanka", "Cambodia"], urlTemplate: "https://www.agoda.com/search?textToSearch={location}&checkIn={checkin}&checkOut={checkout}&adults={guests}&rooms=1" },
  { id: "flatio", logo: "/brands/flatio.png", placePattern: /^\/(rent|apartment|apartments)\/.+/, searchPattern: /^\/search/, name: "Flatio", regions: ["Portugal", "Spain", "Czechia", "Germany", "Italy", "France", "Austria", "Poland", "Croatia"], urlTemplate: "https://www.flatio.com/search?location={location}&dateFrom={checkin}&dateTo={checkout}" },
  { id: "housinganywhere", logo: "/brands/housinganywhere.png", placePattern: /^\/(room|apartment|studio)\/.+/, searchPattern: /^\/s\//, name: "HousingAnywhere", regions: ["Netherlands", "Germany", "Spain", "Portugal", "Italy", "Belgium", "France"], urlTemplate: "https://housinganywhere.com/s/{location}" },
];

/** The order per country (ids, the first fitting four are shown); any other country: the global ones. */
const BY_COUNTRY: Record<string, readonly string[]> = {
  Indonesia: ["airbnb", "booking", "agoda"],
  Thailand: ["airbnb", "agoda", "booking"],
  Vietnam: ["airbnb", "agoda", "booking"],
  Portugal: ["airbnb", "flatio", "booking", "vrbo"],
  Spain: ["airbnb", "booking", "flatio", "vrbo"],
  Mexico: ["airbnb", "vrbo", "booking"],
  Colombia: ["airbnb", "booking"],
  Germany: ["airbnb", "housinganywhere", "flatio", "booking"],
};

export const MAX_PLACE_SOURCES = 4;

/** The country of a place as the form has it ("Canggu" + "Bali, Indonesia" → "Indonesia"); "" unknown. */
export function countryOfPlace(city: string, region: string): string {
  for (const text of [city, region, region.split(",").pop() ?? ""]) {
    const place = placeByName(text.split(",")[0]);
    if (place?.country) return place.country;
  }
  return "";
}

/** The buttons for a country: its sorted pick, else the global sites – only sites made for it, at most 4. */
export function sourcesForCountry(country: string): PlaceSearchSource[] {
  const fits = (s: PlaceSearchSource) => s.regions === "global" || s.regions.includes(country);
  const ids = BY_COUNTRY[country] ?? PLACE_SEARCH_SOURCES.filter((s) => s.regions === "global").map((s) => s.id);
  return ids.flatMap((id) => PLACE_SEARCH_SOURCES.filter((s) => s.id === id && fits(s))).slice(0, MAX_PLACE_SOURCES);
}

export interface PlaceSearchQuery {
  location: string;
  checkin: string;
  checkout: string;
  guests: number;
}

/** A site's prefiltered search link (what it doesn't support it never gets). */
export function sourceHref(source: PlaceSearchSource, q: PlaceSearchQuery): string {
  const values: Record<string, string> = { location: q.location, checkin: q.checkin, checkout: q.checkout, guests: String(q.guests) };
  return source.urlTemplate.replace(/\{(\w+)\}/g, (_, key: string) => encodeURIComponent(values[key] ?? ""));
}

/** The place of a House, one shape for a Simpulo Place and an outside link – only the type differs. */
export interface PlaceChoice {
  type: "simpulo" | "external" | "none";
  placeId?: string;
  /** The link to the place – only for the host and the crew (placeChoiceFor) */
  url?: string;
  sourceId?: string;
  /** Public: how many bedrooms and bathrooms (as the host typed them, or the Simpulo Place's) */
  bedrooms?: number;
  bathrooms?: number;
}

/**
 * The place as someone may see it (CLAUDE.md "Start a House – Find a place" › Sichtbarkeit): the link only for the host and the crew (in the
 * House or accepted); everyone else sees the site, the rooms and the price per person – never the URL.
 */
export function placeChoiceFor(choice: PlaceChoice | undefined, canSeeUrl: boolean): PlaceChoice | undefined {
  if (!choice || canSeeUrl) return choice;
  const { url: _url, ...open } = choice; // eslint-disable-line @typescript-eslint/no-unused-vars
  return open;
}

/** What a pasted link is, judged from its address alone: one place on a known site, a search page, a site we don't know, or no link. */
export type PlaceLinkCheck = { kind: "place" | "search"; source: PlaceSearchSource } | { kind: "unknown"; host: string } | { kind: "invalid" };

export function checkPlaceLink(text: string): PlaceLinkCheck {
  let url: URL;
  try {
    url = new URL(text.trim());
  } catch {
    return { kind: "invalid" };
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return { kind: "invalid" };
  const id = sourceIdOfUrl(url.href);
  const source = PLACE_SEARCH_SOURCES.find((s) => s.id === id);
  if (!source) return { kind: "unknown", host: url.hostname.replace(/^www\./, "") };
  if (source.searchPattern.test(url.pathname)) return { kind: "search", source };
  return source.placePattern.test(url.pathname) ? { kind: "place", source } : { kind: "unknown", host: url.hostname.replace(/^www\./, "") };
}

/** The source an outside URL comes from (its id when it's one of the list's sites) – any country domain (airbnb.de, airbnb.co.uk). */
export function sourceIdOfUrl(url: string): string | undefined {
  let labels: string[];
  try {
    labels = new URL(url).hostname.toLowerCase().split(".");
  } catch {
    return undefined;
  }
  return PLACE_SEARCH_SOURCES.find((s) => {
    const brand = new URL(s.urlTemplate.replace(/\{\w+\}/g, "x")).hostname.replace(/^www\./, "").split(".")[0];
    return labels.includes(brand);
  })?.id;
}
