"use client";

// The page's view switch (CLAUDE.md "Drei Ebenen": tab bar = area, top bar = actions, this = the view inside an area): capsules side by side
// right under the page's first heading, the active one filled (graphite with white words; dark mode inverted), the others plain. From 744px –
// phones keep their own navigation. Links switch routes client-side (no reload); buttons act in place (People's sections).
import Link from "next/link";
import { cn } from "@/lib/utils";

export type ViewTab = { key: string; label: string; href?: string; onSelect?: () => void };

const CAP = "inline-flex h-9 items-center justify-center whitespace-nowrap rounded-full px-4 text-nav font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--focus-ring)";
const ON = "bg-ink text-(--text-inverse)";
const OFF = "bg-(--chip-bg) text-ink hover:bg-(--chip-bg-hover)";

export function ViewTabs({ tabs, active, label, className, phones = false }: { tabs: readonly ViewTab[]; active: string | null; label: string; className?: string; /** Also on phones (a filter in the page, not a navigation) – wrapping */ phones?: boolean }) {
  return (
    <div role="group" aria-label={label} data-view-tabs className={cn("pointer-events-auto flex gap-2", phones ? "flex-wrap" : "flex-nowrap max-md:hidden", className)}>
      {tabs.map((tab) => {
        const on = tab.key === active;
        const cls = cn(CAP, "press", on ? ON : OFF);
        return tab.href ? (
          <Link key={tab.key} href={tab.href} aria-current={on ? "page" : undefined} className={cls}>
            {tab.label}
          </Link>
        ) : (
          <button key={tab.key} type="button" aria-pressed={on} onClick={tab.onSelect} className={cls}>
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
