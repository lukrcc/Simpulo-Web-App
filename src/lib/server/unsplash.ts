import "server-only";

// Unsplash (CLAUDE.md "Cover-Bilder"): the key only here, from UNSPLASH_ACCESS_KEY – never in the client. A search is kept 6 hours in memory per
// term and page; each picture's download_location is remembered by its id, so /api/covers/track can report a pick.
import type { CoverOption } from "@/lib/data/coverFallbacks";

const API = "https://api.unsplash.com";
const CACHE_MS = 6 * 60 * 60 * 1000;
const PER_PAGE = 8;
const TIMEOUT_MS = 6000;

export const unsplashKey = () => process.env.UNSPLASH_ACCESS_KEY?.trim() || null;

const cache = new Map<string, { at: number; results: CoverOption[]; hasMore: boolean }>();
const downloads = new Map<string, string>();

interface UnsplashPhoto {
  id: string;
  alt_description: string | null;
  urls: { regular: string; small: string };
  user: { name: string; links: { html: string } };
  links: { download_location: string };
}

/** A page of portrait photos for the term – cached; throws on an error or the rate limit (the caller falls back). */
export async function searchUnsplash(term: string, page: number): Promise<{ results: CoverOption[]; hasMore: boolean }> {
  const key = unsplashKey();
  if (!key) throw new Error("no key");
  const cacheKey = `${term.toLowerCase()}|${page}`;
  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit;
  const url = `${API}/search/photos?${new URLSearchParams({ query: term, page: String(page), per_page: String(PER_PAGE), orientation: "portrait" })}`;
  const response = await fetch(url, { headers: { Authorization: `Client-ID ${key}`, "Accept-Version": "v1" }, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) throw new Error(`unsplash ${response.status}`);
  const data = (await response.json()) as { total_pages: number; results: UnsplashPhoto[] };
  const results = data.results.map((p): CoverOption => {
    downloads.set(p.id, p.links.download_location);
    return { id: p.id, url: p.urls.regular, smallUrl: p.urls.small, alt: p.alt_description ?? term, photographerName: p.user.name, photographerUrl: p.user.links.html, downloadLocation: p.links.download_location };
  });
  const entry = { at: Date.now(), results, hasMore: page < data.total_pages };
  cache.set(cacheKey, entry);
  return entry;
}

/** Report a pick to Unsplash (their guidelines): its download_location, called from the server with the key. */
export async function trackUnsplash(id: string): Promise<boolean> {
  const key = unsplashKey();
  const location = downloads.get(id);
  if (!key || !location || !location.startsWith(`${API}/`)) return false;
  try {
    const response = await fetch(location, { headers: { Authorization: `Client-ID ${key}` }, signal: AbortSignal.timeout(TIMEOUT_MS) });
    return response.ok;
  } catch {
    return false;
  }
}
