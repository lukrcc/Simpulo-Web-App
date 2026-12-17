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
import { Suspense, useLayoutEffect, useRef, type ReactNode } from "react";
import { DesktopAccount, DesktopNav, DesktopRound } from "./DesktopNav";
import { SavedToggle } from "./SavedToggle";
import { GlobalBar } from "@/components/explore/ExploreSearch";
import { HeaderBack } from "@/components/layout/HeaderBack";
import { setActionZoneSlot, setHeaderSlot } from "@/lib/headerSlot";
import { cn } from "@/lib/utils";

/** Too narrow (CLAUDE.md "Top-Navigation als eine Gruppe"): first the pill's word "search" goes (data-compact 1), then the capsule's words
 *  (2, icons only) – measured, never guessed from the window: the group's natural width against the window minus its margin. */
function useCompactBar() {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const desk = window.matchMedia("(min-width: 64rem)");
    let busy = false;
    const fit = () => {
      if (busy) return;
      busy = true;
      if (!desk.matches) el.dataset.compact = "0";
      else {
        const room = window.innerWidth - 32;
        for (const level of ["0", "1", "2"]) {
          el.dataset.compact = level;
          if (el.offsetWidth <= room) break;
        }
      }
      busy = false;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    const mo = new MutationObserver(fit);
    mo.observe(el, { childList: true, subtree: true });
    window.addEventListener("resize", fit);
    return () => {
      ro.disconnect();
      mo.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, []);
  return ref;
}

export function TopBar({ signedIn, openHouse }: { signedIn: boolean; openHouse: ReactNode }) {
  const barRef = useCompactBar();
  return (
    <div
      ref={barRef}
      data-top-bar
      // From 1024px a centred container of at most 1400px (CLAUDE.md "Explore – schlankere Karten": on wide windows the three groups stand closer;
      // no bar, no ground – the capsules float) – the search pill's
      // left edge on "Where to next"'s and the "All" chip's, the avatar's right edge on the Filters button's; CLAUDE.md "Top-Bar nutzt denselben
      // Container"). Below 1024px one centred row (tablets: the tab bar carries the areas); from 1024px a grid 1fr | auto | 1fr – the capsule exactly in the
      // window's middle at the same place on every page (strictly equal sides, minmax(0, 1fr)), the search flush left, the round buttons flush
      // right; nothing wraps.
      // From 1024px ONE compact group centred in the window (CLAUDE.md "Top-Navigation als eine Gruppe"): pill · capsule · round buttons,
      // 12px apart; the buttons 8px among themselves.
      className="pointer-events-none relative mx-auto flex w-fit max-w-[calc(100vw-32px)] flex-nowrap items-center gap-2 lg:max-w-none lg:gap-3 lg:px-0"
    >
      {/* Left: simpulo search. */}
      <div data-top-start className="contents lg:flex lg:min-w-0 lg:flex-nowrap lg:items-center lg:gap-3">
        {/* The installed app's back – only below 1024px: from there the bar is the same on every page. */}
        <HeaderBack className="material float-press pointer-events-auto size-(--float-height) rounded-full lg:hidden" />
        {/* The page's bar – the panels position against this box. */}
        <div ref={setHeaderSlot} data-search-capsule data-explore-slot className="relative flex min-w-0 flex-nowrap items-center gap-2" />
        <Suspense fallback={null}>
          <GlobalBar />
        </Suspense>
      </div>
      {/* Middle: ONE capsule – Explore · Network │ Find my people · Open a House, four NavItems (DesktopNav). */}
      <div data-top-center className="contents lg:flex lg:items-center">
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
      <div data-top-end className="contents lg:flex lg:min-w-0 lg:flex-nowrap lg:items-center lg:gap-2">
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
