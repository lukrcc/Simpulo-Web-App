"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

/**
 * Where the visitor came from before a House's detail page (CLAUDE.md "House-Detail" › contextual back): every page that isn't a House page
 * is remembered in this tab's sessionStorage (`simpulo:house-origin`, config/storage.ts) with the page before it; the House page reads it after
 * mount (CLAUDE.md "Hydration") and labels its back "‹ Explore", "‹ You", "‹ Messages", "‹ Saved".
 */
export type HouseOrigin = "explore" | "you" | "messages" | "saved";

const KEY = "simpulo:house-origin";
const LAST_PRODUCT_KEY = "simpulo:last-product-page";

/** The last page visited outside the admin in this tab (null: none, or storage blocked). Browser only – read after mount. */
export function readLastProductPage(): string | null {
  try {
    return sessionStorage.getItem(LAST_PRODUCT_KEY);
  } catch {
    return null;
  }
}
type Stored = { href: string | null; depth: number };

/** A House's detail page – not an origin. */
const isHousePage = (path: string) => /^\/(house|h|houses)\/[^/]+/.test(path);

export function originOf(href: string): HouseOrigin {
  const [path, query = ""] = href.split("?");
  if (/(^|&)saved=1/.test(query) || path.startsWith("/saved")) return "saved";
  // You (CLAUDE.md "You-Tab": Manage and Network in one), its sub-pages under /manage too.
  if (path.startsWith("/you") || path.startsWith("/manage")) return "you";
  if (path.startsWith("/messages")) return "messages";
  return "explore";
}

function read(): Stored | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Stored) : null;
  } catch {
    return null;
  }
}

/** Mounted once in AppShell (under its own Suspense): remembers the last page that isn't a House page. */
export function HouseOriginTracker() {
  const pathname = usePathname();
  const search = useSearchParams();
  useEffect(() => {
    if (!pathname) return;
    const qs = search.toString();
    const href = qs ? `${pathname}?${qs}` : pathname;
    const before = read();
    // On a House page: keep the origin and count how many House pages lie between it and here (one: history.back() returns to it with its
    // scroll position; more: the back goes to the origin directly).
    const next: Stored = isHousePage(pathname) ? { href: before?.href ?? null, depth: (before?.depth ?? 0) + 1 } : { href, depth: 0 };
    try {
      // Admin's "← Zurück zu Simpulo" (CLAUDE.md "Admin-Sidebar nach oben"): the last page outside the admin.
      if (!pathname.startsWith("/admin")) sessionStorage.setItem(LAST_PRODUCT_KEY, href);
      sessionStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* storage blocked – the back falls back to Explore */
    }
  }, [pathname, search]);
  return null;
}

/** The House page's way back: null in the first render (server and hydration), then the remembered origin or Explore. */
export function useHouseOrigin(): { origin: HouseOrigin; href: string; direct: boolean } | null {
  const [value, setValue] = useState<{ origin: HouseOrigin; href: string; direct: boolean } | null>(null);
  useEffect(() => {
    const stored = read();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sessionStorage is the browser's: read after mount (CLAUDE.md "Hydration")
    setValue(stored?.href ? { origin: originOf(stored.href), href: stored.href, direct: stored.depth <= 1 } : { origin: "explore", href: "/houses", direct: false });
  }, []);
  return value;
}
