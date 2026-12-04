// Public profile links: what a host can link to, how a link is stored and the URL built from it. Hosts type a handle
// (a pasted profile URL works too – it's cut down to the handle); a website is a full URL and must be a valid one.
import type { SocialLink, SocialPlatform } from "./types";

/** The platforms, in the order the "add a link" choice lists them. */
export const SOCIAL_PLATFORMS: readonly SocialPlatform[] = ["instagram", "tiktok", "youtube", "twitch", "kick", "x", "linkedin", "website", "threads", "github", "behance", "dribbble", "vimeo", "substack", "soundcloud", "spotify", "polarsteps", "strava"];

/** "+ Add social" in groups (CLAUDE.md "Social-Links mit Original-Logos"); "website" is the custom link. */
export const SOCIAL_GROUPS: readonly { key: "social" | "work" | "creative" | "travel" | "other"; platforms: readonly SocialPlatform[] }[] = [
  { key: "social", platforms: ["instagram", "tiktok", "youtube", "x", "threads"] },
  { key: "work", platforms: ["linkedin", "github"] },
  { key: "creative", platforms: ["behance", "dribbble", "vimeo", "substack", "soundcloud", "spotify"] },
  { key: "travel", platforms: ["polarsteps", "strava"] },
  { key: "other", platforms: ["website"] },
];

/** At most this many links per profile. */
export const MAX_SOCIAL_LINKS = 4;

/** Profile URL per platform, built from the bare handle. */
const PROFILE_URL: Record<Exclude<SocialPlatform, "website">, (handle: string) => string> = {
  instagram: (h) => `https://instagram.com/${h}`,
  tiktok: (h) => `https://www.tiktok.com/@${h}`,
  youtube: (h) => `https://www.youtube.com/@${h}`,
  twitch: (h) => `https://www.twitch.tv/${h}`,
  kick: (h) => `https://kick.com/${h}`,
  x: (h) => `https://x.com/${h}`,
  linkedin: (h) => `https://www.linkedin.com/in/${h}`,
  threads: (h) => `https://www.threads.net/@${h}`,
  github: (h) => `https://github.com/${h}`,
  behance: (h) => `https://www.behance.net/${h}`,
  dribbble: (h) => `https://dribbble.com/${h}`,
  vimeo: (h) => `https://vimeo.com/${h}`,
  substack: (h) => `https://substack.com/@${h}`,
  soundcloud: (h) => `https://soundcloud.com/${h}`,
  spotify: (h) => `https://open.spotify.com/user/${h}`,
  polarsteps: (h) => `https://www.polarsteps.com/${h}`,
  strava: (h) => `https://www.strava.com/athletes/${h}`,
};

/** Shown in front of the handle field ("instagram.com/") – the URL the handle completes. */
export const HANDLE_PREFIX: Record<Exclude<SocialPlatform, "website">, string> = {
  instagram: "instagram.com/",
  tiktok: "tiktok.com/@",
  youtube: "youtube.com/@",
  twitch: "twitch.tv/",
  kick: "kick.com/",
  x: "x.com/",
  linkedin: "linkedin.com/in/",
  threads: "threads.net/@",
  github: "github.com/",
  behance: "behance.net/",
  dribbble: "dribbble.com/",
  vimeo: "vimeo.com/",
  substack: "substack.com/@",
  soundcloud: "soundcloud.com/",
  spotify: "open.spotify.com/user/",
  polarsteps: "polarsteps.com/",
  strava: "strava.com/athletes/",
};

/** A pasted profile URL → its handle. */
const URL_HANDLE: Record<Exclude<SocialPlatform, "website">, RegExp> = {
  instagram: /^(?:https?:\/\/)?(?:www\.)?instagram\.com\/@?([^/?#]+)/i,
  tiktok: /^(?:https?:\/\/)?(?:www\.)?tiktok\.com\/@?([^/?#]+)/i,
  youtube: /^(?:https?:\/\/)?(?:www\.|m\.)?youtube\.com\/@?([^/?#]+)/i,
  twitch: /^(?:https?:\/\/)?(?:www\.)?twitch\.tv\/([^/?#]+)/i,
  kick: /^(?:https?:\/\/)?(?:www\.)?kick\.com\/([^/?#]+)/i,
  x: /^(?:https?:\/\/)?(?:www\.)?(?:x|twitter)\.com\/@?([^/?#]+)/i,
  linkedin: /^(?:https?:\/\/)?(?:[a-z]{2,3}\.)?linkedin\.com\/in\/([^/?#]+)/i,
  threads: /^(?:https?:\/\/)?(?:www\.)?threads\.(?:net|com)\/@?([^/?#]+)/i,
  github: /^(?:https?:\/\/)?(?:www\.)?github\.com\/([^/?#]+)/i,
  behance: /^(?:https?:\/\/)?(?:www\.)?behance\.net\/([^/?#]+)/i,
  dribbble: /^(?:https?:\/\/)?(?:www\.)?dribbble\.com\/([^/?#]+)/i,
  vimeo: /^(?:https?:\/\/)?(?:www\.)?vimeo\.com\/([^/?#]+)/i,
  substack: /^(?:https?:\/\/)?(?:([^./]+)\.substack\.com|(?:www\.)?substack\.com\/@?([^/?#]+))/i,
  soundcloud: /^(?:https?:\/\/)?(?:www\.)?soundcloud\.com\/([^/?#]+)/i,
  spotify: /^(?:https?:\/\/)?open\.spotify\.com\/(?:user|artist)\/([^/?#]+)/i,
  polarsteps: /^(?:https?:\/\/)?(?:www\.)?polarsteps\.com\/([^/?#]+)/i,
  strava: /^(?:https?:\/\/)?(?:www\.)?strava\.com\/athletes\/([^/?#]+)/i,
};

/** The link's URL – what profiles open in a new tab. */
export function socialUrl(link: SocialLink): string {
  return link.platform === "website" ? link.value : PROFILE_URL[link.platform](link.value);
}

/** How a link reads: "@mara.goes", a website by its domain. */
export function socialHandle(link: SocialLink): string {
  if (link.platform === "website") return link.value.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");
  // LinkedIn has no @ handles: the profile's name as it stands in its URL.
  if (link.platform === "linkedin") return link.value.replace(/^@/, "");
  return `@${link.value.replace(/^@/, "")}`;
}

/**
 * What's stored for a typed value: the bare handle (no "@", no URL around it), or – for a website – the URL with
 * https:// added when it was left out. "" when nothing usable was typed.
 */
export function normalizeSocialValue(platform: SocialPlatform, raw: string): string {
  const value = raw.trim();
  if (!value) return "";
  if (platform === "website") return /^https?:\/\//i.test(value) ? value : `https://${value}`;
  const match = URL_HANDLE[platform].exec(value);
  return (match ? (match[1] ?? match[2] ?? value) : value).replace(/^@/, "").replace(/\/+$/, "");
}

/** A website link must be a real http(s) URL with a domain (a dot in the host name). */
export function isValidWebsite(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (parsed.protocol === "https:" || parsed.protocol === "http:") && /\.[a-z]{2,}$/i.test(parsed.hostname);
  } catch {
    return false;
  }
}

/** A handle: letters, digits, dot, underscore, hyphen – what the platforms allow (roughly). */
export function isValidHandle(handle: string): boolean {
  return /^[a-z0-9._-]{1,40}$/i.test(handle);
}

/**
 * A pasted link or "@handle" → the platform and the stored value (CLAUDE.md "Add-social-Panel kompakt"): a known domain gives its platform
 * and the handle from the path; any other domain is a custom link (website); a bare handle takes `fallback` (the logo picked). null: nothing
 * usable yet.
 */
export function detectSocial(raw: string, fallback: SocialPlatform | null): SocialLink | null {
  const value = raw.trim();
  if (!value) return null;
  for (const platform of Object.keys(URL_HANDLE) as Exclude<SocialPlatform, "website">[]) {
    const match = URL_HANDLE[platform].exec(value);
    if (match) {
      const handle = (match[1] ?? match[2] ?? "").replace(/^@/, "").replace(/\/+$/, "");
      return handle && isValidHandle(handle) ? { platform, value: handle } : null;
    }
  }
  // A known platform's domain without a handle yet (the prefix a logo put in the field): not a custom link – nothing yet.
  const host = value.replace(/^https?:\/\//i, "").replace(/^www\./i, "").split(/[/?#]/)[0].toLowerCase();
  if (Object.values(HANDLE_PREFIX).some((prefix) => prefix.split("/")[0].replace(/^www\./, "") === host)) return null;
  // A domain we don't know: a custom link.
  if (/^(https?:\/\/)?[^\s/@]+\.[a-z]{2,}(\/\S*)?$/i.test(value)) {
    const url = normalizeSocialValue("website", value);
    return isValidWebsite(url) ? { platform: "website", value: url } : null;
  }
  // A bare handle: the platform whose logo was picked.
  if (fallback && fallback !== "website") {
    const handle = value.replace(/^@/, "");
    return isValidHandle(handle) ? { platform: fallback, value: handle } : null;
  }
  return null;
}

/**
 * The platform a link really is (CLAUDE.md "Profil – Social-Links auf der Foto-Karte"): a "website" whose URL is a known profile (instagram.com,
 * tiktok.com, …) counts as that platform – for its mark; anything else stays a website (the globe).
 */
export function platformOfLink(link: SocialLink): SocialPlatform {
  if (link.platform !== "website") return link.platform;
  for (const [platform, pattern] of Object.entries(URL_HANDLE) as Array<[Exclude<SocialPlatform, "website">, RegExp]>) if (pattern.test(link.value)) return platform;
  return "website";
}
