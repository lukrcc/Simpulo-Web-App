"use client";

import { useViewMode } from "@/lib/viewMode";
import { HeaderPanelShell } from "./HeaderPanel";
import { setPageSlot } from "@/lib/headerSlot";
import { TopBar } from "./TopBar";

import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect } from "react";
import { headerActionPlus, headerActionStyles } from "@/components/ui/ActionButton";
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
  const store = useStore();
  // Owner view (CLAUDE.md "Owner view – Messages" › Header): "+ Add a place" instead of "Open a House" – the same look, no capsule.
  const viewMode = useViewMode();
  const ownerView = Boolean(store.currentUserId) && (viewMode === "owner" || Boolean(pathname?.startsWith("/owner")));
  const tOwner = useTranslations("owner");
  // Explore's header (its quick search in the bar's slot): /explore, and / once signed in – visitors get the start page there (Landing), with
  // the "Where to next?" search of every other page.
  // Explore's header (its quick search in the bar's slot, driving the page's own filters): /explore, / once signed in, and every "See all"
  // page (/collections/…, CLAUDE.md "Aufräumen – ein Design").
  // / is Explore for everyone now (CLAUDE.md "Besucher-Explore = eingeloggtes Explore") – the same header for visitors.
  // Hydration (CLAUDE.md "Hydration", "Kopfzeile ohne Hydration-Fehler"): the route-dependent middle is decided only after mount. On the
  // server the boundary above may render its fallback (pathname null) while the browser already knows the path – the server then drew the
  // other pages' search pill (a <button>) where the browser drew nothing and went straight to data-header-right. Now server, fallback and
  // the first client render all draw the neutral middle (the centre slot + the pill, same room); the real one follows right after mount.
  // The admin: the same compact bar (--header-bar-h, data-admin → --header-h in globals.css) – no search in it (removed).
  const adminPage = pathname === "/admin" || Boolean(pathname?.startsWith("/admin/"));
  // At the very top (scrollY < 8) the glass is a little more opaque: an IntersectionObserver on AppShell's 1px mark – no scroll listener; only
  // the colour changes (200ms), never the height or the place.
  useEffect(() => {
    const mark = document.querySelector("[data-top-mark]");
    if (!mark) return;
    const observer = new IntersectionObserver(([entry]) => {
      document.documentElement.toggleAttribute("data-at-top", entry.isIntersecting);
    });
    observer.observe(mark);
    return () => {
      observer.disconnect();
      document.documentElement.removeAttribute("data-at-top");
    };
  }, []);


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
  // The admin has no top bar at all (CLAUDE.md "Admin-Sidebar nach oben"): its side list starts at the window's top – no bar, so --header-h
  // is 0 there (globals.css, no header on the page).
  if (adminPage) return null;
  return (
      <header data-site-header data-floating-header className="pointer-events-none fixed inset-x-0 top-[calc(var(--band-h)+12px)] z-40 hidden [text-shadow:none] md:block">
        {/* The top bar (CLAUDE.md "Obere Leiste – eine Zeile"): only on Houses and Places (hidden by CSS without the page's mark,
            layout/SearchPageMark – no route check in JS). ONE row, no wrap, centred on the window, 8px between everything:
            [simpulo. 🔍] [Find my people · Open a House] (♡) – all --float-height high, the same surface and shadow (CLAUDE.md "Obere
            Leiste final"). Fixed with the header
            (it floats over the page while it scrolls, no bar behind). The panels open under it. */}
        {/* THE desktop top bar (CLAUDE.md "Desktop-Top-Bar – eine Komponente") – the same on every page and in both flows. */}
        <TopBar signedIn={Boolean(store.currentUserId)} openHouse={openHouse} />
        {/* The House page's booking capsule (CLAUDE.md "Buchen in der Kopfleisten-Mitte") – the one page capsule left, centred, only when there. */}
        <div ref={setPageSlot} data-center-slot className="pointer-events-auto mx-auto flex w-fit items-center empty:hidden" />
        <HeaderPanelShell />
      </header>
    );

}

