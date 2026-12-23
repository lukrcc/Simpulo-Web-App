// The platform of a place's link (CLAUDE.md "Plattform-Icon auf der House-Seite"): ONE lookup by the link's domain. Known platforms have a
// local icon in /public/platforms (unchanged files, 16–64px); any other domain gets its favicon from Google's favicon service – loaded
// through next/image, so the server fetches it, never the viewer's browser (remotePatterns in next.config). Only the domain is read.

import { linkDomain } from "./links";

export type PlatformInfo = {
  /** a known platform's id, null for any other site */
  id: PlatformId | null;
  /** "Airbnb", "Booking.com" – for another site its domain */
  name: string;
  /** a local file or the favicon service */
  icon: string;
  domain: string;
};

export type PlatformId = "airbnb" | "booking" | "vrbo" | "agoda" | "hostelworld" | "spotahome" | "flatio";

/** Known platforms: a domain match (any country domain, any subdomain) → the name and the local icon. */
const KNOWN: { id: PlatformId; name: string; match: RegExp }[] = [
  { id: "airbnb", name: "Airbnb", match: /(^|\.)airbnb\./ },
  { id: "booking", name: "Booking.com", match: /(^|\.)booking\.com$/ },
  { id: "vrbo", name: "Vrbo", match: /(^|\.)(vrbo|homeaway)\./ },
  { id: "agoda", name: "Agoda", match: /(^|\.)agoda\./ },
  { id: "hostelworld", name: "Hostelworld", match: /(^|\.)hostelworld\./ },
  { id: "spotahome", name: "Spotahome", match: /(^|\.)spotahome\./ },
  { id: "flatio", name: "Flatio", match: /(^|\.)flatio\./ },
];

/** The favicon service for an unknown domain (32px). */
export function faviconServiceUrl(domain: string): string {
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=32`;
}

/** The platform of a link; null for no or a broken link. */
export function getPlatform(url: string | null | undefined): PlatformInfo | null {
  if (!url) return null;
  let domain: string;
  try {
    domain = new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return null;
  }
  if (!domain) return null;
  const known = KNOWN.find((k) => k.match.test(domain));
  if (known) return { id: known.id, name: known.name, icon: `/platforms/${known.id}.png`, domain };
  return { id: null, name: domain, icon: faviconServiceUrl(domain), domain };
}

// The accommodation tile's older lookup (name + brand colour for its fallback surface) – kept as it was.

export interface Platform {
  name: string;
  /** Brand colour, the fallback surface */
  color: string;
}

const PLATFORMS: { match: RegExp; platform: Platform }[] = [
  { match: /(^|\.)airbnb\./, platform: { name: "Airbnb", color: "#FF385C" } },
  { match: /(^|\.)booking\.com$/, platform: { name: "Booking.com", color: "#003580" } },
  { match: /(^|\.)vrbo\.com$/, platform: { name: "Vrbo", color: "#245ABC" } },
  { match: /(^|\.)hostelworld\.com$/, platform: { name: "Hostelworld", color: "#F25822" } },
  { match: /(^|\.)agoda\.com$/, platform: { name: "Agoda", color: "#5542F6" } },
];

export function platformOf(url: string): Platform {
  const domain = linkDomain(url);
  return PLATFORMS.find((p) => p.match.test(domain))?.platform ?? { name: domain, color: "#221E1B" };
}
