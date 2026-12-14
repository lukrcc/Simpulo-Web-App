"use client";

// Explore's filter row (CLAUDE.md "Explore – Filterleiste"): under the greeting and "X people are planning …", over the Spotlight. Left All ·
// Open · Ideas as ONE segment in the top bar's glass (chosen: graphite with white words), then the quick filters (config/explore.ts
// QUICK_FILTERS) as neutral capsules, right "Filters" with its icon and the number of active filters – it opens the feed's filter panel.
// One line, never wrapping: too narrow, it scrolls sideways.
import { SlidersHorizontal } from "lucide-react";
import { useTranslations } from "next-intl";
import { QUICK_FILTERS, type QuickFilter } from "@/config/explore";
import { useTodayIso } from "@/lib/birthDate";
import { placeByName } from "@/lib/data/places";
import { requestFeedFilters } from "@/lib/exploreBridge";
import { activeCount, type ExploreFilters } from "@/lib/exploreFilters";
import { cn } from "@/lib/utils";

export type ShowKind = "all" | "open" | "ideas";
export const SHOW_KINDS: readonly ShowKind[] = ["all", "open", "ideas"];

const HEIGHT = "h-9";
const CHIP = cn(HEIGHT, "press inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 text-nav font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--focus-ring)");
const ON = "bg-ink text-(--text-inverse)";
const OFF = "bg-(--chip-bg) text-ink hover:bg-(--chip-bg-hover)";

export function ExploreFilterRow({ filters, update, show, setShow, className }: { filters: ExploreFilters; update: (patch: Partial<ExploreFilters>) => void; show: ShowKind; setShow: (s: ShowKind) => void; className?: string }) {
  const t = useTranslations("explore");
  const today = useTodayIso();
  const month = today?.slice(0, 7) ?? null;
  const n = activeCount(filters);

  const quick = (q: QuickFilter) => {
    if (q.kind === "thisMonth") return { label: t("quickFilters.thisMonth"), on: month !== null && filters.month === month, toggle: () => month && update({ month: filters.month === month ? null : month }) };
    if (q.kind === "work") {
      const on = filters.work.includes(q.work);
      return { label: t(`quickFilters.${q.key}` as "quickFilters.fastWifi"), on, toggle: () => update({ work: on ? filters.work.filter((w) => w !== q.work) : [...filters.work, q.work] }) };
    }
    if (q.kind === "spots") {
      const on = filters.spots === q.min;
      return { label: t(`quickFilters.${q.key}` as "quickFilters.freeSpots"), on, toggle: () => update({ spots: on ? null : q.min }) };
    }
    const id = placeByName(q.place)?.id ?? null;
    const on = id !== null && filters.place === id;
    return { label: q.place, on, toggle: () => id && update({ place: on ? null : id }) };
  };

  return (
    <div data-explore-filter-row className={cn("no-scrollbar flex flex-nowrap items-center gap-2 overflow-x-auto py-1", className)}>
      {/* All · Open · Ideas: one segment in the top bar's glass. */}
      <div role="group" aria-label={t("kindFilter.label")} className={cn("flex shrink-0 items-center gap-0.5 rounded-full bg-(--chip-bg) p-0.5", HEIGHT)}>
        {SHOW_KINDS.map((key) => (
          <button key={key} type="button" aria-pressed={show === key} onClick={() => setShow(key)} className={cn(CHIP, "h-8 px-3.5", show === key ? ON : "text-ink hover:bg-(--chip-bg-hover)")}>
            {t(`kindFilter.${key}`)}
          </button>
        ))}
      </div>
      <div role="group" aria-label={t("quickFilters.label")} className="flex shrink-0 items-center gap-2">
        {QUICK_FILTERS.map((q) => {
          const c = quick(q);
          return (
            <button key={q.key} type="button" aria-pressed={c.on} onClick={c.toggle} className={cn(CHIP, c.on ? ON : OFF)}>
              {c.label}
            </button>
          );
        })}
      </div>
      <button type="button" onClick={() => requestFeedFilters()} aria-label={n > 0 ? t("quickFilters.filtersCount", { count: n }) : t("quickFilters.filters")} className={cn(CHIP, OFF, "ml-auto")}>
        <SlidersHorizontal aria-hidden className="size-4" strokeWidth={1.75} />
        {t("quickFilters.filters")}
        {n > 0 && <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-ink px-1.5 text-badge font-semibold tabular-nums text-(--text-inverse)">{n}</span>}
      </button>
    </div>
  );
}
