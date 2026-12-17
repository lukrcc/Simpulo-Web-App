"use client";

// Explore's one search panel (CLAUDE.md "Filter-Panel in der Notch"): from 1024px with the hanging bar, the notch itself is the panel – the
// same surface (TopBar) grows down, its navigation row stays on top, then a fine line, two columns and a fixed foot. Left WHERE: a full
// rounded field "Where to?" (autofocus), under it Your searches · Popular places · Your people are going · Houses, filtered live while typing;
// right WHEN · FOR HOW LONG · VIBE · ACTIVITIES · PRICE (· FILMING with Creators) – only the columns scroll. Foot "Clear all" · "Show N Houses
// & ideas". A veil UNDER the notch (never over it), a click on it closes. Phones (and without a notch) a sheet from below with the accordion.
// Closing: ✕, Esc, the veil, the magnifier pill again, a House picked, "Show N", leaving Explore.
import { Check, ChevronDown, MapPin, Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useTaxonName } from "@/components/creator/TaxonomySteps";
import { BUDGET, BudgetRange } from "@/components/explore/ExploreSearch";
import { useMonthName } from "@/components/explore/SearchFields";
import { Img } from "@/components/ui/Img";
import { MobileSheet } from "@/components/ui/MobileSheet";
import { lockScroll } from "@/components/ui/ModalOverlay";
import { useFormat } from "@/i18n/format";
import { useTodayIso } from "@/lib/birthDate";
import { ACTIVITIES, TAXON_ICON, isPeople, type ActivityKey, type HouseVibeKey } from "@/lib/data/taxonomy";
import { ALL_PLACES, placeById } from "@/lib/data/places";
import { activeCount, LENGTH_KEYS, type ExploreFilters, type LengthKey } from "@/lib/exploreFilters";
import { closeExploreSearch, rememberSearch, useExploreSearchOpen } from "@/lib/exploreSearchPanel";
import { startHref } from "@/lib/startSuggested";
import { findUser, getCrew, useStore } from "@/lib/store";
import { activeInForOf, inForPlaceName } from "@/lib/inFor";
import { useFindSearches } from "@/lib/findSearches";
import { useYourPeople } from "@/lib/useYourPeople";
import type { Stay } from "@/lib/types";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { MEDIA } from "@/config/breakpoints";
import { useDevSetting } from "@/lib/devSettings";
import { registerNotchPanel, useNotchPanelSlot } from "@/lib/headerSlot";
import { cn, firstName, housePhotos } from "@/lib/utils";

/** Typing: up to 6 per group; without typing 3 popular places and 3 Houses. */
const PER_GROUP = 6;
const IDLE = 3;
const HOUSE_VIBES: readonly HouseVibeKey[] = ["own", "balanced", "together"];
const MONTHS = 12;
type Section = "where" | "when" | "length" | "vibe" | "activities" | "price" | "filming";
type Item = { key: string; group: "searches" | "places" | "people" | "houses"; label: string; sub?: string; photo?: string; placeId?: string; /** A person: the photo round (a House's photo too, but a person is never a pin) */ round?: boolean; pick: () => void };

/** The place of a House's city (the first part of a place's name). */
const placeOfCity = (city: string) => ALL_PLACES.find((p) => p.name.split(",")[0].trim().toLowerCase() === city.toLowerCase()) ?? null;

/** Not chosen: transparent with a fine edge · chosen: dark filled, white words (no grey filled capsules). */
const OPT = "press inline-flex items-center justify-center gap-2 rounded-full border px-4 text-nav font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--focus-ring)";
const OPT_OFF = "border-(--line) bg-transparent text-ink hover:border-ink/30";
const OPT_ON = "border-(--opt-on-edge,transparent) bg-(--opt-on-bg,var(--text)) text-(--opt-on-text,var(--text-inverse))";

export function ExploreSearchPanel({ filters, update, count, stays }: { filters: ExploreFilters; update: (patch: Partial<ExploreFilters>) => void; count: (f: ExploreFilters) => { houses: number; ideas: number }; stays: readonly Stay[] }) {
  const t = useTranslations("explore.searchRow");
  const tp = useTranslations("explore.searchRow.panel");
  const router = useRouter();
  const store = useStore();
  const open = useExploreSearchOpen();
  // The notch's panel (from 1024px with the hanging bar); everywhere else the sheet from below.
  const slot = useNotchPanelSlot();
  const belowLg = useMediaQuery(MEDIA.belowLg);
  const notch = useDevSetting("navStyle") === "notch" && !belowLg && slot !== null;
  const phone = !notch;
  const whereRef = useRef<HTMLInputElement>(null);
  const monthName = useMonthName();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const [draft, setDraft] = useState(filters);
  // Phones' accordion: one section open, or none (a second tap on the open row closes it).
  const [section, setSection] = useState<Section | null>("where");
  // Opening: the draft from what's on (a single month from a link joins the grid), the field empty, Where open.
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setDraft(filters.month && filters.months.length === 0 ? { ...filters, months: [filters.month], month: null } : filters);
      setQuery("");
      setActive(0);
      setSection("where");
    }
  }

  // Closing gives the focus back to what opened it: the pill (from 744px) or the phones' search line.
  const close = () => {
    closeExploreSearch();
    requestAnimationFrame(() => document.querySelector<HTMLElement>(phone ? "[data-explore-search-line]" : "[data-logo-home]")?.focus());
  };
  // The notch's field takes the focus once the panel is open (it is always mounted there – autoFocus would fire only once).
  useEffect(() => {
    if (!open || !notch) return;
    const id = window.setTimeout(() => whereRef.current?.focus(), 120);
    return () => window.clearTimeout(id);
  }, [open, notch]);
  // While open: Esc closes (from the field too), the page doesn't scroll.
  useEffect(() => {
    if (!open) return;
    const unlock = lockScroll();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      closeExploreSearch();
      requestAnimationFrame(() => document.querySelector<HTMLElement>("[data-logo-home], [data-explore-search-line]")?.focus());
    };
    window.addEventListener("keydown", onKey);
    return () => {
      unlock();
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // A place (or a saved search, or a person) is a choice, not a jump: it goes into the draft – a chip in the field – the panel stays open
  // and "Show N Houses" counts live. Only a House opens directly.
  const pickPlace = (id: string, label: string, months?: readonly string[]) => {
    rememberSearch({ kind: "place", id, label });
    setDraft((d) => ({ ...d, place: id, text: null, ...(months ? { months: [...months], month: null } : {}) }));
    setQuery("");
    setActive(0);
  };
  const openHouse = (s: Stay) => {
    close();
    // A Suggested House has no page of its own (CLAUDE.md "Suggested Houses haben keine eigene Seite").
    router.push(s.isExample ? startHref(s) : `/house/${s.slug}`);
  };
  const searchText = (text: string) => {
    if (!text.trim()) return;
    rememberSearch({ kind: "text", text: text.trim() });
    setDraft((d) => ({ ...d, text: text.trim(), place: null }));
    setQuery("");
  };

  const q = query.trim().toLowerCase();
  const popular = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of stays) counts.set(s.location.city, (counts.get(s.location.city) ?? 0) + 1);
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .flatMap(([city]) => ALL_PLACES.find((p) => p.name.split(",")[0].trim().toLowerCase() === city.toLowerCase()) ?? [])
      .slice(0, IDLE);
  }, [stays]);
  const placeItem = (p: (typeof ALL_PLACES)[number]): Item => ({ key: `p-${p.id}`, group: "places", placeId: p.id, label: p.name.split(",")[0], sub: p.name.split(",").slice(1).join(",").trim(), pick: () => pickPlace(p.id, p.name.split(",")[0]) });
  const houseItem = (s: Stay): Item => ({ key: `h-${s.id}`, group: "houses", label: s.title, sub: s.location.city, photo: housePhotos(s, findUser(store, s.hostId))[0], pick: () => openHouse(s) });
  // Without typing: your saved searches (Find people) and where your people are going, before the popular places and Houses. Nothing twice:
  // a place already in "Your searches" leaves "Popular places", a House only once.
  const me = store.currentUserId;
  const saved = useFindSearches(me);
  const people = useYourPeople();
  const today = useTodayIso();
  const searchItems: Item[] = saved
    .filter((x) => x.location.placeIds.length > 0)
    .slice(0, IDLE)
    .map((x) => ({ key: `s-${x.id}`, group: "searches", placeId: x.location.placeIds[0], label: x.location.labels.map((l) => l.split(",")[0]).join(" · "), pick: () => pickPlace(x.location.placeIds[0], x.location.labels[0].split(",")[0]) }));
  // "Your people are going": a person – their avatar and "{Name} → {Place} · {Month}" – from their "I'm in for", else their next House.
  const goingItems: Item[] = useMemo(() => {
    if (!today || people.length === 0) return [];
    const thisMonth = today.slice(0, 7);
    const out: Item[] = [];
    for (const p of people) {
      const signal = activeInForOf(store.inFor, p.user.id, today)[0];
      let placeId: string | null = null;
      let label = "";
      let month: string | null = null;
      if (signal) {
        placeId = signal.placeId;
        label = inForPlaceName(signal);
        month = signal.monthFrom < thisMonth ? thisMonth : signal.monthFrom;
      } else {
        const next = stays.find((s) => !s.isExample && s.startDate >= today && (s.hostId === p.user.id || getCrew(store, s).some((u) => u.id === p.user.id)));
        const place = next && placeOfCity(next.location.city);
        if (next && place) {
          placeId = place.id;
          label = next.location.city;
          month = next.startDate.slice(0, 7);
        }
      }
      if (!placeId || !month) continue;
      const id = placeId;
      const m = month;
      out.push({ key: `g-${p.user.id}`, group: "people", placeId: id, label: `${firstName(p.user)} → ${label} · ${monthName(m, "bare")}`, photo: p.user.photos[0], round: true, pick: () => pickPlace(id, label, [m]) });
      if (out.length >= IDLE) break;
    }
    return out;
  }, [today, people, store, stays]); // eslint-disable-line react-hooks/exhaustive-deps
  const items: Item[] = q
    ? [
        ...ALL_PLACES.filter((p) => !p.id.startsWith("world:") && p.name.toLowerCase().includes(q)).slice(0, PER_GROUP).map(placeItem),
        ...stays.filter((s) => s.title.toLowerCase().includes(q) || s.location.city.toLowerCase().includes(q)).slice(0, PER_GROUP).map(houseItem),
      ]
    : (() => {
        const seenPlaces = new Set(searchItems.map((i) => i.placeId));
        const popularItems = popular.filter((p) => !seenPlaces.has(p.id)).map(placeItem);
        const seenHouses = new Set<string>();
        const houses = stays.filter((s) => !s.isExample && !seenHouses.has(s.id) && seenHouses.add(s.id)).slice(0, IDLE).map(houseItem);
        return [...searchItems, ...popularItems, ...goingItems, ...houses];
      })();

  const n = count(draft);
  const chosenPlace = placeById(draft.place);
  const activeN = activeCount({ ...draft, text: null, place: null, taxa: draft.taxa.filter((k) => !isPeople(k)) });
  const set = (patch: Partial<ExploreFilters>) => setDraft((d) => ({ ...d, ...patch }));
  const clearAll = () => set({ place: null, text: null, month: null, months: [], lengths: [], houseVibe: null, taxa: draft.taxa.filter(isPeople), budget: null, filming: [] });
  // "Show N Houses": the draft becomes the URL – the results page (CLAUDE.md "Suche – Auswahl statt Sprung").
  const show = () => {
    update({ place: draft.place, text: draft.text, month: null, months: draft.months, lengths: draft.lengths, houseVibe: draft.houseVibe, taxa: draft.taxa, budget: draft.budget, filming: draft.filming });
    close();
  };

  // The field: in the sheet a 40px line; in the notch's WHERE column the full rounded field "Where to?", as high as the notch's pieces.
  const fieldOf = (big: boolean) => (
    <label data-search-field className={cn("flex min-w-0 items-center gap-2 rounded-full border border-(--line) bg-transparent focus-within:border-ink/40", big ? "h-14 w-full pl-5 pr-4" : "h-10 flex-1 px-3.5")}>
      <Search aria-hidden className={cn("shrink-0 text-muted", big ? "size-5" : "size-4")} strokeWidth={2} />
      {/* The chosen place (or text) as a chip in the field, ✕ takes it out. */}
      {(chosenPlace || draft.text) && (
        <span data-search-chip className="inline-flex h-7 max-w-[50%] shrink-0 items-center gap-1 rounded-full border border-(--opt-on-edge,transparent) bg-(--opt-on-bg,var(--fill)) pl-3 pr-1 text-small font-semibold text-(--opt-on-text,var(--text))">
          <span className="truncate">{chosenPlace ? chosenPlace.name.split(",")[0] : draft.text}</span>
          <button type="button" data-no-tooltip aria-label={tp("removeChip")} onClick={() => set({ place: null, text: null })} className="grid size-5 shrink-0 place-items-center rounded-full hover:bg-black/10">
            <X aria-hidden className="search-keep size-3" strokeWidth={2.5} />
          </button>
        </span>
      )}
      <input
        ref={big ? whereRef : undefined}
        autoFocus={!big}
        type="search"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          // Typing opens Where with the live hits.
          if (e.target.value.trim()) setSection("where");
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((i) => Math.min(items.length - 1, i + 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((i) => Math.max(0, i - 1));
          } else if (e.key === "Backspace" && !query && (draft.place || draft.text)) {
            set({ place: null, text: null });
          } else if (e.key === "Enter") {
            e.preventDefault();
            if (q && items[active]) items[active].pick();
            else if (q) searchText(query);
          }
        }}
        placeholder={chosenPlace || draft.text ? "" : big ? tp("whereTo") : t("placeholder")}
        aria-label={big ? tp("whereTo") : t("placeholder")}
        role="combobox"
        aria-controls="explore-search-list"
        aria-expanded
        aria-autocomplete="list"
        className={cn("h-full min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-muted", big ? "text-body-lg" : "text-body")}
      />
    </label>
  );
  const field = fieldOf(false);
  const sectionProps = { draft, set, filters: draft, q, query, items, active, setActive, searchText };
  const foot = (
    <div data-explore-search-foot className="flex shrink-0 items-center justify-between gap-3 px-5 py-3 max-md:sticky max-md:bottom-0 max-md:bg-(--surface) md:border-t md:border-(--search-divider,var(--line))">
      <span className="flex min-w-0 items-baseline gap-3">
        <button type="button" data-filters-clear onClick={clearAll} className="text-body font-semibold text-ink underline underline-offset-4">
          {tp("clearAll")}
        </button>
        {activeN > 0 && <span data-search-panel-count className="text-small text-muted">{tp("activeFilters", { count: activeN })}</span>}
      </span>
      <button type="button" data-filters-show disabled={n.houses + n.ideas === 0} onClick={show} className="press inline-flex h-11 shrink-0 items-center rounded-full bg-ink px-5 text-body font-semibold text-(--text-inverse) disabled:opacity-40 md:bg-(--brand-action-fill) md:text-white">
        {n.ideas > 0 ? tp("showBoth", { count: n.houses + n.ideas }) : tp("show", { count: n.houses })}
      </button>
    </div>
  );

  if (!notch)
    return (
      <MobileSheet open={open} onClose={close} label={t("searchTitle")} tone="light">
        <div data-explore-search-panel className="flex flex-col">
          <div className="px-4 pb-3 pt-1">{field}</div>
          <div className="px-3 pb-3">
            <Accordion section={section} setSection={setSection} {...sectionProps} />
          </div>
          {foot}
        </div>
      </MobileSheet>
    );
  return (
    <NotchPanel slot={slot} open={open} onClose={close} closeLabel={t("closeSearch")} foot={foot}>
      <Columns {...sectionProps} whereTop={fieldOf(true)} />
    </NotchPanel>
  );
}


/**
 * The panel inside the notch (CLAUDE.md "Filter-Panel in der Notch"): ONE element – TopBar's notch grows, this only fills its slot under the
 * navigation row: a fine line, the two columns, the fixed foot. Always mounted there (the notch's height clips it; CSS fades it in after the
 * growing and out before the shrinking), inert while closed. The veil lies UNDER the notch (the header's z 40 is above it): a click closes.
 */
function NotchPanel({ slot, open, onClose, closeLabel, foot, children }: { slot: HTMLElement; open: boolean; onClose: () => void; closeLabel: string; foot: ReactNode; children: ReactNode }) {
  // The notch grows only while a panel sits in it.
  useEffect(() => registerNotchPanel(), []);
  return (
    <>
      {createPortal(
        <div role="dialog" aria-modal={open} aria-label={closeLabel} aria-hidden={!open} inert={!open} data-notch-panel data-explore-search-panel className="search-panel relative flex min-h-0 flex-1 flex-col border-t border-(--search-divider,var(--line)) text-ink">
          <button type="button" data-explore-search-close data-no-tooltip onClick={onClose} aria-label={closeLabel} className="absolute right-4 top-3 z-10 grid size-9 place-items-center rounded-full text-muted transition-colors hover:bg-ink/5 hover:text-ink">
            <X aria-hidden className="size-4" strokeWidth={2} />
          </button>
          {children}
          {foot}
        </div>,
        slot,
      )}
      {createPortal(<div aria-hidden data-explore-search-scrim onClick={onClose} className={cn("fixed inset-0 z-39 bg-black/25 transition-opacity duration-200", open ? "opacity-100" : "pointer-events-none opacity-0")} />, document.body)}
    </>
  );
}

type SectionProps = {
  draft: ExploreFilters;
  set: (patch: Partial<ExploreFilters>) => void;
  filters: ExploreFilters;
  q: string;
  query: string;
  items: Item[];
  active: number;
  setActive: (i: number) => void;
  searchText: (text: string) => void;
};

/** From 744px: two columns, no accordion – WHERE left, everything else right (only the right column scrolls if the window is too low). */
function Columns({ whereTop, ...props }: SectionProps & { /** The notch's full field at the WHERE column's top */ whereTop?: ReactNode }) {
  const sections = useSearchSections(props);
  const where = sections.find((s) => s.key === "where");
  const rest = sections.filter((s) => s.key !== "where");
  return (
    <div data-search-columns className="grid min-h-0 flex-1 grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <FadeScroll className="border-r border-(--search-divider,var(--line))" innerClassName="px-4 pb-4">
        {/* The field replaces the WHERE title (CLAUDE.md "Feinschliff Filter-Panel in der Notch"): its top on the WHEN label's line. */}
        {whereTop ? <div className="sticky top-0 z-[1] -mx-4 mb-3 bg-(--notch-panel-ground,transparent) px-4 pb-1 pt-4">{whereTop}</div> : <ColumnTitle>{where?.title}</ColumnTitle>}
        {where?.body}
      </FadeScroll>
      <FadeScroll innerClassName="flex flex-col gap-5 px-5 pb-5 pt-4">
        {rest.map((s) => (
          <section key={s.key} data-search-section={s.key}>
            <ColumnTitle>{s.title}</ColumnTitle>
            {s.body}
          </section>
        ))}
      </FadeScroll>
    </div>
  );
}

/** A column that scrolls on its own: a soft 32px fade at its foot while more content lies below, gone once scrolled to the end. */
function FadeScroll({ className, innerClassName, children }: { className?: string; innerClassName?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const check = () => setMore(el.scrollTop + el.clientHeight < el.scrollHeight - 2);
    check();
    el.addEventListener("scroll", check, { passive: true });
    const ro = new ResizeObserver(check);
    ro.observe(el);
    for (const child of el.children) ro.observe(child);
    return () => {
      el.removeEventListener("scroll", check);
      ro.disconnect();
    };
  }, []);
  return (
    <div className={cn("relative min-h-0", className)}>
      <div ref={ref} className="h-full overflow-y-auto overscroll-contain">
        <div className={innerClassName}>{children}</div>
      </div>
      <div aria-hidden data-column-fade className={cn("pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-linear-to-t from-(--notch-panel-ground,var(--surface)) to-transparent transition-opacity duration-150", more ? "opacity-100" : "opacity-0")} />
    </div>
  );
}

function ColumnTitle({ children }: { children: ReactNode }) {
  return <h3 className="mb-2.5 text-eyebrow uppercase text-muted">{children}</h3>;
}

/** The sections (title, the closed row's value, the body) – the desktop columns and the phones' accordion read the same. */
function useSearchSections({ draft, set, filters, q, query, items, active, setActive, searchText }: SectionProps): { key: Section; title: string; value: string; body: ReactNode }[] {
  const t = useTranslations("explore.searchRow");
  const tp = useTranslations("explore.searchRow.panel");
  const tTax = useTranslations("taxonomy");
  const tVibe = useTranslations("create.newFlow.vibes");
  const tPrice = useTranslations("explore.searchBar.detail");
  const taxonName = useTaxonName();
  const monthName = useMonthName();
  const format = useFormat();
  const today = useTodayIso();
  const months = today ? Array.from({ length: MONTHS }, (_, i) => new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1 + i, 1)).toISOString().slice(0, 7)) : [];
  const toggle = <T,>(list: readonly T[], x: T) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x]);
  const acts = draft.taxa.filter((k): k is ActivityKey => !isPeople(k));
  const any = tp("any");
  const priceText = !draft.budget
    ? any
    : draft.budget.max >= 1_000_000
      ? tPrice("priceFrom", { price: format.price(draft.budget.min, "EUR") })
      : draft.budget.min <= BUDGET.min
        ? tp("upTo", { price: format.price(draft.budget.max, "EUR") })
        : tPrice("priceRange", { from: format.price(draft.budget.min, "EUR"), to: format.price(draft.budget.max, "EUR") });
  const place = placeById(filters.place);

  return [
    {
      key: "where",
      title: tp("where"),
      value: place ? place.name.split(",")[0] : (filters.text ?? tp("anywhere")),
      body: (
        <div id="explore-search-list" role="listbox" aria-label={t("searchTitle")} className="flex flex-col gap-1">
          {q && items.length === 0 && (
            <button type="button" onClick={() => searchText(query)} className="flex min-h-11 items-center gap-3 rounded-xl px-2 text-left text-body text-ink hover:bg-ink/5">
              <Search aria-hidden className="size-4 text-muted" />
              {t("searchFor", { text: query.trim() })}
            </button>
          )}
          {(["searches", "places", "people", "houses"] as const).map((g) => {
            const list = items.filter((i) => i.group === g);
            if (list.length === 0) return null;
            const title = g === "searches" ? tp("yourSearches") : g === "people" ? tp("peopleGoing") : g === "places" ? (q ? t("places") : t("popularPlaces")) : t("houses");
            return (
              <div key={g} className="flex flex-col gap-0.5">
                <p className="px-2 pb-1 pt-1 text-small font-semibold text-muted">{title}</p>
                {list.map((it) => {
                  const chosen = it.placeId !== undefined && it.placeId === filters.place;
                  return (
                  <button key={it.key} type="button" role="option" aria-selected={items[active] === it} onMouseEnter={() => setActive(items.indexOf(it))} aria-current={chosen || undefined} onClick={it.pick} className={cn("flex min-h-12 w-full items-center gap-3 rounded-xl px-2 text-left text-body text-ink transition-colors duration-150 hover:bg-ink/5", items[active] === it && "bg-ink/5")}>
                    {/* Places a pin in a round, lightly tinted circle; Houses a round photo. */}
                    <span className={cn("relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-full border transition-colors duration-150", it.photo ? (chosen ? "border-(--accent) border-2" : "border-transparent") : chosen ? "border-(--opt-on-edge,transparent) bg-(--opt-on-bg,var(--fill)) text-(--accent)" : "border-(--line) text-muted")}>
                      {it.photo ? <Img src={it.photo} alt="" fill sizes="40px" className="object-cover" /> : <MapPin aria-hidden className="size-4" strokeWidth={2} />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{it.label}</span>
                      {it.sub && <span className="block truncate text-small text-muted">{it.sub}</span>}
                    </span>
                  </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      ),
    },
    {
      key: "when",
      title: tp("when"),
      value: draft.months.length === 0 ? tp("flexible") : draft.months.map((m) => monthName(m, "bare")).join(", "),
      body: (
        <div className="flex flex-col gap-4">
          {/* Flexible on top as a switch: on = no months. */}
          <button type="button" role="switch" aria-checked={draft.months.length === 0} onClick={() => set({ months: [] })} className={cn(OPT, "h-10 self-start", draft.months.length === 0 ? OPT_ON : OPT_OFF)}>
            {draft.months.length === 0 && <Check aria-hidden className="size-4" strokeWidth={2.5} />}
            {tp("flexible")}
          </button>
          {/* One continuous grid (no lone "Dec" block): a small year over the first month of a new year. */}
          <div data-month-grid className="grid grid-cols-4 gap-2">
            {months.map((m, i) => {
              const on = draft.months.includes(m);
              const newYear = i > 0 && m.endsWith("-01");
              return (
                <button key={m} type="button" aria-pressed={on} onClick={() => set({ months: toggle(draft.months, m).toSorted() })} className={cn(OPT, "relative h-10 px-2", on ? OPT_ON : OPT_OFF)}>
                  {monthName(m, "bare")}
                  {/* The first month of a new year carries its year inside the chip ("Jan ’27") – nothing floats over the row. */}
                  {newYear && <span data-month-year className={cn("text-small font-normal", on ? "opacity-75" : "text-muted")}>’{m.slice(2, 4)}</span>}
                </button>
              );
            })}
          </div>
        </div>
      ),
    },
    {
      key: "length",
      title: tp("length"),
      value: draft.lengths.length === 0 ? any : draft.lengths.map((k) => tp(`lengths.${k as "weekend" | "weeks" | "long"}`)).join(", "),
      body: (
        <div role="radiogroup" aria-label={tp("length")} className="grid grid-cols-3 gap-2">
          {LENGTH_KEYS.map((k: LengthKey) => {
            const on = draft.lengths.length === 1 && draft.lengths[0] === k;
            return (
              <button key={k} type="button" role="radio" aria-checked={on} onClick={() => set({ lengths: on ? [] : [k] })} className={cn(OPT, "h-11 px-2", on ? OPT_ON : OPT_OFF)}>
                {tp(`lengths.${k as "weekend" | "weeks" | "long"}`)}
              </button>
            );
          })}
        </div>
      ),
    },
    {
      key: "vibe",
      title: tp("vibe"),
      value: draft.houseVibe ? tTax(`vibes.${draft.houseVibe}`) : any,
      body: (
        <div role="radiogroup" aria-label={tp("vibe")} className="grid gap-2 md:grid-cols-3">
          {HOUSE_VIBES.map((k) => {
            const on = draft.houseVibe === k;
            return (
              <button key={k} type="button" role="radio" aria-checked={on} onClick={() => set({ houseVibe: on ? null : k })} className={cn("press flex flex-col items-start gap-1 rounded-2xl border p-3.5 text-left transition-colors duration-150", on ? OPT_ON : OPT_OFF)}>
                <span className="text-body font-semibold">{tVibe(`${k}.name`)}</span>
                <span className={cn("text-small", on ? "opacity-75" : "text-muted")}>{tVibe(`${k}.line`)}</span>
              </button>
            );
          })}
        </div>
      ),
    },
    {
      key: "activities",
      title: tp("activities"),
      value: acts.length === 0 ? any : acts.map((k) => taxonName(k)).join(", "),
      body: (
        <div className="flex flex-wrap gap-2">
          {ACTIVITIES.map((k) => {
            const on = acts.includes(k);
            const Icon = TAXON_ICON[k];
            return (
              <button key={k} type="button" aria-pressed={on} data-filter-activity={k} onClick={() => set({ taxa: toggle(draft.taxa, k) })} className={cn(OPT, "h-10", on ? OPT_ON : OPT_OFF)}>
                <Icon aria-hidden className="size-4" strokeWidth={1.75} />
                {taxonName(k)}
              </button>
            );
          })}
        </div>
      ),
    },
    {
      key: "price",
      title: tp("price"),
      value: priceText,
      body: <BudgetRange value={draft.budget} onChange={(budget) => set({ budget })} label={tp("price")} />,
    },
  ];
}

/** Phones: one section open at a time (or none); the whole row is the button, a second tap closes it. The height glides (0fr → 1fr). */
function Accordion({ section, setSection, ...props }: SectionProps & { section: Section | null; setSection: (s: Section | null) => void }) {
  const sections = useSearchSections(props);
  return (
    <div data-search-accordion className="flex flex-col gap-1">
      {sections.map((s) => {
        const on = section === s.key;
        return (
          // The open section a slightly set-off card: white, a fine edge, a soft shadow (--shadow-card carries both).
          <section key={s.key} data-search-section={s.key} className={cn("rounded-2xl transition-[background-color,box-shadow] duration-200", on && "bg-(--surface) shadow-(--shadow-card)")}>
            <button type="button" aria-expanded={on} onClick={() => setSection(on ? null : s.key)} className="flex min-h-12 w-full items-center gap-3 rounded-2xl px-3 text-left">
              <span className={cn("text-body text-ink", on ? "font-semibold" : "font-medium")}>{s.title}</span>
              {!on && <span className="ml-auto min-w-0 truncate text-body text-muted">{s.value}</span>}
              <ChevronDown aria-hidden className={cn("size-4 shrink-0 text-muted transition-transform duration-200", on && "ml-auto rotate-180")} strokeWidth={2} />
            </button>
            <div className={cn("grid transition-[grid-template-rows] duration-250 ease-out motion-reduce:transition-none", on ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
              <div className="min-h-0 overflow-hidden" inert={!on}>
                <div className="px-3 pb-4 pt-1">{s.body}</div>
              </div>
            </div>
          </section>
        );
      })}
    </div>
  );
}
