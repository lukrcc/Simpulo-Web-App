"use client";

import { CompactSearch } from "./header/CompactSearch";
import { HeaderBack } from "@/components/layout/HeaderBack";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { useHydrated } from "@/lib/useHydrated";
import { Logo } from "./Logo";
import { hidesMobileHeader } from "./nav";
import { setMobileSlot } from "@/lib/headerSlot";

/** Explore's pages: the view portals its round 🔍 into the header (CLAUDE.md "Explore – Houses | Places"). */
const isExplorePath = (p: string) => p === "/" || p === "/houses" || p === "/places" || p.startsWith("/collections/");

/**
 * Phones' header (< md), the same in Safari and in the installed app, logged in or out: the wordmark left, then ONE light search field across
 * the rest with the filter button inside (CompactSearch – "Where to next?" opens as a sheet from the bottom). No account buttons – they live in the tab bar; logged out (no tab bar) "Log in" at the right. Graphite like the desktop header, 56px, under the status bar's
 * graphite strip (AppShell, --safe-top: 0 in a browser tab); no veil, no gradient. A normal row above the page (not sticky). Not on flows with their own head.
 */
export function MobileHeader() {
  return (
    <Suspense fallback={<Bar />}>
      <RoutedHeader />
    </Suspense>
  );
}

function RoutedHeader() {
  const pathname = usePathname();
  // The search part only after mount (CLAUDE.md "Kopfzeile ohne Hydration-Fehler"): the first render – server, fallback and browser – is the
  // same pill; Houses and Places swap in their "🔍 Search" right after.
  const hydrated = useHydrated();
  if (hidesMobileHeader(pathname)) return null;
  if (hydrated && isExplorePath(pathname)) return <Bar search={<div ref={setMobileSlot} data-mobile-slot className="ml-auto flex shrink-0 items-center" />} />;
  return <Bar search={<CompactSearch />} />;
}

function Bar({ search }: { search?: React.ReactNode }) {
  return (
    <header data-site-header data-mobile-header className="bg-graphite text-ink md:hidden">
      <div className="flex h-14 items-center gap-3 px-(--page-margin)">
        {/* The installed app: the way back on sub-pages, left of the wordmark (HeaderBack). */}
        <span className="flex shrink-0 items-center gap-1">
          <HeaderBack />
          <Logo />
        </span>
        {search}
      </div>
    </header>
  );
}
