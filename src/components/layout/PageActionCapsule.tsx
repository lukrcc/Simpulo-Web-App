"use client";

// A page's own actions (CLAUDE.md "PageActionCapsule", "Profile Feinschliff"): a second glass capsule – exactly the tab bar's glass and
// height, at the tab bar's height but right-aligned on the page edge; the tab bar keeps its place (centred, never moved). Reusable: a page passes its items (Profile: Edit · Settings). It slides out
// in from the right when the page opens (250ms, opacity + translateX) and is gone when the page is left; "Reduce motion": at once.
// From 744px (phones: the tab bar spans the width – the page shows its actions itself).
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CELL, OFF } from "@/components/layout/BottomTabBar";
import { useTabBarGeometry } from "@/lib/useTabBarGeometry";
import { cn } from "@/lib/utils";

export interface PageAction {
  label: string;
  icon: LucideIcon;
  href?: string;
  onSelect?: () => void;
  /** A short note beside the label for a moment ("Saved ✓" beside "Done") */
  note?: string;
  /** May shrink to its icon (the label then its tooltip) when the capsule would come closer than CAPSULE_GAP to the tab bar, or below
   *  COMPACT_BELOW – the view switch "⇄" (CLAUDE.md "Besitzer-Ansicht"). */
  collapsible?: boolean;
}

/** At least this far from the tab bar (CLAUDE.md "Besitzer-Ansicht"). */
const CAPSULE_GAP = 24;
/** Narrower windows: collapsible actions as icons from the start. */
const COMPACT_BELOW = 1400;

export function PageActionCapsule({ actions, label, path, edge = "page" }: { actions: readonly PageAction[]; /** For screen readers: the group's name */ label: string; /** Only on this page: Next keeps a left page mounted (hidden) – its portal would stay */ path: string; /** "window": right-aligned at the window's edge, as far from it as the dev button from the left (16px, left-4) – the profile. "page": the page grid's right edge. */ edge?: "page" | "window" }) {
  const pathname = usePathname();
  const geo = useTabBarGeometry();
  const [shown, setShown] = useState(false);
  const here = pathname === path;
  // Too close to the tab bar: collapsible actions as their icons (measured: the full capsule – a hidden copy – against the tab bar's right edge).
  const navRef = useRef<HTMLElement>(null);
  const fullRef = useRef<HTMLDivElement>(null);
  const [compact, setCompact] = useState(false);
  const hasCollapsible = actions.some((a) => a.collapsible);
  useEffect(() => {
    if (!geo || !hasCollapsible) return;
    const measure = () => {
      const nav = navRef.current;
      const full = fullRef.current;
      if (!nav || !full) return;
      const right = window.innerWidth - (parseFloat(getComputedStyle(nav).right) || 0);
      const fullLeft = right - full.getBoundingClientRect().width;
      setCompact(window.innerWidth < COMPACT_BELOW || fullLeft < geo.left + geo.width + CAPSULE_GAP);
    };
    const first = requestAnimationFrame(measure);
    const observer = new ResizeObserver(measure);
    if (fullRef.current) observer.observe(fullRef.current);
    window.addEventListener("resize", measure);
    return () => {
      cancelAnimationFrame(first);
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [geo, hasCollapsible, here]);
  useEffect(() => {
    // Each time the page becomes the page: start position, then two frames later it glides out; away: back to the start.
    let inner = 0;
    const outer = requestAnimationFrame(() => {
      if (!here) return setShown(false);
      inner = requestAnimationFrame(() => setShown(true));
    });
    return () => {
      cancelAnimationFrame(outer);
      cancelAnimationFrame(inner);
    };
  }, [here]);
  if (!geo || actions.length === 0 || !here) return null;
  // Exactly the tab bar's cells (CLAUDE.md "Profile luftiger"): the same words, grey → ink on hover, no hover capsule of its own.
  const item = cn(CELL, OFF);
  return createPortal(
    <>
    {/* The full capsule, hidden – only to measure how wide it would be with every label. */}
    {hasCollapsible && (
      <div ref={fullRef} aria-hidden className="pointer-events-none invisible fixed left-0 top-0 flex items-center gap-0.5 px-1.5">
        {actions.map(({ label: name, icon: Icon }) => (
          <span key={name} className={item}>
            <Icon className="size-[18px]" />
            <span className="bar-label">{name}</span>
          </span>
        ))}
      </div>
    )}
    <nav
      ref={navRef}
      aria-label={label}
      data-site-header
      data-page-actions
      // Right-aligned on the page edge (CLAUDE.md "Profile Feinschliff"): the page grid's right content edge – the same as "Open a House" in the
      // header (.page-grid: 1600px + 2 × --page-gutter, centred → the edge sits max(gutter, (100vw − 1600px) / 2) from the right); the tab
      // bar's height and vertical place, the tab bar stays centred.
      style={{ right: edge === "window" ? "1rem" : "max(var(--page-gutter), calc((100vw - 1600px) / 2))", top: geo.top, height: geo.height }}
      className={cn(
        // The tab bar's glass (the same classes as BottomTabBar from 744px), fully round.
        "header-glass glass-bar tab-bar fixed z-40 hidden items-center gap-0.5 rounded-full px-1.5 md:flex md:shadow-(--shadow-float) split:shadow-none",
        "transition-[opacity,translate] duration-250 ease-out motion-reduce:transition-none",
        // It slides in from the right.
        shown ? "translate-x-0 opacity-100" : "translate-x-3 opacity-0",
      )}
    >
      {actions.map(({ label: name, icon: Icon, href, onSelect, note, collapsible }) =>
        // Collapsed: only the icon; its name is the aria-label – the one Tooltip shows it.
        collapsible && compact && hasCollapsible ? (
          href ? (
            <Link key={name} href={href} aria-label={name} className={item}>
              <Icon aria-hidden className="size-[18px]" strokeWidth={1.75} />
            </Link>
          ) : (
            <button key={name} type="button" onClick={onSelect} aria-label={name} className={item}>
              <Icon aria-hidden className="size-[18px]" strokeWidth={1.75} />
            </button>
          )
        ) : href ? (
          <Link key={name} href={href} className={item}>
            <Icon aria-hidden className="size-[18px]" strokeWidth={1.75} />
            <span className="bar-label">{name}</span>
          </Link>
        ) : (
          <button key={name} type="button" onClick={onSelect} className={item}>
            <Icon aria-hidden className="size-[18px]" strokeWidth={1.75} />
            <span className="bar-label">{name}</span>
            {note && (
              <span aria-live="polite" className="bar-label text-muted" data-action-note>
                {note}
              </span>
            )}
          </button>
        ),
      )}
    </nav>
    </>,
    document.body,
  );
}
