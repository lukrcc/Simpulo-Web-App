"use client";
import { useViewMode } from "@/lib/viewMode";
import { LoginLink } from "./LoginLink";
import { useRouter } from "next/navigation";
import { useRequireAuth } from "@/components/auth/AuthProvider";
import { cn } from "@/lib/utils";
import { HeaderBack } from "@/components/layout/HeaderBack";
import { useOpenHouseEntry } from "@/components/platform/useOpenHouseEntry";
import { CompactSearch } from "./CompactSearch";
import { HeaderCenterNav } from "./HeaderCenter";
import { HeaderPanelShell } from "./HeaderPanel";
import { setHeaderSlot, setPageSlot, setRightSlot } from "@/lib/headerSlot";

import { House, HousePlus, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect } from "react";
import { headerActionStyles } from "@/components/ui/ActionButton";
import { Logo } from "@/components/layout/Logo";
import { useStore } from "@/lib/store";

/*
 * Header sizes – do not change without explicit instruction.
 *
 * ONE bar on every page (from 1100px and in the admin --header-bar-h = one capsule height --header-pill-h + the same gap above and below + the foot line; 64px on tablets; --header-h), fixed at the top, transparent graphite glass (.40, at the very top .62), full width, a 1px line white 10 % at
 * its foot, above the page (only dialogs go over it); the content gets its height as padding-top. It never moves while scrolling. The same on
 * every page: the wordmark (→ Explore) · in the middle Explore's quick search, elsewhere the capsule "Where to next?" (the same Where/When
 * sheet, then Explore with the filter) · right the text tabs Explore · Your houses · Messages, the avatar
 * and "Open a House" as a thin outline button. The tab you're on a filled capsule cream 12 % (no edge). Below 1100px the tabs are icons
 * with a tooltip and "Open a House" only its "+".
 */
import { FocusHeader } from "./FocusHeader";

/** The site header (desktop, ≥ md; phones have their own chrome). */
export function SiteHeader() {
  // usePathname suspends on dynamic routes during prerender, so it gets its own boundary.
  return (
    <Suspense fallback={<SiteHeaderView pathname={null} />}>
      <SiteHeaderByRoute />
    </Suspense>
  );
}

function SiteHeaderByRoute() {
  const pathname = usePathname();
  // Open a House is a focus mode: only the logo and the way out. /get (getting the app) shows only the logo.
  if (pathname === "/create") return <FocusHeader />;
  // Phones keep their own MobileHeader on /get – the focus header only from md (it showed the wordmark twice).
  if (pathname === "/get" || pathname === "/get/card")
    return (
      <div className="hidden md:block">
        <FocusHeader exit={false} />
      </div>
    );
  return <SiteHeaderView pathname={pathname} />;
}

function SiteHeaderView({ pathname }: { pathname: string | null }) {
  // "Open a House" – before the launch without an accepted application "Apply to host" (to /apply).
  const openEntry = useOpenHouseEntry();
  const store = useStore();
  // Owner view (CLAUDE.md "Owner view – Messages" › Header): "+ Add a place" instead of "Open a House" – the same look, no capsule.
  const viewMode = useViewMode();
  const ownerView = Boolean(store.currentUserId) && (viewMode === "owner" || Boolean(pathname?.startsWith("/owner")));
  const tOwner = useTranslations("owner");
  const router = useRouter();
  const requireAuth = useRequireAuth();
  // Explore's header (its quick search in the bar's slot): /explore, and / once signed in – visitors get the start page there (Landing), with
  // the "Where to next?" search of every other page.
  // Explore's header (its quick search in the bar's slot, driving the page's own filters): /explore, / once signed in, and every "See all"
  // page (/collections/…, CLAUDE.md "Aufräumen – ein Design").
  // / is Explore for everyone now (CLAUDE.md "Besucher-Explore = eingeloggtes Explore") – the same header for visitors.
  const explorePage = pathname === "/explore" || pathname === "/" || Boolean(pathname?.startsWith("/collections/"));
  // The middle (Short Trips · Search · Themes · Filters) only where you look for Houses (CLAUDE.md "Profilseite neu"): the start page, Explore and
  // the result pages (collections, cities, themes). Everywhere else – profile, Your houses, Messages, the House page, Settings, Open a House – it
  // stays empty.
  const discoveryPage = pathname === "/" || Boolean(pathname && /^\/(explore|collections|co-living|themes)(\/|$)/.test(pathname));
  // The admin: the same compact bar (--header-bar-h, data-admin → --header-h in globals.css) – no search in it (removed).
  const adminPage = pathname === "/admin" || Boolean(pathname?.startsWith("/admin/"));
  // At the very top (scrollY < 8) the glass is a little more opaque: an IntersectionObserver on AppShell's 1px mark – no scroll listener; only
  // the colour changes (200ms), never the height or the place.
  useEffect(() => {
    const mark = document.querySelector("[data-top-mark]");
    if (!mark) return;
    const observer = new IntersectionObserver(([entry]) => document.documentElement.toggleAttribute("data-at-top", entry.isIntersecting));
    observer.observe(mark);
    return () => {
      observer.disconnect();
      document.documentElement.removeAttribute("data-at-top");
    };
  }, []);


  return (
    // ONE bar on every page: the wordmark · in the middle Explore's quick search (ExploreFeed's portal) or, elsewhere, the capsule "Where to
    // next?" · right the tabs Explore · Your houses · Messages, the avatar and "Open a House".
    <header data-site-header data-admin={adminPage || undefined} className="header-glass glass-bar fixed inset-x-0 top-(--band-h) z-40 hidden h-(--header-h) md:block">
      {/* Logo · 32px · the groups, 20px apart, left-aligned from the logo · what's left over · 20px at least · the right group, flush right. */}
      {/* From 1100px a three-part grid (CLAUDE.md "Kopfleiste zentriert"): 1fr auto 1fr – the logo flush left, the right group flush right,
          the middle exactly in the window's middle (it moves together before it would move off the middle, HeaderCenter). */}
      {/* The logo and "Open a House" on the page's edge like the content (CLAUDE.md "Seitenraster": .page-grid, --page-gutter); the admin keeps its
          own narrower edge. */}
      <div data-header-row className={cn(adminPage ? "bar-width" : "page-grid", "flex h-full items-center split:grid split:grid-cols-[1fr_auto_1fr]")}>
        <div data-header-left className="flex shrink-0 items-center split:justify-self-start">
          {/* The installed app (tablets, desktop): the way back on sub-pages, left of the wordmark (HeaderBack). */}
          <HeaderBack className="mr-2" />
          <Logo className="mr-6 shrink-0 split:mr-0" />
        </div>
        {/* Three groups over the full width (CLAUDE.md "Kopfleiste neu geordnet"): the logo · the middle, centred between the logo and the
            right group (Explore's quick search, or the same entries leading to Explore on every other page) · the navigation. */}
        {explorePage ? (
          <div ref={setHeaderSlot} data-explore-slot className="flex min-w-0 flex-1 items-center justify-center max-split:hidden split:justify-self-center [--control-h:36px]" />
        ) : adminPage ? (
          <div data-admin-slot className="flex min-w-0 flex-1 max-split:hidden" />
        ) : (
          // The page's own views (HeaderViews portal here) – or, on the pages that look for Houses, the entries leading to Explore.
          <div ref={setPageSlot} data-center-slot className="flex min-w-0 flex-1 items-center justify-center max-split:hidden split:justify-self-center">
            {discoveryPage && <HeaderCenterNav />}
          </div>
        )}
        {/* Below 1100px (tablets): ONE light search field across the width with the filter button inside (CompactSearch) – Explore's quick
            search, the theme chips and the navigation are elsewhere then (the chip row under the header, the tab bar). */}
        {!adminPage && <CompactSearch className="split:hidden" />}
        {/* Tablets, logged out: "Log in" beside the search (no tab bar without an account). */}
        {!adminPage && <LoginLink className="ml-2 shrink-0 split:hidden" />}
        {/* Right, in this order: the tabs Explore · Your houses · Messages · the avatar · "Open a House" – 8px apart. */}
        {/* Below 1100px (tablets) the tab bar at the bottom carries the navigation (BottomTabBar) – the header holds the logo, the search and
            Explore's filters only. */}
        {/* Right only "＋ Open a House" (CLAUDE.md "Persönliche Navigation als schwebende Leiste unten"): Your houses, Messages and the avatar
            live in the floating bar at the bottom (BottomTabBar). */}
        <div data-header-right className="ml-6 flex shrink-0 items-center max-split:hidden split:justify-self-end">
          {/* A page's own tools before "Open a House" (Messages: the open chat's "···", CLAUDE.md "Chat-Leiste in der Kopfleiste"). */}
          {!adminPage && <span ref={setRightSlot} data-right-slot className="mr-2 flex items-center empty:hidden" />}
          {ownerView ? (
            <Link href="/places/new" className={headerActionStyles}>
              <Plus aria-hidden strokeWidth={1.75} className="size-4" />
              {tOwner("addPlace")}
            </Link>
          ) : (
          <Link
            href={openEntry.href}
            className={headerActionStyles}
            // Logged out: the sign-in panel first, then on to Open a House (CLAUDE.md "Nicht eingeloggte Besucher").
            onClick={(e) => {
              if (store.currentUserId) return;
              e.preventDefault();
              requireAuth(() => router.push(openEntry.href), { reason: "open" });
            }}
          >
            {/* A house, 16px, in the words' colour; on hover and focus it gains its "+" (fade 150ms). */}
            <span aria-hidden className="relative inline-flex size-4">
              <House strokeWidth={1.75} className="absolute inset-0 transition-opacity duration-150 group-hover/open:opacity-0 group-focus-visible/open:opacity-0 motion-reduce:transition-none" />
              <HousePlus strokeWidth={1.75} className="absolute inset-0 opacity-0 transition-opacity duration-150 group-hover/open:opacity-100 group-focus-visible/open:opacity-100 motion-reduce:transition-none" />
            </span>
            {openEntry.label}
          </Link>
          )}
          {/* Logged out: "Log in" beside "Open a House" – words, no capsule (CLAUDE.md "Nicht eingeloggte Besucher"). */}
          {!adminPage && <LoginLink className="ml-1" />}
        </div>
      </div>
      {/* The ONE panel under the bar for Search, Themes and Filters (its surface and the soft layer behind), portalled to the body. */}
      <HeaderPanelShell />
    </header>
  );
}
