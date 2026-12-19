// The one place that picks a House's title picture (CLAUDE.md "Karten: ein großes Foto", "Titelbilder aus kuratierten Themen-Pools"). Houses
// and ideas keep their data; only the cover comes from here – later a curated library replaces the API pools behind these same functions.
// Order:
// The social rule (CLAUDE.md "Explore-Karten = soziales Titelbild"): a card shows people doing something together – the social candidates
// (lib/data/socialCovers.ts) come before the theme pools, and in a tropical place no snow, winter or ski picture is ever used.
//  ⓪ the House's stored cover (`coverImage`: picture + photographer/source, set from the image API – ideas, mock Houses, Start a House)
//  ① a real photo of the place – the host's own upload, or (later, behind PLACE_PHOTOS_AS_COVER) the photos of its Simpulo Place
//  ② the pool of the House's first / strongest interest
//  ③ the pool of its main category
//  ④ the "together" pool
// The pick is deterministic from the House id (same on server and browser). A listing link's preview image is NEVER a public cover.
// CLAUDE.md "Start a House – eigenes Cover statt Stock": no stock or API pick for hosts any more – a House's cover is its own photo, then the
// idea's picture (stored as `coverImage`); the pools below only fill in for mock data (USES_MOCK_DATA), never in production.
// Within a row (Explore, Start a House) the caller walks `coverChoicesOf` so no picture shows twice.
import candidatesJson from "@/lib/data/coverCandidates.json";
import { COVER_POOLS, INTEREST_POOL, SOURCE_NAME, type CoverCandidate, type CoverPoolId } from "@/lib/data/coverPools";
import { interestsOf, taxonomyOf, type PeopleKey } from "@/lib/data/taxonomy";
import { climateOf, fitsClimate, type ClimateRegion } from "@/lib/data/regions";
import { SOCIAL_CANDIDATES, type SocialCandidate } from "@/lib/data/socialCovers";
import type { Stay } from "@/lib/mock";
import { USES_MOCK_DATA } from "@/lib/appMode";

const CANDIDATES = candidatesJson as CoverCandidate[];

/** The photo pools (CLAUDE.md "Karten: ein großes Foto"): on – every card shows one photo. With false getHouseCover / coverChoicesOf return
 *  only a stored cover and Admin › System › Bilder is hidden. */
export const COVER_PHOTO_POOLS = USES_MOCK_DATA;

/** ① for a Simpulo Place's own photos – prepared, off until the places have real photos. */
export const PLACE_PHOTOS_AS_COVER = false;

/** A curated decision (Admin › System › Bilder): approved / rejected in a pool, and a focal point (percent). */
export interface CoverDecision {
  /** Per pool: true approved, false rejected (unset: the mock default `preApproved`) */
  pools?: Partial<Record<CoverPoolId, boolean>>;
  focal?: { x: number; y: number };
}
export type CoverReview = Record<string, CoverDecision>;

// The admin's decisions. The first render (server, hydration) always uses the defaults; CoverReviewBridge sets these after the mount.
let review: CoverReview = {};
let cache = new Map<CoverPoolId, CoverCandidate[]>();
export function setCoverReview(next: CoverReview | undefined) {
  review = next ?? {};
  cache = new Map();
}

export function isApproved(c: CoverCandidate, pool: CoverPoolId, r: CoverReview = review): boolean {
  const own = r[c.id]?.pools?.[pool];
  return own ?? c.preApproved.includes(pool);
}

/** All candidates of a pool (for the admin). */
export const candidatesOf = (pool: CoverPoolId): CoverCandidate[] => CANDIDATES.filter((c) => c.pools.includes(pool));

/** The approved pictures that form a pool. */
export function poolPictures(pool: CoverPoolId): CoverCandidate[] {
  const hit = cache.get(pool);
  if (hit) return hit;
  const list = candidatesOf(pool).filter((c) => isApproved(c, pool));
  cache.set(pool, list);
  return list;
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

type CoverStay = Pick<Stay, "id" | "photos" | "photoInfo" | "cover" | "people" | "activities" | "into" | "interests" | "vibe" | "moreVibes" | "simpuloPlaceId"> & Partial<Pick<Stay, "coverImage" | "location" | "city">>;

/** ② – ④: the pools this House draws from, strongest first. */
export function poolsOf(stay: CoverStay): CoverPoolId[] {
  const out: CoverPoolId[] = [];
  const add = (p: CoverPoolId | undefined) => p && !out.includes(p) && out.push(p);
  const tax = taxonomyOf(stay);
  for (const i of [...(stay.into ?? []), ...interestsOf((stay.interests ?? []) as string[])]) add(INTEREST_POOL[i]);
  for (const a of tax.activities) add(INTEREST_POOL[a]);
  for (const p of tax.people) add(p === "open" ? undefined : (p as CoverPoolId));
  add("together");
  return out.filter((p) => poolPictures(p).length > 0);
}

/** ①: the host's own uploaded picture (never a listing preview, never a mock theme photo). */
function ownPhoto(stay: CoverStay): string | null {
  if (stay.cover?.source === "upload") return stay.cover.url;
  const first = stay.photos?.[0];
  if (first && stay.photoInfo?.[first]?.source === "own" && stay.photoInfo[first].uploadedBy) return first;
  return null;
}

export interface HouseCover {
  src: string;
  /** "own" – a real photo of the place; "social" – a group picture (lib/data/socialCovers.ts); otherwise the pool it came from */
  pool: CoverPoolId | "own" | "social";
  candidate: CoverCandidate | null;
  focal?: { x: number; y: number };
}

const toCover = (c: CoverCandidate, pool: CoverPoolId): HouseCover => ({ src: c.url, pool, candidate: c, focal: review[c.id]?.focal });

/** Every picture the House may use, its own pick first – a row takes the first one not yet shown. */
export function coverChoicesOf(stay: CoverStay): HouseCover[] {
  const own = ownPhoto(stay);
  if (own) return [{ src: own, pool: "own", candidate: null }];
  const out: HouseCover[] = [];
  const seen = new Set<string>();
  // ⓪ the stored cover first; a row may still step on to the pools when it already shows this one.
  if (stay.coverImage?.src) {
    out.push({ src: stay.coverImage.src, pool: "own", candidate: null, focal: stay.coverImage.focal });
    seen.add(stay.coverImage.src);
  }
  if (!COVER_PHOTO_POOLS) return out;
  const h = hash(stay.id);
  const climate = climateOf(stay as Parameters<typeof climateOf>[0]);
  // ②③ the social pictures: the House's category first, then "open" (Anyone – friends together).
  for (const s of socialOf(stay, climate)) {
    if (seen.has(s.url)) continue;
    seen.add(s.url);
    out.push(socialToCover(s));
  }
  // ④ the theme pools – the pictures that show people first, never one that doesn't fit the climate.
  for (const pool of poolsOf(stay)) {
    const list = poolPictures(pool).filter((c) => fitsClimate(climate, `${c.query} ${c.sourceUrl}`));
    const ordered = [...list.map((_, i) => list[(h + i) % list.length])].sort((a, b) => Number(looksSocial(b)) - Number(looksSocial(a)));
    for (const c of ordered) {
      if (seen.has(c.url)) continue;
      seen.add(c.url);
      out.push(toCover(c, pool));
    }
  }
  return out;
}

/** The House's cover (null: nothing in any pool – the caller keeps its photos). */
export function getHouseCover(stay: CoverStay): HouseCover | null {
  return coverChoicesOf(stay)[0] ?? null;
}

/** The credit line under a pool picture on the House page ("Photo: <photographer> / <source>"); null for own photos. */
export function coverCreditOf(src: string | undefined): { photographer: string; source: string; url: string } | null {
  if (!src) return null;
  const c = CANDIDATES.find((x) => x.url === src);
  return c ? { photographer: c.photographer, source: SOURCE_NAME[c.source] ?? c.source, url: c.sourceUrl } : null;
}

/** The focal point of a pool picture (Admin › System › Bilder), if set. */
export const coverFocalOf = (src: string | undefined): { x: number; y: number } | undefined => {
  if (!src) return undefined;
  const c = CANDIDATES.find((x) => x.url === src);
  return c ? review[c.id]?.focal : undefined;
};

/** Pool stats for the admin: approved / target. */
export const poolProgress = (r: CoverReview) =>
  COVER_POOLS.map((p) => ({ pool: p, approved: candidatesOf(p.id).filter((c) => isApproved(c, p.id, r)).length, total: candidatesOf(p.id).length }));

/** A row's covers (Explore rows, Start a House): each House takes its first choice not yet shown in the row – never the same picture twice. */
export function rowCoverMap(stays: readonly CoverStay[], fallback?: (stay: CoverStay) => string[]): Map<string, string> {
  const used = new Set<string>();
  const out = new Map<string, string>();
  for (const s of stays) {
    const choices = [...coverChoicesOf(s).map((c) => c.src), ...(fallback?.(s) ?? [])];
    const pick = choices.find((p) => !used.has(p)) ?? choices[0];
    if (!pick) continue;
    used.add(pick);
    out.set(s.id, pick);
  }
  return out;
}

/** The cover's object-position: the House's own focal point, else the one set on the pool picture in the admin. */
export function coverPosition(stay: { focalPoint?: { x: number; y: number } }, src: string | undefined): { objectPosition: string } | undefined {
  const f = stay.focalPoint ?? coverFocalOf(src);
  return f ? { objectPosition: `${f.x}% ${f.y}%` } : undefined;
}

/** Profile photos are never a cover (mock portraits live under /mock/users/). */
const isPortrait = (src: string) => src.includes("/mock/users/");

/**
 * The card's one photo (CLAUDE.md "Karten: ein großes Foto"): an idea's swapped picture (Admin › Explore), else photos[0] when a row put its own
 * non-repeating pick there, else getHouseCover. Never a profile photo. null: nothing to show.
 */
export function cardCoverOf(stay: CoverStay, swapped?: { src: string; focal?: { x: number; y: number } }): { src: string; focal?: { x: number; y: number } } | null {
  if (swapped?.src) return swapped;
  const first = stay.photos?.[0];
  const stored = stay.coverImage;
  if (first && !isPortrait(first) && stay.photoInfo?.[first]?.source !== "listing_preview") return { src: first, focal: stored?.src === first ? stored.focal : coverFocalOf(first) };
  const c = getHouseCover(stay);
  return c ? { src: c.src, focal: c.focal } : null;
}

/**
 * A House's cover as stored data (`coverImage`): the picture with photographer, source and licence – so it can be swapped later. From the
 * pools, deterministic per House (the mock and Start a House set it once).
 */
export function storedCoverOf(stay: CoverStay): import("@/lib/data/ideas").IdeaCover | undefined {
  const c = coverChoicesOf({ ...stay, coverImage: undefined }).find((x) => x.candidate);
  if (!c?.candidate) return undefined;
  const k = c.candidate;
  return { src: k.url, focal: c.focal, photographer: k.photographer, source: k.source, sourceUrl: k.sourceUrl, license: k.license, query: k.query };
}

/** Start a House's "Pick a cover": up to `n` suggestions from the same source, fitting place + category, none a portrait. */
export function coverSuggestionsOf(stay: CoverStay, n = 6): import("@/lib/data/ideas").IdeaCover[] {
  return coverChoicesOf({ ...stay, coverImage: undefined })
    .filter((c) => c.candidate && !isPortrait(c.src))
    .slice(0, n)
    .map(({ candidate: k, focal }) => ({ src: k!.url, focal, photographer: k!.photographer, source: k!.source, sourceUrl: k!.sourceUrl, license: k!.license, query: k!.query }));
}

/** A pool picture whose photo page names people together (the API's slug) – used before the others. */
const looksSocial = (c: CoverCandidate) => /(people|friends|group|crowd|class|students|together|team|couple|party)/i.test(c.sourceUrl.split("/").slice(-2).join(" "));

/** The social candidates for a House: its main category, then "open", fitting its climate, deterministic per House. */
function socialOf(stay: CoverStay, climate: ClimateRegion): SocialCandidate[] {
  const main = (taxonomyOf(stay).people[0] ?? "open") as PeopleKey;
  const h = hash(stay.id);
  const fits = (c: SocialCandidate) => (c.climates.length === 0 || c.climates.includes(climate)) && fitsClimate(climate, `${c.query} ${c.sourceUrl}`);
  // Groups and single people taking turns (about half groups), the start varied by House.
  const pick = (cat: PeopleKey) => {
    const list = SOCIAL_CANDIDATES.filter((c) => c.categories.includes(cat) && fits(c));
    const rot = (xs: SocialCandidate[]) => xs.map((_, i) => xs[(h + i) % xs.length]);
    const groups = rot(list.filter((c) => c.group));
    const singles = rot(list.filter((c) => !c.group));
    const [first, second] = h % 2 ? [groups, singles] : [singles, groups];
    const out: SocialCandidate[] = [];
    for (let i = 0; i < Math.max(first.length, second.length); i++) {
      if (first[i]) out.push(first[i]);
      if (second[i]) out.push(second[i]);
    }
    return out;
  };
  return [...pick(main), ...(main === "open" ? [] : pick("open"))];
}

const socialToCover = (c: SocialCandidate): HouseCover => ({
  src: c.url,
  pool: "social",
  candidate: { id: c.id, url: c.url, photographer: c.photographer, source: c.source as CoverCandidate["source"], sourceUrl: c.sourceUrl, license: c.license, query: c.query, pools: [], preApproved: [] },
});

