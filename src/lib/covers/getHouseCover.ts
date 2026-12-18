// The one place that picks a House's title picture (CLAUDE.md "Titelbilder aus kuratierten Themen-Pools"). Houses and ideas keep their data;
// only the cover comes from here. Order:
//  ① a real photo of the place – the host's own upload, or (later, behind PLACE_PHOTOS_AS_COVER) the photos of its Simpulo Place
//  ② the pool of the House's first / strongest interest
//  ③ the pool of its main category
//  ④ the "together" pool
// The pick is deterministic from the House id (same on server and browser). A listing link's preview image is NEVER a public cover.
// Within a row (Explore, Start a House) the caller walks `coverChoicesOf` so no picture shows twice.
import candidatesJson from "@/lib/data/coverCandidates.json";
import { COVER_POOLS, INTEREST_POOL, SOURCE_NAME, type CoverCandidate, type CoverPoolId } from "@/lib/data/coverPools";
import { interestsOf, taxonomyOf } from "@/lib/data/taxonomy";
import type { Stay } from "@/lib/mock";

const CANDIDATES = candidatesJson as CoverCandidate[];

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

type CoverStay = Pick<Stay, "id" | "photos" | "photoInfo" | "cover" | "people" | "activities" | "into" | "interests" | "vibe" | "moreVibes" | "simpuloPlaceId">;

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
  /** "own" – a real photo of the place; otherwise the pool it came from */
  pool: CoverPoolId | "own";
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
  const h = hash(stay.id);
  for (const pool of poolsOf(stay)) {
    const list = poolPictures(pool);
    for (let i = 0; i < list.length; i++) {
      const c = list[(h + i) % list.length];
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
