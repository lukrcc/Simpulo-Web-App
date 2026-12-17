"use client";

// Explore's head on the page (CLAUDE.md "Suche in der Logo-Pille"): the search and its filters live in the logo pill's panel (from 744px the
// pill "simpulo search" opens it, ⌘K and "/" too). Left on the page:
//   phones only: a slim line "Search places, Houses…" opening the same panel as a sheet (and the ♡ beside it)
//   [Creators] [Founders] [Remote workers] [Students] [Travelers] – the people chips, one line (phones: sideways with a fading edge)
//   the active filters as removable mini chips – only when there are some
import { Search } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Suspense, useRef, type ReactNode } from "react";
import { useTaxonName } from "@/components/creator/TaxonomySteps";
import { SavedToggle } from "@/components/layout/header/SavedToggle";
import { useTabScroll } from "@/components/ui/useTabScroll";
import { PEOPLE, TAXON_ICON } from "@/lib/data/taxonomy";
import type { ExploreFilters } from "@/lib/exploreFilters";
import { openExploreSearch } from "@/lib/exploreSearchPanel";
import { cn } from "@/lib/utils";

/** The Explore view the feed shows (kept for older callers – the "All Houses" menu is gone). */
export type ShowKind = "all" | "open" | "ideas";
export const SHOW_KINDS: readonly ShowKind[] = ["all", "open", "ideas"];

// The search panel's choice (CLAUDE.md "Explore-Kopf aufgeräumt"): not chosen transparent with a fine edge, the icon a muted tint; chosen
// dark filled with white words and icon – no grey surfaces.
const CHIP = "press inline-flex h-9 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full border px-3.5 text-nav font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--focus-ring)";
const ON = "border-transparent bg-ink text-(--text-inverse)";
const OFF = "border-(--line) bg-transparent text-ink hover:border-ink/30 [&>svg]:text-muted";

export function ExploreFilterRow({ filters, update, chips, className, people = false }: { filters: ExploreFilters; update: (patch: Partial<ExploreFilters>) => void; /** The active filters as removable chips, under the people chips */ chips?: ReactNode; className?: string; /** The people chips are off on Explore (CLAUDE.md "Explore-Kopf aufgeräumt ohne Kapseln"); true shows them */ people?: boolean }) {
  const t = useTranslations("explore.searchRow");

  return (
    <div data-explore-search-row className={cn("flex flex-col gap-3", className)}>
      {/* Phones: the slim search line (from 744px the logo pill opens the panel). */}
      <div className="flex items-center gap-2 md:hidden">
        <button type="button" data-explore-search-line onClick={openExploreSearch} className="flex h-11 min-w-0 flex-1 items-center gap-2.5 rounded-full bg-(--surface) px-4 text-left text-body text-muted shadow-(--shadow-card)">
          <Search aria-hidden className="size-4 shrink-0" strokeWidth={2} />
          <span className="truncate">{filters.text ?? t("placeholder")}</span>
        </button>
        <span className="shrink-0 [&_[data-saved-toggle]]:size-10">
          {/* Route hooks under their own Suspense boundary (CLAUDE.md "Suspense für Routen-Hooks"); fallback: the same size, empty. */}
          <Suspense fallback={<span className="block size-10" />}>
            <SavedToggle />
          </Suspense>
        </span>
      </div>
      {people && <PeopleChips filters={filters} update={update} />}
      {chips && <div data-explore-chips>{chips}</div>}
    </div>
  );
}

/** The people chips (CLAUDE.md "Themes in drei Ebenen"): a tap filters, a second takes it off; several are OR. One line – narrow windows sideways. */
export function PeopleChips({ filters, update, className }: { filters: ExploreFilters; update: (patch: Partial<ExploreFilters>) => void; className?: string }) {
  const t = useTranslations("explore.searchRow");
  const taxonName = useTaxonName();
  const chipsRef = useRef<HTMLDivElement>(null);
  useTabScroll(chipsRef, filters.taxa.join(","));
  return (
      <div ref={chipsRef} role="group" aria-label={t("themes")} data-theme-chips data-bleed className={cn("tab-scroll flex flex-nowrap gap-2", className)}>
        {PEOPLE.map((key) => {
          const on = filters.taxa.includes(key);
          const Icon: LucideIcon = TAXON_ICON[key];
          return (
            <button key={key} type="button" aria-pressed={on} data-theme-chip={key} onClick={() => update({ taxa: on ? filters.taxa.filter((k) => k !== key) : [...filters.taxa, key] })} className={cn(CHIP, on ? ON : OFF)}>
              <Icon aria-hidden className="size-4" strokeWidth={1.75} />
              {taxonName(key)}
            </button>
          );
        })}
      </div>
  );
}
