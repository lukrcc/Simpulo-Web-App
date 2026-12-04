"use client";

// A page's own actions (CLAUDE.md "PageActionCapsule", "Profile Feinschliff"): a second glass capsule – exactly the tab bar's glass and
// height, at the tab bar's height but right-aligned on the page edge; the tab bar keeps its place (centred, never moved). Reusable: a page passes its items (Profile: Edit · Settings). It slides out
// in from the right when the page opens (250ms, opacity + translateX) and is gone when the page is left; "Reduce motion": at once.
// From 744px (phones: the tab bar spans the width – the page shows its actions itself).
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import { useEffect, useState } from "react";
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
}

export function PageActionCapsule({ actions, label, path, edge = "page" }: { actions: readonly PageAction[]; /** For screen readers: the group's name */ label: string; /** Only on this page: Next keeps a left page mounted (hidden) – its portal would stay */ path: string; /** "window": right-aligned at the window's edge, as far from it as the dev button from the left (16px, left-4) – the profile. "page": the page grid's right edge. */ edge?: "page" | "window" }) {
  const pathname = usePathname();
  const geo = useTabBarGeometry();
  const [shown, setShown] = useState(false);
  const here = pathname === path;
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
    <nav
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
      {actions.map(({ label: name, icon: Icon, href, onSelect, note }) =>
        href ? (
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
    </nav>,
    document.body,
  );
}
