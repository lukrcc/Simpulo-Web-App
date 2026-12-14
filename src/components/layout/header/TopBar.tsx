"use client";

// THE desktop top bar (CLAUDE.md "Top-Bar final"): rendered ONCE (SiteHeader in AppShell), never inside a page's container; the same on every
// page (the House page's own head excepted). From 1024px a grid 1fr | auto | 1fr, one row, never wrapping:
//   left    simpulo search
//   middle  ONE capsule [Explore · Network │ Find my people · Open a House] – exactly in the window's middle
//   right   Messages · Manage · Saved · Avatar (round buttons; the theme lives in the avatar's menu)
// Its row comes from these classes alone (no !important rule in globals.css). Below 1024px (tablets) one centred row: search, the actions,
// Saved – the tab bar carries the areas and the account.
//
// The pieces that depend on the page come in through slots: a page's bar (its search capsule and panels, ExploreBar) into the search slot,
// its two actions into the action slot inside the capsule (lib/headerSlot.ts). Pages without a bar of their own get GlobalBar's.
import { Suspense, useEffect, useRef, type ReactNode } from "react";
import { DesktopAccount, DesktopNav, DesktopRound } from "./DesktopNav";
import { SavedToggle } from "./SavedToggle";
import { GlobalBar } from "@/components/explore/ExploreSearch";
import { HeaderBack } from "@/components/layout/HeaderBack";
import { setActionZoneSlot, setHeaderSlot } from "@/lib/headerSlot";
import { cn } from "@/lib/utils";

/** From this scroll (px) on the pills are fully dark (light mode; CLAUDE.md "Top-Bar: Überblendung beim Scrollen"). */
const SCROLL_FULL_PX = 60;

export function TopBar({ signedIn, openHouse }: { signedIn: boolean; openHouse: ReactNode }) {
  // --scroll-p (0 → 1 over the first 60px) straight on the bar's element: a passive scroll listener, one write per frame, no React state –
  // no render per scroll event. Set once right after the mount (a reload half-way down the page starts in the right state); the server's
  // and the first frame's value is 0 (the CSS default).
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = bar.current;
    if (!el) return;
    let frame = 0;
    const apply = () => {
      frame = 0;
      const p = Math.min(1, Math.max(0, window.scrollY / SCROLL_FULL_PX));
      el.style.setProperty("--scroll-p", p.toFixed(3));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(apply);
    };
    apply();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);
  return (
    <div
      ref={bar}
      data-top-bar
      // From 1024px the page content's own container (.page-container: min(100% − 2 × --page-margin, 1680px), centred – the search pill's
      // left edge on "Where to next"'s and the "All" chip's, the avatar's right edge on the Filters button's; CLAUDE.md "Top-Bar nutzt denselben
      // Container"). Below 1024px one centred row (tablets: the tab bar carries the areas); from 1024px a grid 1fr | auto | 1fr – the capsule exactly in the
      // window's middle at the same place on every page (strictly equal sides, minmax(0, 1fr)), the search flush left, the round buttons flush
      // right; nothing wraps.
      className="pointer-events-none relative mx-auto flex w-fit max-w-[calc(100vw-32px)] flex-nowrap items-center gap-2 lg:grid lg:w-[min(100%_-_2*var(--page-margin),1680px)] lg:max-w-none lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:gap-x-6 lg:px-0"
    >
      {/* Left: simpulo search. */}
      <div data-top-start className="contents lg:flex lg:min-w-0 lg:flex-nowrap lg:items-center lg:justify-self-start lg:gap-3">
        {/* The installed app's back – only below 1024px: from there the bar is the same on every page. */}
        <HeaderBack className="material float-press pointer-events-auto size-(--float-height) rounded-full lg:hidden" />
        {/* The page's bar – the panels position against this box. */}
        <div ref={setHeaderSlot} data-search-capsule data-explore-slot className="relative flex min-w-0 flex-nowrap items-center gap-2" />
        <Suspense fallback={null}>
          <GlobalBar />
        </Suspense>
      </div>
      {/* Middle: ONE capsule – Explore · Network │ Find my people · Open a House, four NavItems (DesktopNav). */}
      <div data-top-center className="contents lg:flex lg:items-center lg:justify-self-center">
        <div data-nav-capsule className="material pointer-events-auto flex flex-nowrap items-center gap-1 rounded-full lg:h-(--float-top-h) lg:p-1">
          <Suspense fallback={null}>
            <DesktopNav />
          </Suspense>
          {/* Below 1024px (tablets) the page's bar portals its two actions in here as their own pills; from 1024px the capsule's own NavItems
              stand in their place (DesktopNav) – the slot is hidden there. pointer-events-auto: the bar itself lets clicks through. */}
          <div ref={setActionZoneSlot} data-action-zone className="pointer-events-auto flex flex-nowrap items-center gap-1 lg:hidden" />
        </div>
      </div>
      {/* Right: Messages · Manage · Saved · Avatar (guests: Log in · Join). */}
      <div data-top-end className="contents lg:flex lg:min-w-0 lg:flex-nowrap lg:items-center lg:justify-self-end lg:gap-3">
        <Suspense fallback={null}>
          <DesktopRound />
        </Suspense>
        <div data-saved-capsule className={cn("pointer-events-auto shrink-0", !signedIn && "lg:hidden")}>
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
    </div>
  );
}
