// The footer system: every route has ONE of three footers – large · slim · none, set only here, in the shared layout's one place
// (layout/FooterByRoute.tsx reads only this; no page styles its own). Layouts in the App Router can't hand a prop up to the shell, so the
// "property" lives here, by route. The room above it: --footer-gap (globals.css), the slim one's size: --footer-slim-h / --footer-slim-pad.
//   large – the header's colour (--footer-surface = --header-surface), brand · Places · Themes · Explore · Host · Simpulo · Help · the legal line: Explore, the start
//           page, place pages (/co-living/…), theme collections (/collections/…), /host, /about, the help center (/help). Phones: the
//           columns as groups that open with a tap, links 44px high.
//   slim  – one line on the page's own surface with a fine line on top (--footer-slim-line): Get help · Impressum · Privacy · Terms · Cookies. The other
//           public pages: the House page (/house/…), Safety, Cancellation, the legal pages, guides …
//   none  – everything that is yours (profile, Your houses, a House's members' area, Messages, Settings, Your people, Saved, /invite),
//           Admin and the flows (Open a House, the welcome step, onboarding, the password page).
import { LAUNCH_HUBS } from "./launch";

export type FooterVariant = "large" | "slim" | "legal" | "none";

/** Flows have no footer: Open a House, the welcome / onboarding step, the password page (/preview, preview gate and demo). Requests and payments are windows
 *  over their page (no page of their own). */
const NONE_EXACT = ["/create", "/welcome", "/preview", "/invite", "/me"];
/** The footer only on public pages (CLAUDE.md "Footer nur auf öffentlichen Seiten"): your own areas have none – the profile (yours and
 *  others'), Your houses, a House's members' area (/h/…), Messages, Settings, Your people, Saved, decisions about you, Open a House. */
const NONE_PREFIXES = ["/messages", "/admin", "/profile", "/u", "/manage", "/h", "/houses", "/settings", "/network", "/people", "/saved", "/notices", "/create", "/welcome", "/checkout", "/owner", "/go", "/waitlist"];

/**
 * The footer of a page (CLAUDE.md "Footer unter Explore + SEO"): the large footer at the end of Explore (signed in too) and of every public
 * page; your own areas and the flows have none. ("legal" and "slim" stay as variants, unused for now.)
 */
export function footerOf(pathname: string, search?: URLSearchParams | null, loggedIn = false): FooterVariant {
  // Visitors only (CLAUDE.md "Besucher-Explore = eingeloggtes Explore"): signed in, no page has a footer.
  if (loggedIn) return "none";
  if (pathname === "/settings/profile" && search?.get("setup") === "1") return "none";
  // /houses is the Houses feed (public); /houses/{id} is a House's members' area (none).
  if (pathname === "/houses") return "large";
  if (NONE_EXACT.includes(pathname) || NONE_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return "none";
  return "large";
}

/**
 * The large footer's columns (layout/Footer.tsx): Brand · Places · Themes · Explore · Host · Simpulo · Help – all headings in one style, no
 * second level inside a column. Places and Themes are computed from the data (lib/footerLinks.ts, FooterDiscover) and end in "All places →" /
 * "All themes →"; the four columns here are fixed. A link: `key` – its words footer.large.links.<key>; `href` – an existing page
 * (scripts/check-test-routes.ts checks every href against src/app on each build and stops it for a missing page – unless the link carries
 * `hidden` with the reason, then it isn't shown and the check lists it); or `action` – "help" / "idea" open their sheets (no pages).
 * Imports only plain config modules – the build check reads it.
 */
export interface FooterLink {
  key: string;
  href?: string;
  action?: "help" | "idea";
  /** Not shown yet – the reason (a page that doesn't exist yet) */
  hidden?: string;
}
export interface FooterColumn {
  id: "explore" | "hosting" | "simpulo" | "legal";
  links: readonly FooterLink[];
}

/** The place pages the footer links (/[place], app/[place]/page.tsx): Explore filtered to the place, "Houses in {place}". `name` finds the
 *  place in the search's places (lib/data/places.ts placeByName). */
export const FOOTER_PLACE_PAGES = [
  { slug: "bali", name: "Bali" },
  { slug: "bangkok", name: "Bangkok" },
  { slug: "lisbon", name: "Lisbon" },
  { slug: "chiang-mai", name: "Chiang Mai" },
  { slug: "canggu", name: "Canggu" },
] as const;

/** The large footer (CLAUDE.md "Footer unter Explore + SEO"): four columns – Explore · Hosting & owners · Simpulo · Legal. */
export const FOOTER_COLUMNS: readonly FooterColumn[] = [
  {
    id: "explore",
    links: [
      ...FOOTER_PLACE_PAGES.map((p) => ({ key: p.slug, href: `/${p.slug}` })),
      { key: "remoteWork", href: "/houses?vibe=remote-work" },
      { key: "surf", href: "/houses?vibe=surf-water" },
      { key: "shortTrips", href: "/houses?len=week" },
    ],
  },
  {
    id: "hosting",
    links: [
      { key: "openHouse", href: "/create" },
      { key: "listPlace", href: "/list-your-place" },
      { key: "owners", href: "/owners" },
      { key: "ownerFaq", href: "/list-your-place#faq" },
    ],
  },
  {
    id: "simpulo",
    links: [
      { key: "howItWorks", href: "/how-it-works" },
      { key: "safety", href: "/safety" },
      { key: "help", href: "/help" },
      { key: "about", href: "/about" },
    ],
  },
  {
    id: "legal",
    links: [
      { key: "impressum", href: "/impressum" },
      { key: "privacy", href: "/privacy" },
      { key: "terms", href: "/terms" },
      { key: "cookies", href: "/cookies" },
    ],
  },
];

/** The overview pages the computed columns end with ("All places →", "All themes →"). */
export const FOOTER_ALL = { places: "/places", themes: "/houses" } as const;

/** The legal line (large: under a thin line, with ©; slim: after "Get help"). */
export const FOOTER_LEGAL: readonly FooterLink[] = [
  { key: "impressum", href: "/impressum" },
  { key: "privacy", href: "/privacy" },
  { key: "terms", href: "/terms" },
  { key: "cookies", href: "/cookies" },
];

/** Every link a footer may show – the fixed ones, the overviews, and the pages the computed columns can point to (the hubs; a theme page
 *  Explore with a theme set) – for the build check. */
export function footerHrefs(): string[] {
  return [
    ...LAUNCH_HUBS.map((p) => `/co-living/${p.slug}`),
    FOOTER_ALL.places,
    FOOTER_ALL.themes,
    ...FOOTER_COLUMNS.flatMap((c) => c.links),
    ...FOOTER_LEGAL,
  ].flatMap((l) => (typeof l === "string" ? [l] : l.href && !l.hidden ? [l.href.split(/[?#]/)[0]] : []));
}

/** Links marked hidden (not shown, with their reason) – the build check lists them. */
export const hiddenFooterLinks = () => [...FOOTER_COLUMNS.flatMap((c) => c.links), ...FOOTER_LEGAL].filter((l) => l.hidden);

/** How many places and themes the computed columns show (lib/footerLinks.ts): at most this many, places at least `minPlaces` (filled with the
 *  hubs when the data has fewer). */
export const FOOTER_LIST = { max: 5, minPlaces: 3 } as const;
