// Prefiltered searches on outside booking sites (CLAUDE.md "Start a House – vorgefilterte Unterkunfts-Links"): ONE list of platforms, each
// building its own search URL from the House's place, dates, people and bedrooms. Only links leave Simpulo – nothing of these sites is loaded.
// A parameter a platform doesn't take is simply left out. New platforms (local villa sites) are one more entry in PLACE_LINK_PLATFORMS.
//
// The URL parameters are NOT official – they are what the sites' own search pages put into the address bar and may change any time.
// Researched 18 Dec 2026 (address bars and scraper docs; no platform documents them):
//   Airbnb   https://www.airbnb.com/s/{place}/homes  checkin, checkout (YYYY-MM-DD) · adults · min_bedrooms · room_types[]=Entire home/apt
//   Booking  https://www.booking.com/searchresults.html  ss (place) · checkin, checkout (YYYY-MM-DD) · group_adults · group_children=0 ·
//            no_rooms=1 · nflt (filters, ";"-separated): privacy_type=3 (entire homes & apartments), entire_place_bedroom_count={n}
//            – nflt filter names unverified; a filter Booking doesn't know is ignored by the site
//   Agoda    https://www.agoda.com/search  textToSearch (place) · checkIn (YYYY-MM-DD) · los (nights) · checkOut · adults · rooms=1
//            – no bedroom or "entire home" filter in the URL
const nightsBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

export interface PlaceLinkQuery {
  /** The city or region as typed ("Canggu") */
  location: string;
  /** YYYY-MM-DD; flexible dates: the month's first and last day */
  checkin: string;
  checkout: string;
  /** People, including the host */
  guests: number;
  /** Bedrooms needed (fewer than people when some share) */
  bedrooms: number;
}

export interface PlaceLinkPlatform {
  id: string;
  name: string;
  /** Self-hosted under public/brands (no request to the site at runtime); null → a neutral globe */
  logo: string | null;
  /** Whether its search can ask for a bedroom count (the card says "≥ n bedrooms" only then) */
  bedroomFilter: boolean;
  /** The prefiltered search URL – leaves out what it can't take */
  build: (q: PlaceLinkQuery) => string;
}

/** Only the given values, encoded – an empty one is left out. */
function withParams(base: string, params: readonly (readonly [string, string | number | undefined | null | false])[]): string {
  const qs = params
    .filter(([, v]) => v !== undefined && v !== null && v !== false && v !== "" && v !== 0)
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join("&");
  return qs ? `${base}?${qs}` : base;
}

export const PLACE_LINK_PLATFORMS: readonly PlaceLinkPlatform[] = [
  {
    id: "airbnb",
    name: "Airbnb",
    logo: "/brands/airbnb.png",
    bedroomFilter: true,
    build: (q) =>
      withParams(`https://www.airbnb.com/s/${encodeURIComponent(q.location)}/homes`, [
        ["checkin", q.checkin],
        ["checkout", q.checkout],
        ["adults", q.guests],
        ["min_bedrooms", q.bedrooms],
        ["room_types[]", "Entire home/apt"],
      ]),
  },
  {
    id: "booking",
    name: "Booking.com",
    logo: "/brands/booking.png",
    bedroomFilter: true,
    build: (q) =>
      withParams("https://www.booking.com/searchresults.html", [
        ["ss", q.location],
        ["checkin", q.checkin],
        ["checkout", q.checkout],
        ["group_adults", q.guests],
        ["group_children", "0"],
        ["no_rooms", "1"],
        ["nflt", ["privacy_type=3", q.bedrooms > 0 ? `entire_place_bedroom_count=${q.bedrooms}` : ""].filter(Boolean).join(";")],
      ]),
  },
  {
    id: "agoda",
    name: "Agoda",
    logo: "/brands/agoda.png",
    bedroomFilter: false,
    build: (q) =>
      withParams("https://www.agoda.com/search", [
        ["textToSearch", q.location],
        ["checkIn", q.checkin],
        ["los", q.checkin && q.checkout ? Math.max(1, nightsBetween(q.checkin, q.checkout)) : null],
        ["checkOut", q.checkout],
        ["adults", q.guests],
        ["rooms", "1"],
      ]),
  },
];

/** Every platform's link for a query (what's missing – no dates yet – is simply not in the URL). */
export function placeLinksFor(q: PlaceLinkQuery): { platform: PlaceLinkPlatform; href: string }[] {
  return PLACE_LINK_PLATFORMS.map((platform) => ({ platform, href: platform.build(q) }));
}
