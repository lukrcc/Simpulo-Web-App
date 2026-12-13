"use client";

import { SavedToggle } from "./SavedToggle";
import { DesktopAccount } from "./DesktopNav";
import { GlobalBar } from "@/components/explore/ExploreSearch";
import { useViewMode } from "@/lib/viewMode";
import { useRouter } from "next/navigation";
import { useRequireAuth } from "@/components/auth/AuthProvider";
import { cn } from "@/lib/utils";
import { HeaderBack } from "@/components/layout/HeaderBack";
import { useOpenHouseEntry } from "@/components/platform/useOpenHouseEntry";
import { CompactSearch } from "./CompactSearch";
import { HeaderPanelShell } from "./HeaderPanel";
import { setHeaderSlot, setPageSlot, setRightSlot } from "@/lib/headerSlot";

import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { headerActionPlus, headerActionStyles } from "@/components/ui/ActionButton";
import { Logo } from "@/components/layout/Logo";
import { useStore } from "@/lib/store";
import { useHydrated } from "@/lib/useHydrated";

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
/** The fit levels of the desktop bar (CLAUDE.md "Top-Bar in drei Zonen"): 0 as designed · 1 gaps 8px · 2 Find my people / Open a House icon
 *  only · 3 the areas icon only too. The first level at which the middle capsule keeps 8px to the left and the right zone wins. */
const FIT_LEVELS = 3;
const FIT_AIR = 8;
function useTopBarFit(group: HTMLElement | null) {
  useEffect(() => {
    if (!group) return;
    const desktop = window.matchMedia("(min-width: 64rem)");
    const visible = (el: Element) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 ? r : null;
    };
    let frame = 0;
    const fits = () => {
      const nav = group.querySelector("[data-desktop-nav]");
      const mid = nav && visible(nav);
      if (!mid) return true;
      const lefts = [...group.querySelectorAll("[data-search-toggle], [data-header-back]")].map(visible).filter(Boolean) as DOMRect[];
      const rights = [...group.querySelectorAll("[data-action-capsule]:not([data-desktop-nav]), [data-saved-capsule], [data-account-zone], [data-open-house-capsule]")]
        .map(visible)
        .filter(Boolean) as DOMRect[];
      const leftEnd = Math.max(-Infinity, ...lefts.map((r) => r.right));
      const rightStart = Math.min(Infinity, ...rights.map((r) => r.left));
      return leftEnd + FIT_AIR <= mid.left && mid.right + FIT_AIR <= rightStart;
    };
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!desktop.matches) {
          delete group.dataset.fit;
          return;
        }
        let level = 0;
        group.dataset.fit = "0";
        while (level < FIT_LEVELS && !fits()) group.dataset.fit = String(++level);
      });
    };
    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(group);
    // Pages portal their bar in, the trip's summary changes, signing in swaps the account: content only (our own data-fit is an attribute).
    const mutations = new MutationObserver(measure);
    mutations.observe(group, { childList: true, subtree: true, characterData: true });
    desktop.addEventListener("change", measure);
    window.addEventListener("resize", measure);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      mutations.disconnect();
      desktop.removeEventListener("change", measure);
      window.removeEventListener("resize", measure);
    };
  }, [group]);
}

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
  // From 744px the flow shows the top bar (CLAUDE.md "Obere Leiste in den Abläufen", FlowBar); phones keep the focus head.
  if (pathname === "/create")
    return (
      <>
        <div className="md:hidden">
          <FocusHeader />
        </div>
        <SiteHeaderView pathname={pathname} />
      </>
    );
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
  // Hydration (CLAUDE.md "Hydration", "Kopfzeile ohne Hydration-Fehler"): the route-dependent middle is decided only after mount. On the
  // server the boundary above may render its fallback (pathname null) while the browser already knows the path – the server then drew the
  // other pages' search pill (a <button>) where the browser drew nothing and went straight to data-header-right. Now server, fallback and
  // the first client render all draw the neutral middle (the centre slot + the pill, same room); the real one follows right after mount.
  const hydrated = useHydrated();
  const route = hydrated ? pathname : null;
  const explorePage = route === "/houses" || route === "/places" || route === "/" || Boolean(route?.startsWith("/collections/"));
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


  const [fitGroup, setFitGroup] = useState<HTMLDivElement | null>(null);
  useTopBarFit(fitGroup);

  const openHouse = ownerView ? (
    <Link href="/places/new" className={headerActionStyles}>
      <span aria-hidden className={headerActionPlus}>
        <Plus strokeWidth={2.5} />
      </span>
      <span className="text-(--text)!">{tOwner("addPlace")}</span>
    </Link>
  ) : null;
  // No travel capsule next to the search any more (CLAUDE.md "Such-Kapsel als Einstieg"): the search capsule itself is the way in (/go);
  // Open a House from /go's first step, Places and Manage.
  // The product's header (CLAUDE.md "Header als schwebende Kapseln"): no bar – no ground, no line. Two capsules float 12px under the top,
  // fixed, the page scrolls visibly behind them (like the tab bar): the search capsule (the wordmark · a fine line · the fields and ⚙, the
  // tab bar's glass, 52px) and, 8px to its right, "+ Open a House" (52px). Together centred on the window – the tab bar's axis. A page's own
  // capsule (the House page's booking, CLAUDE.md "Buchen in der Kopfleisten-Mitte") and a page's tools (Messages' "···") follow when there.
  // The admin keeps its bar (below). The page keeps 52 + 12 + 16px free on top (--header-h, globals.css).
  if (!adminPage)
    return (
      <header data-site-header data-floating-header className="pointer-events-none fixed inset-x-0 top-[calc(var(--band-h)+12px)] z-40 hidden [text-shadow:none] md:block">
        {/* The top bar (CLAUDE.md "Obere Leiste – eine Zeile"): only on Houses and Places (hidden by CSS without the page's mark,
            layout/SearchPageMark – no route check in JS). ONE row, no wrap, centred on the window, 8px between everything:
            [simpulo. 🔍] [Find my people · Open a House] (♡) – all --float-height high, the same surface and shadow (CLAUDE.md "Obere
            Leiste final"). Fixed with the header
            (it floats over the page while it scrolls, no bar behind). The panels open under it. */}
        <div ref={setFitGroup} data-search-group className="pointer-events-none relative mx-auto flex w-fit max-w-[calc(100vw-32px)] flex-nowrap items-center gap-2 lg:gap-3">
          <HeaderBack className="material float-press pointer-events-auto size-(--float-height) rounded-full" />
          {/* [simpulo. 🔍] and the shared action capsule – Houses and Places portal them here; the panels position against this box. */}
          <div ref={setHeaderSlot} data-search-capsule data-explore-slot className="relative flex min-w-0 flex-nowrap items-center gap-2" />
          {/* From 1024px the bar is on every page (CLAUDE.md "Desktop-Navigation oben"): pages without their own bar get GlobalBar's. */}
          <Suspense fallback={null}>
            <GlobalBar />
          </Suspense>
          {/* Saved: signed in only from 1024px (guests have Log in · Join there). */}
          <div data-saved-capsule className={cn("pointer-events-auto shrink-0", !store.currentUserId && "lg:hidden")}>
            <Suspense fallback={<span aria-hidden className="block size-(--float-height)" />}>
              <SavedToggle />
            </Suspense>
          </div>
          <Suspense fallback={null}>
            <DesktopAccount />
          </Suspense>
          {openHouse && (
            <div data-open-house-capsule className="pointer-events-auto shrink-0 max-split:hidden">
              {openHouse}
            </div>
          )}
        </div>
        {/* The House page's booking capsule (CLAUDE.md "Buchen in der Kopfleisten-Mitte") – the one page capsule left, centred, only when there. */}
        <div ref={setPageSlot} data-center-slot className="pointer-events-auto mx-auto flex w-fit items-center empty:hidden" />
        <HeaderPanelShell />
      </header>
    );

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
          // Explore's search from 744px (CLAUDE.md "Explore – Houses | Places"): Houses | Places · the field · ⚙ – one line, the view portals it here.
          <div ref={setHeaderSlot} data-explore-slot className="flex min-w-0 flex-1 items-center justify-center split:justify-self-center [--control-h:36px]" />
        ) : adminPage ? (
          <div data-admin-slot className="flex min-w-0 flex-1 max-split:hidden" />
        ) : (
          // The page's own views (HeaderViews portal here) – or, on the pages that look for Houses, the entries leading to Explore.
          <div ref={setPageSlot} data-center-slot className="flex min-w-0 flex-1 items-center justify-center max-split:hidden split:justify-self-center">
          </div>
        )}
        {/* Below 1100px (tablets): ONE light search field across the width with the filter button inside (CompactSearch) – Explore's quick
            search, the theme chips and the navigation are elsewhere then (the chip row under the header, the tab bar). */}
        {!adminPage && !explorePage && <CompactSearch className="split:hidden" />}
        {/* Tablets, logged out: "Log in" beside the search (no tab bar without an account). */}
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
            {/* "+ Open a House": the plus before the words. */}
            <Plus aria-hidden strokeWidth={2} />
            {openEntry.label}
          </Link>
          )}
        </div>
      </div>
      {/* The ONE panel under the bar for Search, Themes and Filters (its surface and the soft layer behind), portalled to the body. */}
      <HeaderPanelShell />
    </header>
  );
}

