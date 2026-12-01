import type { MetadataRoute } from "next";
import { getUsers } from "@/lib/data";
import { getPublicStays } from "@/lib/data/stays";
import { publicPagesOf } from "@/lib/publicPages";
import { absoluteUrl } from "@/lib/seo";

/** When the static pages last changed meaningfully – bump with real content updates. */
const STATIC_UPDATED = new Date("2026-10-28");

/**
 * Every indexable public page (CLAUDE.md "Gefunden werden") – the one list of lib/publicPages.ts, only the indexable ones: the static pages,
 * every listed House, the city, theme and collection pages with enough Houses, the guides, the answers with enough content, the host pages
 * that chose to be found. Guest profiles never.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const stays = await getPublicStays();
  return publicPagesOf(stays, getUsers())
    .filter((p) => p.indexable)
    .map((p) => ({ url: absoluteUrl(p.path), lastModified: p.lastModified ? new Date(p.lastModified) : STATIC_UPDATED }));
}
