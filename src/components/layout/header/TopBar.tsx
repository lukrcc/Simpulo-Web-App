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
import { Suspense, useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { DesktopAccount, DesktopNav, DesktopRound } from "./DesktopNav";
import { SavedToggle } from "./SavedToggle";
import { GlobalBar } from "@/components/explore/ExploreSearch";
import { HeaderBack } from "@/components/layout/HeaderBack";
import { setActionZoneSlot, setHeaderSlot, setNotchPanelSlot, useNotchPanelMounted } from "@/lib/headerSlot";
import { useExploreSearchOpen } from "@/lib/exploreSearchPanel";
import { cn } from "@/lib/utils";
import { useDevSetting } from "@/lib/devSettings";
import { useResolvedTheme } from "@/lib/theme";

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

/** The hanging bar (CLAUDE.md "Helle Notch – dunkle Umsetzung wiederverwendet"): 52px high, 24px inside left and right, flares and bottom
 *  corners 18px. */
const NOTCH_H = 52;
const NOTCH_PAD = 24;
const NOTCH_F = 18;
const NOTCH_R = 18;
/** Open as Explore's search panel (CLAUDE.md "Filter-Panel in der Notch"): the same surface grows down to at most 85 % of the window – its
 *  height animated on a soft spring-like curve (reduced motion: no growing, the content only fades in). */
const NOTCH_OPEN_H = "85dvh";
const NOTCH_GROW = "height 300ms cubic-bezier(0.32, 0.72, 0, 1)";
/** Its look by theme – set right on the elements, never only through a variable that might not have loaded. Light: white (the surface
 *  AND its flares), dark words, the outline a drop-shadow that follows the whole shape; dark: a step lighter than the page, light words. */
const NOTCH_LOOK = {
  light: { fill: "#ffffff", outline: "drop-shadow(0 1px 0 rgba(0, 0, 0, 0.25)) drop-shadow(1px 0 0 rgba(0, 0, 0, 0.25)) drop-shadow(-1px 0 0 rgba(0, 0, 0, 0.25))", text: "#1e1c1b", muted: "#6b6662", inverse: "#ffffff" },
  dark: { fill: "#242220", outline: "none", text: "#ffffff", muted: "#c9c4bf", inverse: "#1e1c1b" },
  // The light-mode variants to test (CLAUDE.md "Light-Mode-Varianten testen"): swap a warm light grey without outline on a white page,
  // island the near-black of the dark mode with light words on a white page.
  swap: { fill: "#f3f0ec", outline: "none", text: "#1e1c1b", muted: "#6b6662", inverse: "#ffffff" },
  island: { fill: "#111111", outline: "none", text: "#ffffff", muted: "#c9c4bf", inverse: "#1e1c1b" },
} as const;

/** The surface behind the bar's content (the way the dark notch worked): opaque, square on top (flush with the window's edge), rounded
 *  below; its ::before / ::after are the outward flares into the window's top edge (tokens.css [data-notch-surface], radial-gradient in
 *  --notch-bg, set here on the element). The light outline is a filter on it, so it runs along the flares too. */
function NotchSurface({ look }: { look: (typeof NOTCH_LOOK)[keyof typeof NOTCH_LOOK] }) {
  return (
    <div
      aria-hidden
      data-notch-surface
      className="pointer-events-auto absolute inset-0 hidden lg:block"
      style={{
        backgroundColor: look.fill,
        ["--notch-bg" as string]: look.fill,
        ["--notch-flare" as string]: `${NOTCH_F}px`,
        borderBottomLeftRadius: NOTCH_R,
        borderBottomRightRadius: NOTCH_R,
        filter: look.outline,
      }}
    />
  );
}

export function TopBar({ signedIn, openHouse }: { signedIn: boolean; openHouse: ReactNode }) {
  const barRef = useCompactBar();
  // The top navigation's style (CLAUDE.md "Top-Navigation als hängende Leiste – Experiment"): read after the mount (the server snapshot is
  // the default), on <html> as data-nav-style – capsules = none. The Dev menu's switch changes it at once (useSyncExternalStore).
  const navStyle = useDevSetting("navStyle");
  useEffect(() => {
    if (navStyle === "capsules") delete document.documentElement.dataset.navStyle;
    else document.documentElement.dataset.navStyle = navStyle;
  }, [navStyle]);
  const theme = useResolvedTheme();
  const lightTheme = useDevSetting("lightTheme");
  // The light theme variant on <html> (tokens.css reads data-light-theme – the page's colour; "current" = none). Read after the mount.
  useEffect(() => {
    if (lightTheme === "current") delete document.documentElement.dataset.lightTheme;
    else document.documentElement.dataset.lightTheme = lightTheme;
  }, [lightTheme]);
  const look = navStyle === "notch" ? NOTCH_LOOK[theme === "dark" ? "dark" : lightTheme === "current" ? "light" : lightTheme] : null;
  // The notch is the panel: open while Explore's search is open and its panel sits in the notch's slot (Explore, from 1024px).
  const searchOpen = useExploreSearchOpen();
  const panelMounted = useNotchPanelMounted();
  const grown = Boolean(look) && searchOpen && panelMounted;
  // The hanging bar itself (from 1024px): fixed at the window's top edge, centred, as wide as its content (24px each side), 52px high – set
  // right on the element with priority (globals.css' "no band behind the top bar" would otherwise clear it).
  useEffect(() => {
    const el = barRef.current;
    if (!el) return;
    const props: Record<string, string> = look
      ? {
          position: "fixed",
          top: "0px",
          left: "50%",
          transform: "translateX(-50%)",
          "z-index": "40",
          height: grown ? NOTCH_OPEN_H : `${NOTCH_H}px`,
          "padding-inline": `${NOTCH_PAD}px`,
          margin: "0",
          transition: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "none" : NOTCH_GROW,
        }
      : {};
    const keys = ["position", "top", "left", "transform", "z-index", "height", "padding-inline", "margin", "transition"];
    const ink = look;
    for (const k of keys) {
      if (props[k]) el.style.setProperty(k, props[k], "important");
      else el.style.removeProperty(k);
    }
    for (const [k, v] of [["--text", ink?.text], ["--text-muted", ink?.muted], ["--text-inverse", ink?.inverse], ["color", ink?.text]] as const) {
      if (v) el.style.setProperty(k, v);
      else el.style.removeProperty(k);
    }
    if (grown) el.dataset.notchOpen = "";
    else delete el.dataset.notchOpen;
  }, [look, barRef, grown]);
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
      {look && <NotchSurface look={look} />}
      {/* The panel's room in the notch (CLAUDE.md "Filter-Panel in der Notch"): under the navigation row, the notch's full width, clipped by
          its height – Explore's search panel portals its columns and foot in here. Dark words on a dark notch: data-tone. */}
      {look && (
        <div
          ref={setNotchPanelSlot}
          data-notch-panel-slot
          data-tone={look.fill === NOTCH_LOOK.light.fill || look.fill === NOTCH_LOOK.swap.fill ? "light" : "dark"}
          className="pointer-events-auto absolute inset-x-0 bottom-0 hidden overflow-hidden lg:flex lg:flex-col"
          style={{ top: NOTCH_H, ["--notch-panel-ground" as string]: look.fill }}
        />
      )}
      {/* Left: simpulo search. */}
      <div data-top-start className="contents lg:relative lg:flex lg:min-w-0 lg:flex-nowrap lg:items-center lg:gap-3">
        {/* The installed app's back – only below 1024px: from there the bar is the same on every page. */}
        <HeaderBack className="material float-press pointer-events-auto size-(--float-height) rounded-full lg:hidden" />
        {/* The page's bar – the panels position against this box. */}
        <div ref={setHeaderSlot} data-search-capsule data-explore-slot className="relative flex min-w-0 flex-nowrap items-center gap-2" />
        <Suspense fallback={null}>
          <GlobalBar />
        </Suspense>
      </div>
      {/* Middle: ONE capsule – Explore · Network │ Find my people · Open a House, four NavItems (DesktopNav). */}
      <div data-top-center className="contents lg:relative lg:flex lg:items-center">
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
      <div data-top-end className="contents lg:relative lg:flex lg:min-w-0 lg:flex-nowrap lg:items-center lg:gap-2">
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
