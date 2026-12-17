"use client";

// Explore's one search panel (CLAUDE.md "Suche in der Logo-Pille"): from 744px anchored under the logo pill (MenuLayer), on phones a sheet
// from below. On top the field (autofocus); without typing at once Recent searches (3, this browser), Popular places and a few Houses; typing
// filters them live into Places / Houses – ↑ ↓ Enter, Esc closes. A place filters Explore, a House opens; Enter without a pick searches the
// text. Under it the filters (ExploreFilterFields) on a draft – "Clear all" and "Show N Houses".
import { Clock, MapPin, Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState, type RefObject } from "react";
import { Button } from "@/components/ui/ActionButton";
import { Img } from "@/components/ui/Img";
import { MenuLayer } from "@/components/ui/MenuLayer";
import { clearedPanel, FilterFields } from "@/components/explore/ExploreFilterFields";
import { ALL_PLACES, placeById } from "@/lib/data/places";
import { activeCount, type ExploreFilters } from "@/lib/exploreFilters";
import { isPeople } from "@/lib/data/taxonomy";
import { closeExploreSearch, readRecent, rememberSearch, useExploreSearchOpen, type RecentSearch } from "@/lib/exploreSearchPanel";
import { startHref } from "@/lib/startSuggested";
import { findUser, useStore } from "@/lib/store";
import type { Stay } from "@/lib/types";
import { cn, housePhotos } from "@/lib/utils";

/** How many suggestions a group shows. */
const PER_GROUP = 4;
const POPULAR = 5;
const OPTION = "flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-left text-body text-ink transition-colors duration-150 hover:bg-ink/5";

type Item = { key: string; group: "recent" | "places" | "houses"; label: string; sub?: string; photo?: string; icon?: "clock" | "pin"; pick: () => void };

export function ExploreSearchPanel({ filters, update, count, stays }: { filters: ExploreFilters; update: (patch: Partial<ExploreFilters>) => void; count: (f: ExploreFilters) => number; stays: readonly Stay[] }) {
  const t = useTranslations("explore.searchRow");
  const tp = useTranslations("explore.searchRow.panel");
  const router = useRouter();
  const store = useStore();
  const open = useExploreSearchOpen();
  // Anchored under the logo pill (it lives in the top bar – read when the panel places itself).
  const anchor = useMemo<RefObject<HTMLElement | null>>(() => ({ get current() { return typeof document === "undefined" ? null : document.querySelector<HTMLElement>("[data-logo-home]"); } }), []);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [draft, setDraft] = useState(filters);
  const [recent, setRecent] = useState<RecentSearch[]>([]);
  // Opening: the draft from what's on, the field empty, the recent searches read (never in the first render – this browser's).
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setDraft(filters);
      setQuery("");
      setActive(0);
    }
  }
  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => setRecent(readRecent()));
    return () => cancelAnimationFrame(frame);
  }, [open]);

  const close = () => closeExploreSearch();
  const pickPlace = (id: string, label: string) => {
    rememberSearch({ kind: "place", id, label });
    update({ place: id, text: null });
    close();
  };
  const openHouse = (s: Stay) => {
    close();
    // A Suggested House has no page of its own (CLAUDE.md "Suggested Houses haben keine eigene Seite").
    router.push(s.isExample ? startHref(s) : `/house/${s.slug}`);
  };
  const searchText = (text: string) => {
    if (!text.trim()) return;
    rememberSearch({ kind: "text", text: text.trim() });
    update({ text: text.trim(), place: null });
    close();
  };

  const q = query.trim().toLowerCase();
  // Popular places: the cities with the most Houses.
  const popular = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of stays) counts.set(s.location.city, (counts.get(s.location.city) ?? 0) + 1);
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .flatMap(([city]) => ALL_PLACES.find((p) => p.name.split(",")[0].trim().toLowerCase() === city.toLowerCase()) ?? [])
      .slice(0, POPULAR);
  }, [stays]);
  const houseItem = (s: Stay): Item => ({ key: `h-${s.id}`, group: "houses", label: s.title, sub: s.location.city, photo: housePhotos(s, findUser(store, s.hostId))[0], pick: () => openHouse(s) });
  const items: Item[] = q
    ? [
        ...ALL_PLACES.filter((p) => !p.id.startsWith("world:") && p.name.toLowerCase().includes(q))
          .slice(0, PER_GROUP)
          .map((p): Item => ({ key: `p-${p.id}`, group: "places", label: p.name.split(",")[0], sub: p.name.split(",").slice(1).join(",").trim(), icon: "pin", pick: () => pickPlace(p.id, p.name.split(",")[0]) })),
        ...stays.filter((s) => s.title.toLowerCase().includes(q) || s.location.city.toLowerCase().includes(q)).slice(0, PER_GROUP).map(houseItem),
      ]
    : [
        ...recent.map((r): Item => (r.kind === "place" ? { key: `r-p-${r.id}`, group: "recent", label: r.label, icon: "clock", pick: () => pickPlace(r.id, r.label) } : { key: `r-t-${r.text}`, group: "recent", label: r.text, icon: "clock", pick: () => searchText(r.text) })),
        ...popular.map((p): Item => ({ key: `pp-${p.id}`, group: "places", label: p.name.split(",")[0], sub: p.name.split(",").slice(1).join(",").trim(), icon: "pin", pick: () => pickPlace(p.id, p.name.split(",")[0]) })),
        ...stays.filter((s) => !s.isExample).slice(0, 3).map(houseItem),
      ];
  const groups: { key: Item["group"]; title: string }[] = [
    { key: "recent", title: t("recent") },
    { key: "places", title: q ? t("places") : t("popularPlaces") },
    { key: "houses", title: t("houses") },
  ];
  const n = count(draft);
  const activeN = activeCount({ ...draft, text: null, place: null, taxa: draft.taxa.filter((k) => !isPeople(k)) });
  const place = placeById(filters.place);

  return (
    <MenuLayer open={open} onClose={close} anchor={anchor} align="start" width={560} label={t("searchTitle")} tone="light" panelClassName="flex max-h-[min(80svh,720px)] flex-col overflow-hidden rounded-(--card-radius) bg-(--surface) shadow-(--shadow-md)">
      <div data-explore-search-panel className="flex min-h-0 flex-col">
        <div className="p-3 pb-2">
          <label className="flex h-11 items-center gap-2.5 rounded-full bg-(--fill) px-4 focus-within:ring-[1.5px] focus-within:ring-ink">
            <Search aria-hidden className="size-4 shrink-0 text-muted" strokeWidth={2} />
            <input
              autoFocus
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setActive((i) => Math.min(items.length - 1, i + 1));
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setActive((i) => Math.max(0, i - 1));
                } else if (e.key === "Enter") {
                  e.preventDefault();
                  if (q && items[active]) items[active].pick();
                  else if (q) searchText(query);
                } else if (e.key === "Escape") {
                  e.preventDefault();
                  if (query) setQuery("");
                  else close();
                }
              }}
              placeholder={t("placeholder")}
              aria-label={t("placeholder")}
              role="combobox"
              aria-controls="explore-search-list"
              aria-expanded
              aria-autocomplete="list"
              className="h-full min-w-0 flex-1 bg-transparent text-body text-ink outline-none placeholder:text-muted"
            />
          </label>
          {place && !q && <p className="mt-2 px-2 text-small text-muted">{t("currentPlace", { place: place.name.split(",")[0] })}</p>}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
          <div id="explore-search-list" role="listbox" aria-label={t("searchTitle")}>
            {q && items.length === 0 && (
              <button type="button" onClick={() => searchText(query)} className={OPTION}>
                <Search aria-hidden className="size-4 text-muted" />
                {t("searchFor", { text: query.trim() })}
              </button>
            )}
            {groups.map((g) => {
              const list = items.filter((i) => i.group === g.key);
              if (list.length === 0) return null;
              return (
                <div key={g.key} className="py-1">
                  <p className="px-3 pb-1 pt-2 text-small font-semibold text-muted">{g.title}</p>
                  {list.map((it) => (
                    <button key={it.key} type="button" role="option" aria-selected={items[active] === it} onMouseEnter={() => setActive(items.indexOf(it))} onClick={it.pick} className={cn(OPTION, items[active] === it && "bg-ink/5")}>
                      <span className="relative grid size-9 shrink-0 place-items-center overflow-hidden rounded-xl bg-(--fill) text-muted">
                        {it.photo ? <Img src={it.photo} alt="" fill sizes="36px" className="object-cover" /> : it.icon === "clock" ? <Clock aria-hidden className="size-4" /> : <MapPin aria-hidden className="size-4" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{it.label}</span>
                        {it.sub && <span className="block truncate text-small text-muted">{it.sub}</span>}
                      </span>
                    </button>
                  ))}
                </div>
              );
            })}
          </div>
          <div className="mt-4">
            <FilterFields draft={draft} set={(patch) => setDraft((d) => ({ ...d, ...patch }))} />
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 bg-(--surface) px-4 py-3 shadow-(--shadow-sm)">
          <span className="flex min-w-0 items-baseline gap-3">
            <button type="button" data-filters-clear onClick={() => setDraft((d) => ({ ...d, ...clearedPanel(d) }))} className="text-body font-semibold text-ink underline underline-offset-4">
              {tp("clearAll")}
            </button>
            {/* The active filters' count lives here (the pill only shows a dot – CLAUDE.md "Logo-Pille überall gleich"). */}
            {activeN > 0 && <span data-search-panel-count className="text-small text-muted">{tp("activeFilters", { count: activeN })}</span>}
          </span>
          <Button
            data-filters-show
            disabled={n === 0}
            onClick={() => {
              update({ month: draft.month, lengths: draft.lengths, houseVibe: draft.houseVibe, taxa: draft.taxa, budget: draft.budget, filming: draft.filming });
              close();
            }}
          >
            {tp("show", { count: n })}
          </Button>
        </div>
      </div>
    </MenuLayer>
  );
}
