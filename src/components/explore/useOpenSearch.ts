"use client";

// The one way into Explore's search (CLAUDE.md "Logo-Pille überall gleich"): the logo pill, ⌘K and "/" call it on every page. On Explore
// (lib/exploreRoute.ts) it toggles the panel in place; anywhere else it marks the panel open (its small store survives the navigation) and
// goes to Explore, where the panel mounts already open. Uses usePathname – callers sit under a Suspense boundary.
import { usePathname, useRouter } from "next/navigation";
import { useCallback } from "react";
import { isExploreSearchRoute } from "@/lib/exploreRoute";
import { closeExploreSearch, isExploreSearchOpen, openExploreSearch } from "@/lib/exploreSearchPanel";

export function useOpenSearch(): () => void {
  const pathname = usePathname();
  const router = useRouter();
  return useCallback(() => {
    if (isExploreSearchRoute(pathname)) {
      if (isExploreSearchOpen()) closeExploreSearch();
      else openExploreSearch();
      return;
    }
    openExploreSearch();
    router.push("/");
  }, [pathname, router]);
}
