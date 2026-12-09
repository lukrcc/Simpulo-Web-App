"use client";

// Each Explore view's own tools (CLAUDE.md "Explore: Navigation und Werkzeuge getrennt"): under the view's heading one row – the search as a
// filled capsule field (a fine graphite focus ring) and the button "Filters" ("Filters · N" with active filters). The placeholder fits the
// view. Themes: the themes as capsules above it – the view's choice.
import { Search, SlidersHorizontal } from "lucide-react";
import { useTranslations } from "next-intl";
import type { Ref } from "react";
import type { ExploreView } from "@/components/layout/header/HeaderCenter";
import { PanelCapsule } from "@/components/ui/PanelCapsule";
import { cn } from "@/lib/utils";

/** The search field: a filled capsule, no border; focus a fine graphite ring (the same in the Places view). */
export const VIEW_SEARCH_FIELD =
  "h-11 w-full rounded-full bg-(--chip-bg) pl-11 pr-4 text-body text-ink placeholder:text-muted outline-none transition-shadow focus:ring-[1.5px] focus:ring-(--text)";

export function ViewSearchRow({ view, value, onChange, count, open, onFilters, filtersRef }: { view: ExploreView; value: string; onChange: (value: string) => void; /** Active filters of this view */ count: number; open: boolean; onFilters: () => void; filtersRef?: Ref<HTMLSpanElement> }) {
  const t = useTranslations("explore.viewTools");
  return (
    <div className="flex items-center gap-3">
      <label className="relative min-w-0 flex-1 md:max-w-[480px]">
        <span className="sr-only">{t(`placeholder.${view}`)}</span>
        <Search aria-hidden className="pointer-events-none absolute left-4 top-1/2 size-4.5 -translate-y-1/2 text-muted" strokeWidth={2} />
        <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={t(`placeholder.${view}`)} className={VIEW_SEARCH_FIELD} />
      </label>
      <span ref={filtersRef} className="contents">
        <PanelCapsule on={count > 0} aria-expanded={open} aria-haspopup="dialog" onClick={onFilters} className="h-11! shrink-0">
          <SlidersHorizontal aria-hidden className="size-4" strokeWidth={2} />
          {count > 0 ? t("filtersCount", { count }) : t("filters")}
        </PanelCapsule>
      </span>
    </div>
  );
}

/** Themes view: the themes as capsules – one at a time; again on the chosen one lets go. */
export function ThemePicker({ options, value, onPick }: { options: readonly { value: string; label: string }[]; value: string | null; onPick: (vibe: string | null) => void }) {
  const t = useTranslations("explore.viewTools");
  return (
    <div role="group" aria-label={t("themes")} className={cn("flex flex-wrap gap-2")}>
      {options.map((o) => (
        <PanelCapsule key={o.value} on={value === o.value} aria-pressed={value === o.value} onClick={() => onPick(value === o.value ? null : o.value)}>
          {o.label}
        </PanelCapsule>
      ))}
    </div>
  );
}
