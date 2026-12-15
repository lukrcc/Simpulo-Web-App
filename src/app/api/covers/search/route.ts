// Cover search (CLAUDE.md "Cover-Bilder"): /api/covers/search?q=&page= – Unsplash portrait photos, 8 a page, from the server (the key never
// reaches the browser), cached 6 hours per term. No key (locally), an error or the rate limit: the city's fallback pictures
// (lib/data/coverFallbacks.ts) with `fallback: true` – the picker says so in a small line.
import { NextResponse, type NextRequest } from "next/server";
import { fallbackCovers } from "@/lib/data/coverFallbacks";
import { searchUnsplash, unsplashKey } from "@/lib/server/unsplash";

const PER_PAGE = 8;

export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 100);
  const page = Math.max(1, Math.min(50, Math.round(Number(request.nextUrl.searchParams.get("page")) || 1)));
  if (q && unsplashKey()) {
    try {
      const { results, hasMore } = await searchUnsplash(q, page);
      return NextResponse.json({ results, hasMore, fallback: false, mock: false });
    } catch {
      // falls through to the fallbacks
    }
  }
  const all = fallbackCovers(q);
  const results = all.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  return NextResponse.json({ results, hasMore: page * PER_PAGE < all.length, fallback: true, mock: !unsplashKey() });
}
