// Every public page and whether it may be indexed (CLAUDE.md "Gefunden werden") – ONE list for the sitemap (only the indexable ones) and
// Admin › Marketing › Suche (all, with the reason). The same thresholds as the pages' own noindex: cities, themes and answers from
// MIN_INDEXABLE_HOUSES / ANSWER_MIN_HOUSES open Houses, collections from MIN_COLLECTION_SIZE, host pages only with "Show my host page in
// search engines", guest profiles never. Pure.
import { FOOTER_PLACE_PAGES } from "@/config/footer";
import { ANSWER_MIN_HOUSES, STATIC_ANSWERS, VILLA_COST_PREFIX } from "@/config/answers";
import { GUIDES } from "@/config/seo";
import { COLLECTIONS, MIN_COLLECTION_SIZE } from "@/lib/collections";
import { citySlugOf, isPublicStay, MIN_INDEXABLE_HOUSES } from "@/lib/data/stays";
import { isListedStay } from "@/lib/launch";
import { hostPageInSearch, profileHref } from "@/lib/privacy";
import type { Stay, User } from "@/lib/types";
import { VIBES } from "@/lib/utils";

export type PublicPageKind = "static" | "house" | "city" | "collection" | "theme" | "guide" | "answer" | "host";
export type NoindexReason = "thin" | "unlisted" | "hostChoice" | "canonical";

export interface PublicPage {
  path: string;
  kind: PublicPageKind;
  /** A name for the admin's list (the House's title, the city …) */
  label: string;
  indexable: boolean;
  reason?: NoindexReason;
  /** Open Houses behind it (cities, themes, collections, answers) */
  count?: number;
  lastModified?: string;
}

/** Static public pages (indexable). /explore is canonicalised to the home page. */
export const STATIC_PAGES = ["/", "/help", "/host", "/about", "/guides", "/answers", "/places", "/themes", "/apply", "/safety", "/cancellation", "/contact", "/impressum", "/privacy", "/terms", "/cookies", "/community-guidelines", "/list-your-place", "/owners", "/how-it-works", ...FOOTER_PLACE_PAGES.map((p) => `/${p.slug}`)];

export function publicPagesOf(stays: readonly Stay[], users: readonly User[]): PublicPage[] {
  const pub = stays.filter(isPublicStay);
  const listed = pub.filter(isListedStay);
  const newest = (list: readonly Stay[]) => list.map((s) => s.createdAt).toSorted().at(-1);
  const cities = new Map<string, { name: string; houses: Stay[] }>();
  for (const s of listed) {
    const slug = citySlugOf(s);
    if (!slug) continue;
    const entry = cities.get(slug) ?? { name: s.city, houses: [] };
    entry.houses.push(s);
    cities.set(slug, entry);
  }
  const thin = (n: number, min: number) => (n >= min ? { indexable: true } : { indexable: false, reason: "thin" as const });
  return [
    ...STATIC_PAGES.map((path) => ({ path, kind: "static" as const, label: path, indexable: true })),
    { path: "/explore", kind: "static" as const, label: "/explore", indexable: false, reason: "canonical" as const },
    ...pub.map((s) => ({ path: `/house/${s.slug}`, kind: "house" as const, label: s.title, ...(isListedStay(s) ? { indexable: true } : { indexable: false, reason: "unlisted" as const }), lastModified: s.createdAt })),
    ...[...cities].map(([slug, c]) => ({ path: `/co-living/${slug}`, kind: "city" as const, label: c.name, count: c.houses.length, ...thin(c.houses.length, MIN_INDEXABLE_HOUSES), lastModified: newest(c.houses) })),
    ...COLLECTIONS.map((c) => {
      const houses = listed.filter((s) => c.filter(s));
      return { path: `/collections/${c.slug}`, kind: "collection" as const, label: c.slug, count: houses.length, ...thin(houses.length, MIN_COLLECTION_SIZE), lastModified: newest(houses) };
    }),
    ...VIBES.map((v) => {
      const houses = listed.filter((s) => s.vibe === v.key);
      return { path: `/themes/${v.key}`, kind: "theme" as const, label: v.label, count: houses.length, ...thin(houses.length, MIN_INDEXABLE_HOUSES), lastModified: newest(houses) };
    }),
    ...GUIDES.map((g) => ({ path: `/guides/${g.slug}`, kind: "guide" as const, label: g.slug, indexable: true, lastModified: g.published })),
    ...STATIC_ANSWERS.map((a) => ({ path: `/answers/${a.slug}`, kind: "answer" as const, label: a.slug, count: listed.length, ...thin(listed.length, ANSWER_MIN_HOUSES) })),
    ...[...cities].map(([slug, c]) => ({ path: `/answers/${VILLA_COST_PREFIX}${slug}`, kind: "answer" as const, label: `${VILLA_COST_PREFIX}${slug}`, count: c.houses.length, ...thin(c.houses.length, ANSWER_MIN_HOUSES) })),
    // Host pages: indexed only when the host chose so; guest profiles aren't public pages at all.
    ...users
      .filter((u) => !u.deletedAt && pub.some((s) => s.hostId === u.id))
      .map((u) => ({ path: profileHref(u.id), kind: "host" as const, label: u.name.split(" ")[0], ...(hostPageInSearch(u) ? { indexable: true } : { indexable: false, reason: "hostChoice" as const }) })),
  ];
}
