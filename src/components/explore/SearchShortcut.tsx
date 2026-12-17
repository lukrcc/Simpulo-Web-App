"use client";

// ⌘K (Ctrl+K) and "/" open Explore's search on every page (CLAUDE.md "Logo-Pille überall gleich") – the same way as the pill
// (useOpenSearch: in place on Explore, else Explore with the panel open). Not while typing in a field. Mounted once in AppShell.
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { useOpenSearch } from "@/components/explore/useOpenSearch";
import { isExploreSearchRoute } from "@/lib/exploreRoute";
import { closeExploreSearch } from "@/lib/exploreSearchPanel";

export function SearchShortcut() {
  const openSearch = useOpenSearch();
  // Leaving Explore closes the panel (CLAUDE.md "Such-Panel schließen") – arriving on Explore from the pill keeps it open.
  const pathname = usePathname();
  useEffect(() => {
    if (!isExploreSearchRoute(pathname)) closeExploreSearch();
  }, [pathname]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement | null)?.closest?.("input, textarea, select, [contenteditable]");
      if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing && !e.metaKey && !e.ctrlKey && !e.altKey)) {
        e.preventDefault();
        openSearch();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openSearch]);
  return null;
}
