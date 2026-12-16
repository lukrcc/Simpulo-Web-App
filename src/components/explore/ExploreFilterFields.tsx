"use client";

// Explore's filters (CLAUDE.md "Suche in der Logo-Pille"): the lower half of the search panel under the logo pill – When (months or flexible) ·
// For how long · Vibe · Activities (Surf … Food) · Price · Filming, on a draft the panel keeps until "Show N Houses".
import { useTranslations } from "next-intl";
import { useMonthName } from "@/components/explore/SearchFields";
import { useTaxonName } from "@/components/creator/TaxonomySteps";
import { useTodayIso } from "@/lib/birthDate";
import { FILMING, type Filming } from "@/lib/creator";
import { ACTIVITIES, TAXON_ICON, isPeople, type ActivityKey, type HouseVibeKey } from "@/lib/data/taxonomy";
import { LENGTH_KEYS, type ExploreFilters, type LengthKey } from "@/lib/exploreFilters";
import { useFormat } from "@/i18n/format";
import { cn } from "@/lib/utils";

const HOUSE_VIBES: readonly HouseVibeKey[] = ["own", "balanced", "together"];
/** Price per person, up to (EUR). */
const PRICE_STEPS = [400, 600, 800, 1200] as const;
const MONTHS = 12;

const CAP = "press inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-4 text-nav font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--focus-ring)";
const ON = "bg-ink text-(--text-inverse)";
const OFF = "bg-(--chip-bg) text-ink hover:bg-(--chip-bg-hover)";

/** The panel's own filters – what "Clear all" empties (the search text, the place and the people chips stay). */
export function panelCount(f: ExploreFilters): number {
  return (f.month ? 1 : 0) + f.lengths.length + (f.houseVibe ? 1 : 0) + f.taxa.filter((k) => !isPeople(k)).length + (f.budget ? 1 : 0) + f.filming.length;
}

/** "Clear all": the panel's filters emptied (the search text, the place and the people chips stay). */
export const clearedPanel = (f: ExploreFilters): Partial<ExploreFilters> => ({ month: null, lengths: [], houseVibe: null, taxa: f.taxa.filter(isPeople), budget: null, filming: [] });

/** The panel's filters (the search panel under the logo pill, CLAUDE.md "Suche in der Logo-Pille"): When · For how long · Vibe · Activities ·
 *  Price · Filming – on a draft the caller keeps. */
export function FilterFields({ draft, set }: { draft: ExploreFilters; set: (patch: Partial<ExploreFilters>) => void }) {
  const t = useTranslations("explore.searchRow.panel");
  const tTax = useTranslations("taxonomy");
  const tCreator = useTranslations("creator");
  const taxonName = useTaxonName();
  const monthName = useMonthName();
  const format = useFormat();
  const today = useTodayIso();
  const months = today ? Array.from({ length: MONTHS }, (_, i) => new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1 + i, 1)).toISOString().slice(0, 7)) : [];
  const toggle = <T,>(list: readonly T[], x: T) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);
  const acts = draft.taxa.filter((k): k is ActivityKey => !isPeople(k));
  const section = (title: string, body: React.ReactNode) => (
    <section className="flex flex-col gap-2.5">
      <h3 className="text-small font-semibold text-muted">{title}</h3>
      <div className="flex flex-wrap gap-2">{body}</div>
    </section>
  );
  return (
    <div data-explore-filters-panel className="flex flex-col gap-5">
      {section(
        t("when"),
        <>
          <button type="button" aria-pressed={!draft.month} onClick={() => set({ month: null })} className={cn(CAP, !draft.month ? ON : OFF)}>
            {t("flexible")}
          </button>
          {months.map((m) => (
            <button key={m} type="button" aria-pressed={draft.month === m} onClick={() => set({ month: draft.month === m ? null : m })} className={cn(CAP, draft.month === m ? ON : OFF)}>
              {monthName(m, true)}
            </button>
          ))}
        </>,
      )}
      {section(
        t("length"),
        LENGTH_KEYS.map((k: LengthKey) => (
          <button key={k} type="button" aria-pressed={draft.lengths.includes(k)} onClick={() => set({ lengths: toggle(draft.lengths, k) })} className={cn(CAP, draft.lengths.includes(k) ? ON : OFF)}>
            {t(`lengths.${k as "weekend" | "weeks" | "long"}`)}
          </button>
        )),
      )}
      {section(
        t("vibe"),
        HOUSE_VIBES.map((k) => (
          <button key={k} type="button" aria-pressed={draft.houseVibe === k} onClick={() => set({ houseVibe: draft.houseVibe === k ? null : k })} className={cn(CAP, draft.houseVibe === k ? ON : OFF)}>
            {tTax(`vibes.${k}`)}
          </button>
        )),
      )}
      {section(
        t("activities"),
        ACTIVITIES.map((k) => {
          const on = acts.includes(k);
          const Icon = TAXON_ICON[k];
          return (
            <button key={k} type="button" aria-pressed={on} data-filter-activity={k} onClick={() => set({ taxa: toggle(draft.taxa, k) })} className={cn(CAP, on ? ON : OFF)}>
              <Icon aria-hidden className="size-4" strokeWidth={1.75} />
              {taxonName(k)}
            </button>
          );
        }),
      )}
      {section(
        t("price"),
        PRICE_STEPS.map((max) => {
          const on = draft.budget?.min === 0 && draft.budget.max === max;
          return (
            <button key={max} type="button" aria-pressed={on} onClick={() => set({ budget: on ? null : { min: 0, max } })} className={cn(CAP, on ? ON : OFF)}>
              {t("upTo", { price: format.price(max, "EUR") })}
            </button>
          );
        }),
      )}
      {section(
        t("filming"),
        FILMING.map((k: Filming) => (
          <button key={k} type="button" aria-pressed={draft.filming.includes(k)} onClick={() => set({ filming: toggle(draft.filming, k) })} className={cn(CAP, draft.filming.includes(k) ? ON : OFF)}>
            {tCreator(`filming.${k}.name`)}
          </button>
        )),
      )}
    </div>
  );
}
