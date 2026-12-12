"use client";

// The header's search capsule (CLAUDE.md "Navigation neu – Houses & Places in der Tab-Leiste"). Houses and Places are tabs (the tab bar); the
// header holds the logo, this capsule in the middle and "Open a House" – no view links, no search fields or filter buttons in the pages.
// · Three fields + ⚙. Houses: Anywhere · Any time · Any theme. Places: Anywhere · Any time · Any size. A chosen value replaces the
//   placeholder (with a small × to clear it). A click opens a panel right under it (no blur): Where = a search + popular places; When = Any ·
//   Short trip ≤ 1 week · 1 month · the months; Theme = chips (several); Size = 3–8. Picks apply at once (the URL).
// · ⚙: the detail filters of the view (Houses: price pp, free spots, Crew/Hosted, language; Places: type, rooms, price per room, pool,
//   workspaces, crew-ready) as chips with a ground, a draft until "Show n", its count on the ⚙.
// · Phones (< 744px): the capsule shows only "🔍 Search" and the count; it opens a full-screen search (Back, the fields, the filters as
//   sections that fold open, a fixed "Show n") – a draft until then.
import { ArrowLeft, CirclePlus, MapPin, Search, SlidersHorizontal, Users, X } from "lucide-react";
import { HousePlusAccent, PeopleAccent } from "@/components/ui/AccentIcons";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useMonthName } from "@/components/explore/SearchFields";
import { SavedToggle } from "@/components/layout/header/SavedToggle";
import { MatchFaces } from "@/components/explore/MatchFaces";
import { useRequireAuth } from "@/components/auth/AuthProvider";
import { useOpenHouseEntry } from "@/components/platform/useOpenHouseEntry";
import { GO_DURATIONS } from "@/config/go";
import { countMatching, type GoAnswers } from "@/lib/intents/crowd";
import { useIntentState } from "@/lib/intents/store";
import { usePlacePrice } from "@/components/places/PlaceCard";
import { Button } from "@/components/ui/ActionButton";
import { lockScroll } from "@/components/ui/ModalOverlay";
import { usePlatformPhase } from "@/config/platform";
import { useFormat } from "@/i18n/format";
import { VIBES } from "@/lib/catalog";
import { foldPlace } from "@/lib/data/destinationTypes";
import { ALL_PLACES, cityPlaceIdOf, placeById } from "@/lib/data/places";
import { getVisibleHouses } from "@/lib/data/visibleHouses";
import { registerFeed } from "@/lib/exploreBridge";
import { themeColor } from "@/config/theme-colors";
import { themeOptionsOf } from "@/lib/themeOptions";
import { DURATION_KEYS, eurRange, EMPTY_FILTERS, FREE_KEYS, HOUSE_TYPE_KEYS, regionOfStay, SEARCH_LENGTH_KEYS, WORK_KEYS, withFilters, type ExploreFilters, type LengthKey } from "@/lib/exploreFilters";
import { useHeaderSlot } from "@/lib/headerSlot";
import { LogoSearchMark } from "@/components/layout/LogoSearchMark";
import { useHydrated } from "@/lib/useHydrated";
import { DESK_MINS, EMPTY_PLACE_FILTERS, FITS_SIZES, PLACE_TYPE_KEYS, placeDetailCount, ROOM_MINS, ROOM_PRICE_STEPS, withPlaceFilters, type PlaceFilters } from "@/lib/placeFilters";
import { publicPlaces } from "@/lib/simpuloPlaces";
import { findUser, useStore } from "@/lib/store";
import type { Vibe } from "@/lib/types";
import { useNow } from "@/lib/useNow";
import { cn } from "@/lib/utils";

export type SearchView = "houses" | "places";
/** What the search holds: Explore's filters and the Places filters (both in the URL). */
export interface SearchState {
  ex: ExploreFilters;
  pf: PlaceFilters;
}
type Patch = (s: SearchState) => SearchState;

/** Months the "When" panel offers: this one and the next ones. */
const WHEN_MONTHS = 6;
const SUGGEST_PLACES = 8;
/** Price per person (EUR), at most – the Houses' ⚙. */
const HOUSE_PRICE_STEPS = [400, 600, 800, 1200] as const;
/** The ⚙ panel's languages and the fewest Houses a region needs to show (CLAUDE.md "Filter Houses"). */
const PANEL_LANGUAGES = ["en", "de", "es"] as const;
/** Where shows the cities with the most Houses – more only through the search. */
const REGION_TOP = 8;
/** The Houses' panel: the month bar's 12 months. */
const PANEL_MONTHS = 12;

/** The whole state as a query string (keeps the URL's other parameters). */
export function searchQuery(current: URLSearchParams, s: SearchState): string {
  return withPlaceFilters(new URLSearchParams(withFilters(current, s.ex).slice(1)), s.pf);
}

interface Item {
  key: string;
  label: string;
  on: boolean;
  /** The next state – applied at once (the fields) or into the draft */
  patch: Patch;
  /** A small number beside the label ("Bali 24") */
  count?: number;
  /** A theme's colour id (--theme-<id>, config/theme-colors.ts) – the capsule takes its tint */
  tone?: string;
}
interface Section {
  key: string;
  title: string;
  items: Item[];
  /** Where it stands in ⚙'s panel: the left or right column, or across both below them */
  col?: "left" | "right" | "full";
}

const toggle = <T,>(list: readonly T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
const ex = (p: Partial<ExploreFilters>): Patch => (s) => ({ ...s, ex: { ...s.ex, ...p } });
const pf = (p: Partial<PlaceFilters>): Patch => (s) => ({ ...s, pf: { ...s.pf, ...p } });

type FieldKey = "where" | "when" | "theme" | "size";
interface FieldDef {
  key: FieldKey;
  /** The chosen value – or null, then the placeholder shows */
  value: string | null;
  placeholder: string;
  title: string;
  items: Item[];
  /** Clears the field */
  clear: Patch;
}

/** The capsule's three fields for the view, their items for the typed place text. */
function useFields(view: SearchView, state: SearchState, query: string): FieldDef[] {
  const t = useTranslations("explore.searchBar");
  const format = useFormat();
  const store = useStore();
  const phase = usePlatformPhase();
  const monthName = useMonthName();
  const now = useNow();
  const q = foldPlace(query.trim().toLowerCase());
  const houses = useMemo(() => getVisibleHouses(store.stays, phase), [store.stays, phase]);
  const places = useMemo(() => publicPlaces(store.places), [store.places]);
  // Popular: the cities with the most Houses (or Places) – their place ids from the search's list.
  const popular = useMemo(() => {
    const names = view === "places" ? places.map((p) => p.listing?.location.city ?? "") : houses.map((s) => s.location?.city ?? s.city);
    const counts = new Map<string, number>();
    for (const n of names) {
      const id = n ? cityPlaceIdOf(n) : null;
      if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    return [...counts].toSorted((a, b) => b[1] - a[1]).map(([id]) => placeById(id)).filter((p) => p !== null);
  }, [view, houses, places]);
  const months = useMemo(() => {
    if (now === null) return [];
    const d = new Date(now);
    return Array.from({ length: WHEN_MONTHS }, (_, i) => {
      const m = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + i, 1));
      return `${m.getUTCFullYear()}-${String(m.getUTCMonth() + 1).padStart(2, "0")}`;
    });
  }, [now]);
  const e = state.ex;

  const placeHits = q
    ? [...ALL_PLACES.filter((p) => foldPlace(p.name.toLowerCase()).startsWith(q)), ...ALL_PLACES.filter((p) => !foldPlace(p.name.toLowerCase()).startsWith(q) && foldPlace(`${p.name} ${p.country}`.toLowerCase()).includes(q))].slice(0, SUGGEST_PLACES)
    : popular.slice(0, SUGGEST_PLACES);
  const where: FieldDef = {
    key: "where",
    value: e.place ? (placeById(e.place)?.name.split(",")[0] ?? e.place) : null,
    placeholder: t("anywhere"),
    title: q ? t("places") : t("popular"),
    items: placeHits.map((p) => ({ key: p.id, label: p.name, on: e.place === p.id, patch: ex({ place: e.place === p.id ? null : p.id }) })),
    clear: ex({ place: null, text: null }),
  };

  const searchLength = e.lengths.find((l) => SEARCH_LENGTH_KEYS.includes(l));
  const noTime = ex({ month: null, lengths: e.lengths.filter((l) => !SEARCH_LENGTH_KEYS.includes(l)) });
  const when: FieldDef = {
    key: "when",
    value: e.month ? monthName(e.month, "bare") : searchLength ? t(searchLength === "week" ? "shortTrip" : "month") : null,
    placeholder: t("anyTime"),
    title: t("when"),
    items: [
      { key: "any", label: t("any"), on: !e.month && !searchLength, patch: noTime },
      ...(view === "houses"
        ? SEARCH_LENGTH_KEYS.map((l: LengthKey) => ({ key: l, label: t(l === "week" ? "shortTrip" : "month"), on: searchLength === l, patch: ex({ lengths: searchLength === l ? e.lengths.filter((x) => x !== l) : [...e.lengths.filter((x) => !SEARCH_LENGTH_KEYS.includes(x)), l] }) }))
        : []),
      ...months.map((m) => ({ key: m, label: monthName(m, "bare"), on: e.month === m, patch: ex({ month: e.month === m ? null : m }) })),
    ],
    clear: noTime,
  };

  const third: FieldDef =
    view === "houses"
      ? {
          key: "theme",
          value: e.vibes.length ? (e.vibes.length === 1 ? format.vibe(e.vibes[0]) : t("andMore", { first: format.vibe(e.vibes[0]), count: e.vibes.length - 1 })) : null,
          placeholder: t("anyTheme"),
          title: t("themes"),
          items: VIBES.map((v) => ({ key: v.key, label: format.vibe(v.key), on: e.vibes.includes(v.key), patch: ex({ vibes: toggle(e.vibes, v.key as Vibe), sub: null }) })),
          clear: ex({ vibes: [], sub: null }),
        }
      : {
          key: "size",
          value: state.pf.fits ? t("crewOf", { count: state.pf.fits }) : null,
          placeholder: t("anySize"),
          title: t("crew"),
          items: FITS_SIZES.map((n) => ({ key: String(n), label: t("crewOf", { count: n }), on: state.pf.fits === n, patch: pf({ fits: state.pf.fits === n ? null : n }) })),
          clear: pf({ fits: null }),
        };
  return [where, when, third];
}

/** The ⚙ sections of the view. */
function useDetailSections(view: SearchView, state: SearchState): Section[] {
  const t = useTranslations("explore.searchBar.detail");
  const tp = useTranslations("simpuloPlaces.card.types");
  const format = useFormat();
  const store = useStore();
  const phase = usePlatformPhase();
  const price = usePlacePrice();
  const tModel = useTranslations("house.model");
  const monthName = useMonthName();
  const now = useNow();
  const houses = useMemo(() => getVisibleHouses(store.stays, phase), [store.stays, phase]);
  // Where: the 8 cities with the most Houses, with their count; a city picked through the search stays beside them.
  const regionCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const h of houses) counts.set(regionOfStay(h), (counts.get(regionOfStay(h)) ?? 0) + 1);
    return counts;
  }, [houses]);
  const regions = useMemo(() => {
    const top = [...regionCounts].toSorted((a, b) => b[1] - a[1]).slice(0, REGION_TOP).map(([r]) => r);
    return [...top, ...state.ex.regions.filter((r) => !top.includes(r))];
  }, [regionCounts, state.ex.regions]);
  // Theme: ONE de-duplicated list (lib/themeOptions) – the lifestyles, then the Houses' themes.
  const themes = useMemo(() => themeOptionsOf(houses), [houses]);
  // When: this month and the next eleven (only once the browser's clock is there).
  const months = useMemo(() => {
    if (now === null) return [];
    const d = new Date(now);
    return Array.from({ length: PANEL_MONTHS }, (_, i) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + i, 1)).toISOString().slice(0, 7));
  }, [now]);
  const e = state.ex;
  const f = state.pf;
  if (view === "houses") {
    // One column, most important first (CLAUDE.md "Filter Houses"): Where · When · Stay · Price · Theme · Work setup · Crew · People ·
    // Language · Crew or Hosted. OR within a section, AND across (lib/exploreFilters matchesFilters); Price is one choice.
    const pick = <K extends string>(key: string, title: string, keys: readonly K[], on: (k: K) => boolean, label: (k: K) => string, patch: (k: K) => Patch): Section => ({ key, title, items: keys.map((k) => ({ key: k, label: label(k), on: on(k), patch: patch(k) })) });
    return [
      { key: "where", title: t("where"), items: regions.map((r) => ({ key: r, label: r, count: regionCounts.get(r) ?? 0, on: e.regions.includes(r), patch: ex({ regions: toggle(e.regions, r) }) })) },
      // When: a month range (the desktop panel draws a month bar – MonthRange; elsewhere a tap picks one month).
      pick("when", t("when"), months, (m) => !!e.when && m >= e.when.from && m <= e.when.to, (m) => monthName(m, "bare"), (m) => ex({ when: e.when && e.when.from === m && e.when.to === m ? null : { from: m, to: m } })),
      // Stay: one value.
      pick("stay", t("stay"), DURATION_KEYS, (d) => e.durations.includes(d), (d) => t(`dur.${d}`), (d) => ex({ durations: e.durations.includes(d) ? [] : [d] })),
      pick("price", t("price"), HOUSE_PRICE_STEPS.map(String), (n) => e.budget?.max === Number(n) && e.budget.min === 0, (n) => (n === String(HOUSE_PRICE_STEPS[0]) ? t("upTo", { price: price(Number(n), "EUR") }) : price(Number(n), "EUR")), (n) => ex({ budget: e.budget?.max === Number(n) && e.budget.min === 0 ? null : { min: 0, max: Number(n) } })),
      {
        key: "theme",
        title: t("theme"),
        items: themes.map((o) => {
          const on = (o.lifestyle !== null && e.lifestyles.includes(o.lifestyle)) || (o.vibe !== null && e.vibes.includes(o.vibe));
          // One option for an id that is both (social): it picks – or drops – the lifestyle and the theme together.
          const patch = ex({
            lifestyles: o.lifestyle ? (on ? e.lifestyles.filter((x) => x !== o.lifestyle) : [...e.lifestyles.filter((x) => x !== o.lifestyle), o.lifestyle]) : e.lifestyles,
            vibes: o.vibe ? (on ? e.vibes.filter((x) => x !== o.vibe) : [...e.vibes.filter((x) => x !== o.vibe), o.vibe]) : e.vibes,
            sub: null,
          });
          return { key: o.id, label: o.lifestyle ? tModel(`lifestyles.${o.lifestyle}.name`) : format.vibe(o.vibe!), on, patch, tone: o.id };
        }),
      },
      pick("work", t("workSetup"), WORK_KEYS, (w) => e.work.includes(w), (w) => t(`work.${w}`), (w) => ex({ work: toggle(e.work, w) })),
      pick("crew", t("crewSection"), FREE_KEYS, (f) => e.free.includes(f), (f) => t(`free.${f}`), (f) => ex({ free: toggle(e.free, f) })),
      {
        key: "people",
        title: t("people"),
        items: [
          { key: "friends", label: t("friendsInside"), on: e.friendsInside, patch: ex({ friendsInside: !e.friendsInside }) },
          { key: "verified", label: t("verifiedHost"), on: e.verifiedOnly, patch: ex({ verifiedOnly: !e.verifiedOnly }) },
        ],
      },
      pick("language", t("language"), PANEL_LANGUAGES, (c) => e.languages.includes(c), (c) => format.language(c), (c) => ex({ languages: toggle(e.languages, c) })),
      pick("type", t("type"), HOUSE_TYPE_KEYS, (k) => e.houseTypes.includes(k), (k) => t(k), (k) => ex({ houseTypes: toggle(e.houseTypes, k) })),
    ].filter((x) => x.items.length > 0);
  }
  const present = new Set(publicPlaces(store.places).map((p) => p.listing?.type));
  return ([
    { key: "ptype", title: t("placeType"), items: PLACE_TYPE_KEYS.filter((k) => present.has(k)).map((k) => ({ key: k, label: tp(k), on: f.types.includes(k), patch: pf({ types: toggle(f.types, k) }) })) },
    { key: "rooms", title: t("rooms"), items: ROOM_MINS.map((n) => ({ key: String(n), label: t("atLeast", { count: n }), on: f.rooms === n, patch: pf({ rooms: f.rooms === n ? null : n }) })) },
    { key: "pprice", title: t("roomPrice"), items: ROOM_PRICE_STEPS.map((n) => ({ key: String(n), label: t("upTo", { price: price(n, "EUR") }), on: f.maxPrice === n, patch: pf({ maxPrice: f.maxPrice === n ? null : n }) })) },
    { key: "pool", title: t("pool"), items: [{ key: "pool", label: t("withPool"), on: f.pool, patch: pf({ pool: !f.pool }) }] },
    { key: "desks", title: t("desks"), items: DESK_MINS.map((n) => ({ key: String(n), label: t("atLeast", { count: n }), on: f.desks === n, patch: pf({ desks: f.desks === n ? null : n }) })) },
    { key: "ready", title: t("crewReady"), items: [{ key: "ready", label: t("crewReadyOnly"), on: f.crewReady, patch: pf({ crewReady: !f.crewReady }) }] },
  ] as Section[])
    .filter((s) => s.items.length > 0)
    // Places: the first half left, the rest right.
    .map((s, i, all) => ({ ...s, col: i < Math.ceil(all.length / 2) ? "left" : "right" }) as Section);
}

/** How many ⚙ filters are on in the view. */
export function detailCount(view: SearchView, s: SearchState): number {
  if (view === "places") return placeDetailCount(s.pf);
  const e = s.ex;
  return [e.regions.length > 0, e.when !== null, e.host !== null, e.durations.length > 0, e.work.length > 0, e.free.length > 0, e.budget !== null, e.spots !== null, e.houseTypes.length > 0, e.languages.length > 0, e.who !== null, e.age !== null, e.accommodation !== null, e.hostExperience !== null, e.verifiedOnly, e.lifestyles.length > 0 || e.vibes.length > 0, e.hostOffers, e.depth !== null, e.crewSizes.length > 0, e.friendsInside].filter(Boolean).length;
}

/** The ⚙ filters cleared (the fields stay). */
function clearDetail(view: SearchView, s: SearchState): SearchState {
  if (view === "places") return { ...s, pf: { ...EMPTY_PLACE_FILTERS, fits: s.pf.fits } };
  const e = s.ex;
  // The Theme section is in the panel (vibes and lifestyles) – "Clear all" takes it too; the trip's place and month stay.
  return { ...s, ex: { ...EMPTY_FILTERS, place: e.place, month: e.month, lengths: e.lengths, text: e.text, host: e.host, sub: e.sub, sort: e.sort } };
}

/** The fields cleared (the ⚙ filters stay). */
function clearFields(s: SearchState): SearchState {
  return { ex: { ...s.ex, vibes: [], place: null, month: null, lengths: s.ex.lengths.filter((l) => !SEARCH_LENGTH_KEYS.includes(l)), text: null, host: null, sub: null }, pf: { ...s.pf, fits: null } };
}

// ---------------------------------------------------------------------------------------------------------------------------------------

/** A chip in the panels: grey ground (black 6 %, dark white 10 %), hover a step darker, chosen dark with white words. */
const CHIP =
  "inline-flex h-10 items-center rounded-full bg-(--search-chip) px-4 text-nav font-medium text-ink transition-colors duration-150 hover:bg-(--search-chip-hover) data-on:bg-(--chip-on-bg) data-on:text-(--chip-on-text) focus-visible:outline-2 focus-visible:outline-(--focus-ring)";

/** Capsules with a ground, wrapping. */
function Capsules({ items, onPick }: { items: Item[]; onPick: (item: Item) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((it) => (
        <button
          key={it.key}
          type="button"
          aria-pressed={it.on}
          data-on={it.on || undefined}
          onClick={() => onPick(it)}
          className={cn(CHIP, it.tone && "theme-chip")}
          style={it.tone ? ({ "--c": themeColor(it.tone) } as React.CSSProperties) : undefined}
        >
          {it.label}
          {it.count !== undefined && <span className="ml-1.5 text-small tabular-nums opacity-60">{it.count}</span>}
        </button>
      ))}
    </div>
  );
}

/** Rows of capsules: a small heading over each. */
function SectionRows({ sections, onPick }: { sections: Section[]; onPick: (item: Item) => void }) {
  return (
    <div className="flex flex-col gap-5">
      {sections.map((s) => (
        <div key={s.key} className="flex flex-col gap-2">
          <span className="text-small font-semibold text-muted">{s.title}</span>
          <Capsules items={s.items} onPick={onPick} />
        </div>
      ))}
    </div>
  );
}

/** The Where search: a filled capsule field. */
function WhereInput({ value, onChange, onEnter, autoFocus }: { value: string; onChange: (v: string) => void; onEnter: () => void; autoFocus?: boolean }) {
  const t = useTranslations("explore.searchBar");
  return (
    <label className="relative block">
      <span className="sr-only">{t("searchPlaces")}</span>
      <Search aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" strokeWidth={2} />
      <input
        type="search"
        value={value}
        autoFocus={autoFocus}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            onEnter();
          }
        }}
        placeholder={t("searchPlaces")}
        className="h-10 w-full rounded-full border border-(--search-field-edge) bg-transparent pl-10 pr-4 text-body text-ink outline-none transition-colors placeholder:text-muted focus:border-(--search-field-edge-focus) [&::-webkit-search-cancel-button]:hidden"
      />
    </label>
  );
}

/** Closes on a press outside `refs` and on Escape. */
function useOutside(open: boolean, onClose: () => void, ...refs: React.RefObject<HTMLElement | null>[]) {
  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => {
      if (refs.some((r) => r.current?.contains(e.target as Node))) return;
      // The round filter button toggles the panel itself.
      if ((e.target as Element | null)?.closest?.("[data-filter-toggle]")) return;
      onClose();
    };
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the refs are stable
  }, [open, onClose]);
}

/** Every panel under the capsule (Where, When, Theme, Size, Filters): as wide as the capsule, flush left with it, 8px below, radius 24, a
 *  shadow – no blur of the page. */
const PANEL = "material-panel absolute left-1/2 w-[max(100%,min(520px,calc(100vw-32px)))] -translate-x-1/2 top-[calc(100%+8px)] z-50 max-h-[min(70vh,640px)] overflow-y-auto rounded-(--card-radius) p-5 text-left";

interface ToolsProps {
  view: SearchView;
  state: SearchState;
  /** Applies a state (the URL) */
  onApply: (s: SearchState) => void;
  /** How many Houses (or Places) a state would show */
  count: (s: SearchState) => number;
}

function CountBadge({ n }: { n: number }) {
  return (
    // The one badge (CLAUDE.md "Akzentfarbe Orange als System"): from 744px --accent, a white number, no ring; its centre exactly on the
    // round end's edge at 45° top right (CLAUDE.md "Geteilte Kapsel als Yin-Yang" › Badge) – half in, half out; the same on every round button.
    <span aria-hidden className="absolute -right-1.5 -top-1.5 md:right-auto md:left-[calc(100%-0.1464*var(--float-height))] md:top-[calc(0.1464*var(--float-height))] md:-translate-x-1/2 md:-translate-y-1/2 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-(--brand-action-fill) md:bg-(--accent) px-1 text-badge font-semibold leading-none tabular-nums text-on-signal shadow-[0_0_0_2px_var(--plate)] md:shadow-none">
      {n}
    </span>
  );
}

/** The header's capsule (from 744px): three fields and ⚙. */
export function ExploreBar({ view, state, onApply, count, detailOpen, setDetailOpen }: ToolsProps & { detailOpen: boolean; setDetailOpen: (open: boolean) => void }) {
  const t = useTranslations("explore.searchBar");
  const searchWrap = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (searchWrap.current && Date.now() - flowLeftAt < 3000) {
      flowLeftAt = 0;
      fadeSearch(searchWrap.current, "in");
    }
  }, []);
  const tc = useTranslations("explore.capsule");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<FieldKey | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const fields = useFields(view, state, query);
  const close = () => setOpen(null);
  useOutside(open !== null, close, rootRef);
  const field = fields.find((f) => f.key === open);
  const pick = (item: Item) => {
    onApply(item.patch(state));
    setQuery("");
    // One choice closes its panel; themes take several.
    if (open !== "theme") setOpen(null);
  };
  const n = detailCount(view, state);
  /** The open Houses panel's animated close (set by it) – the search capsule closes through it. */
  const closePanel = useRef<(() => void) | null>(null);
  // The shared capsule's pressed half (CLAUDE.md "Obere Leiste Feinschliff"): the half whose flow is open – Places' place search while its
  // panel is open; a half that leads away (/go, Open a House, the sign-in first) from the click until the page changes (at most PRESS_MS).
  const [nav, setNav] = useState<"left" | "right" | null>(null);
  useEffect(() => {
    if (!nav) return;
    const id = window.setTimeout(() => setNav(null), PRESS_MS);
    return () => window.clearTimeout(id);
  }, [nav]);
  const press = (half: "left" | "right") => {
    if (half === "left" && view === "places") return;
    setNav(half);
  };
  const leftPressed = (view === "places" && open === "where") || nav === "left";
  return (
    // The top bar's own part (CLAUDE.md "Obere Leiste final"): [simpulo. 🔍] – one capsule that opens the search and filter panel – and ONE
    // shared capsule with two equal halves, Houses "Find my people" (→ /go, or the trip's summary) · "Open a House", Places "Find a place"
    // (the place search's panel) · "Open a House here". The floating surface, --float-height high; the ♡ follows in SiteHeader.
    <div ref={rootRef} role="search" className="pointer-events-auto flex min-w-0 flex-nowrap items-center gap-2">
      {/* Back from a flow: the search capsule fades in again (opacity + width, 200ms – CLAUDE.md "Tab-Leiste in den Abläufen"). */}
      <span ref={searchWrap} className="flex shrink-0">
      <button
        type="button"
        data-filter-toggle
        data-search-toggle
        aria-label={n ? t("filtersCount", { count: n }) : t("openSearch")}
        aria-expanded={detailOpen}
        onClick={() => {
          setOpen(null);
          if (detailOpen && closePanel.current) closePanel.current();
          else setDetailOpen(!detailOpen);
        }}
        className={cn(
          "group material relative flex h-(--float-height) shrink-0 items-center rounded-full px-1.5 transition-[scale,background-color] duration-150 hover:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--focus-ring) motion-reduce:hover:scale-100",
          detailOpen ? "text-(--on-dark)! [--text:var(--on-dark)]" : "text-(--text)!",
        )}
      >
        {/* The wordmark, its last "o" the orange lens (CLAUDE.md "Such-Kapsel – das letzte o als Lupe"): one cell like a tab, 14px inside –
            the same padding as the other capsules, centred. */}
        <span className="flex h-8 items-center px-3.5">
          <LogoSearchMark />
        </span>
        {n > 0 && <CountBadge n={n} />}
      </button>
      </span>
      {/* The shared capsule – two shapes with a slanted gap (CLAUDE.md "Geteilte Kapsel – zwei Formen"), the one component, also in the flows. */}
      <SplitCapsule
        leftPressed={leftPressed}
        rightPressed={nav === "right"}
        onPressLeft={() => press("left")}
        onPressRight={() => press("right")}
        left={
          <>
        {view === "houses" ? (
          <IntentSummary state={state} onApply={onApply} />
        ) : (
          <button
            type="button"
            aria-expanded={open === "where"}
            aria-haspopup="dialog"
            onClick={() => (setOpen(open === "where" ? null : "where"), setQuery(""), setDetailOpen(false))}
            className={cn(FLOAT_SEGMENT, fields[0].value && "font-semibold")}
          >
            <MapPin aria-hidden className="size-4 shrink-0" strokeWidth={1.75} />
            <span className="truncate">{fields[0].value ?? tc("findPlace")}</span>
          </button>
        )}
          </>
        }
        right={<OpenSegment here={view === "places"} place={state.ex.place} wide />}
      />
      {field && (
        <div role="dialog" aria-label={field.title} className={PANEL}>
          {field.key === "where" && (
            <div className="mb-4">
              <WhereInput autoFocus value={query} onChange={setQuery} onEnter={() => field.items[0] && pick(field.items[0])} />
            </div>
          )}
          <span className="mb-2 block text-small font-semibold text-muted">{field.title}</span>
          {field.items.length ? <Capsules items={field.items} onPick={pick} /> : <p className="text-body text-muted">{t("noMatches", { text: query.trim() })}</p>}
        </div>
      )}
      {detailOpen && <DetailPanel view={view} state={state} onApply={onApply} count={count} onClose={() => setDetailOpen(false)} anchor={rootRef} closeRef={closePanel} />}
    </div>
  );
}

/** A half of the top bar's shared capsule (from 744px, CLAUDE.md "Obere Leiste = Tab-Leiste"): a tab bar entry's size – 32px, its padding,
 *  its label size and weight, its icon size. */
/** How long a half that leads away stays pressed if nothing navigates (the sign-in sheet in between). */
const PRESS_MS = 1500;
const FLOAT_SEGMENT = "relative z-10 flex h-8 w-full min-w-0 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full px-3.5 text-nav font-medium text-ink focus-visible:outline-2 focus-visible:outline-(--focus-ring) [&_svg]:size-[18px]";

/** One door of the capsule: as tall as the field row, normal text colour, its own light tint on hover. */
const SEGMENT = "flex h-9 min-w-0 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 text-body text-ink transition-colors duration-150 hover:bg-(--search-field-hover) focus-visible:outline-2 focus-visible:outline-(--focus-ring)";

/** The capsule's second door: "Open a House" (Places: "… here", with the chosen place) – the existing flow (before the launch "Apply to host");
 *  signed out the sign-in first, then on. Phones: the short label. */
function OpenSegment({ here, place, phone = false, wide = false }: { here: boolean; place: string | null; phone?: boolean; /** A half of the shared capsule: its full width */ wide?: boolean }) {
  const tc = useTranslations("explore.capsule");
  const router = useRouter();
  const store = useStore();
  const requireAuth = useRequireAuth();
  const entry = useOpenHouseEntry();
  const href = entry.allowed && here && place ? `/create?place=${encodeURIComponent(place)}` : entry.href;
  const go = () => router.push(href);
  return (
    <button type="button" data-open-segment onClick={() => (store.currentUserId ? go() : requireAuth(go, { reason: "open" }))} className={wide ? FLOAT_SEGMENT : cn(SEGMENT, phone && "flex-1 px-2")}>
      {phone ? <CirclePlus aria-hidden className="size-4 shrink-0" strokeWidth={1.75} /> : <HousePlusAccent aria-hidden className="size-4 shrink-0" />}
      <span className="truncate">{phone ? tc("openHouseShort") : here ? tc("openHere") : tc("openHouse")}</span>
    </button>
  );
}

/** The trip's answers from the search (place, month, length, themes) – what the capsule sums up and /go starts from. */
function tripOf(e: ExploreFilters): GoAnswers & { placeId: string | null } {
  const place = placeById(e.place);
  const len = e.lengths.find((l) => GO_DURATIONS.some((d) => d.length === l));
  const d = GO_DURATIONS.find((x) => x.length === len);
  return {
    placeId: place?.id ?? null,
    where: place ? { type: place.id.includes(":") ? "region" : "city", label: place.name.split(",")[0] } : null,
    months: e.month ? [e.month] : null,
    weeks: d ? d.weeks : null,
    vibes: e.vibes.length ? e.vibes : null,
  };
}
const hasTrip = (e: ExploreFilters) => e.place !== null || e.month !== null || e.vibes.length > 0 || e.lengths.some((l) => GO_DURATIONS.some((d) => d.length === l));

/** /go with the trip's answers (to change them). */
function goHref(e: ExploreFilters): string {
  const q = new URLSearchParams();
  if (e.place) q.set("place", e.place);
  if (e.month) q.set("month", e.month);
  const len = e.lengths.find((l) => GO_DURATIONS.some((d) => d.length === l));
  if (len) q.set("len", len);
  if (e.vibes.length) q.set("vibe", e.vibes.join(","));
  return `/go${q.size ? `?${q.toString()}` : ""}`;
}

/**
 * Houses' capsule content (CLAUDE.md "Such-Kapsel als Einstieg"): empty "Where to next, {first name}?" (signed out "Where to next?") – a click
 * opens /go; filled "Bali · March · Surf" with three small faces and how many people want the same (lib/intents/crowd), a click on the
 * summary opens /go with the answers, ✕ clears the trip (the ⚙ filters stay). Words a step calmer than the wordmark.
 */
function IntentSummary({ state, onApply, phone = false }: { state: SearchState; onApply: (s: SearchState) => void; phone?: boolean }) {
  const tc = useTranslations("explore.capsule");
  const router = useRouter();
  const store = useStore();
  const format = useFormat();
  const monthName = useMonthName();
  const { intents } = useIntentState();
  const e = state.ex;
  if (!hasTrip(e)) {
    return (
      // Door one: "Find my people" (→ /go) – icon + words, no faces (the hero has them). Its own hover tint; no inner field.
      <button type="button" data-go-open onClick={() => router.push("/go")} aria-label={tc("open")} className={phone ? cn(SEGMENT, "flex-1 px-2") : FLOAT_SEGMENT}>
        {phone ? <Users aria-hidden className="size-4 shrink-0" strokeWidth={1.75} /> : <PeopleAccent aria-hidden className="size-4 shrink-0" />}
        <span className="truncate">{phone ? tc("findPeopleShort") : tc("findPeople")}</span>
      </button>
    );
  }
  const trip = tripOf(e);
  const parts = [trip.where?.label, e.month ? monthName(e.month, "bare") : null, e.vibes[0] ? format.vibe(e.vibes[0]) : null].filter(Boolean) as string[];
  const summary = parts.join(" · ") || tc("question");
  const match = countMatching(trip, intents, store.currentUserId);
  return (
    <span className={cn("flex min-w-0 items-center gap-1", phone ? "flex-1" : "w-full")}>
      <button type="button" onClick={() => router.push(goHref(e))} aria-label={tc("edit", { summary })} className={phone ? cn(SEGMENT, "gap-3 flex-1 px-2") : cn(FLOAT_SEGMENT, "flex-1 gap-3")}>
        <span className="truncate font-semibold text-ink">{summary}</span>
        <MatchFaces count={match.count} userIds={match.userIds} className={cn("shrink-0 text-small font-semibold text-muted", phone && "max-[379px]:hidden")} />
      </button>
      <button
        type="button"
        aria-label={tc("clear")}
        data-no-tooltip
        onClick={() => onApply({ ...state, ex: { ...e, place: null, month: null, vibes: [], sub: null, text: null, lengths: [] } })}
        className="flex size-8 shrink-0 items-center justify-center rounded-full text-muted hover:bg-(--search-field-hover) hover:text-ink"
      >
        <X aria-hidden className="size-4" strokeWidth={2.25} />
      </button>
    </span>
  );
}

/** ⚙'s panel under the capsule: the view's filters, a draft until "Show n". */
function DetailPanel({ view, state, onApply, count, onClose, anchor, closeRef }: ToolsProps & { onClose: () => void; anchor: React.RefObject<HTMLDivElement | null>; closeRef?: React.RefObject<(() => void) | null> }) {
  const [draft, setDraft] = useState(state);
  const sections = useDetailSections(view, draft);
  const panelRef = useRef<HTMLDivElement>(null);
  // Houses close themselves (animated back into the capsule); Places close at once.
  useOutside(view !== "houses", onClose, anchor, panelRef);
  const mounted = useHydrated();
  const n = count(draft);
  if (!mounted) return null;
  if (view === "houses") return <HousesPanel draft={draft} setDraft={setDraft} sections={sections} n={n} onApply={() => onApply(draft)} onClose={onClose} anchor={anchor} closeRef={closeRef} />;
  // Places: the panel grows out of the top bar's row (CLAUDE.md "Filter-Button neben Saved"): fixed under the bar, centred on the window,
  // clipped open downward (.filter-grow). Portalled to the body – the capsule's glass would trap a fixed child.
  return createPortal(
    <div ref={panelRef} data-filter-panel className="filter-grow pointer-events-auto fixed left-1/2 top-[calc(var(--band-h)+12px+var(--bar-h)+8px)] z-[41] -translate-x-1/2">
      <PlacesPanel view={view} draft={draft} setDraft={setDraft} sections={sections} n={n} onApply={() => (onApply(draft), onClose())} />
    </div>,
    document.body,
  );
}

/** The Places' ⚙ panel – its content unchanged (two columns, a draft until "Show n"). */
function PlacesPanel({ view, draft, setDraft, sections, n, onApply }: { view: SearchView; draft: SearchState; setDraft: (s: SearchState) => void; sections: Section[]; n: number; onApply: () => void }) {
  const t = useTranslations("explore.searchBar");
  return (
    <div role="dialog" aria-label={t("filters")} className="material-panel max-h-[min(70vh,640px)] w-[min(520px,calc(100vw-32px))] overflow-y-auto rounded-(--card-radius) p-5 text-left">
      <div className="mb-4">
        <h2 className="text-h3 text-ink">{view === "places" ? t("filters") : t("filterHouses")}</h2>
        {view !== "places" && <p className="mt-0.5 text-small text-muted">{t("filterHousesNote")}</p>}
      </div>
      {/* Two columns (Houses: price and free spots left, Crew or Hosted and language right), what spans both below. */}
      <div className="grid grid-cols-2 gap-x-8">
        <SectionRows sections={sections.filter((s) => s.col === "left")} onPick={(it) => setDraft(it.patch(draft))} />
        <SectionRows sections={sections.filter((s) => s.col === "right")} onPick={(it) => setDraft(it.patch(draft))} />
      </div>
      {sections.some((s) => s.col === "full") && (
        <div className="mt-5">
          <SectionRows sections={sections.filter((s) => s.col === "full")} onPick={(it) => setDraft(it.patch(draft))} />
        </div>
      )}
      <div className="mt-6 flex items-center justify-between gap-4">
        <button type="button" onClick={() => setDraft(clearDetail(view, draft))} className="text-body text-muted underline-offset-4 hover:text-ink hover:underline">
          {t("clear")}
        </button>
        <Button disabled={n === 0} onClick={onApply}>
          {t(view === "places" ? "showPlaces" : "showHouses", { count: n })}
        </Button>
      </div>
    </div>
  );
}

/** The Houses' panel (CLAUDE.md "Such- und Filter-Panel"): two columns – WHERE over WHEN, WHO over WHAT; each a small caps title, its groups
 *  under it with small grey headings, apart only by space. */
const HOUSE_COLUMNS: readonly (readonly { title: string; groups: readonly (string | readonly string[])[] }[])[] = [
  [
    { title: "where", groups: ["where"] },
    { title: "when", groups: ["when", "stay", "price"] },
  ],
  [
    { title: "who", groups: ["crew", ["people", "language"]] },
    { title: "what", groups: ["theme", ["work", "type"]] },
  ],
];
const MORPH_MS = 320;
const CONTENT_DELAY_MS = 80;
/** The budget's steps: €100 a bar from €300, the last "€1,500+". */
const BUDGET = { min: 300, max: 1500, step: 50, bucket: 100 } as const;
const SUGGESTIONS = 6;

/**
 * The Houses' search and filter panel (CLAUDE.md "Such- und Filter-Panel", from 744px). It lies UNDER the top bar (12px below it; the
 * capsules, the lens and ♡ stay free), as wide as the page, down to just above the tab bar. It opens as a circle mask from the lens's centre
 * (clip-path circle(), the button's radius → full, 320ms ease-out), the content fades in 80ms later; it closes backwards into the button
 * (the scrim, Esc, the lens, "Show n houses"). Opaque (white, dark graphite), a black 40 % scrim under the bar. On top a search field
 * (cities, themes, hosts – a pick sets the filter); below WHERE · WHEN | WHO · WHAT without scrolling at 1469 × 776. A draft until
 * "Show n houses" (the live count).
 */
function HousesPanel({ draft, setDraft, sections, n, onApply, onClose, anchor, closeRef }: { draft: SearchState; setDraft: (s: SearchState) => void; sections: Section[]; n: number; onApply: () => void; onClose: () => void; anchor: React.RefObject<HTMLDivElement | null>; closeRef?: React.RefObject<(() => void) | null> }) {
  const t = useTranslations("explore.searchBar");
  const td = useTranslations("explore.searchBar.detail");
  const panelRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const scrimRef = useRef<HTMLDivElement>(null);
  const closing = useRef(false);
  const months = sections.find((x) => x.key === "when")?.items.map((it) => it.key) ?? [];
  const e = draft.ex;

  /** The circle from the lens's centre: the button's radius → over the whole panel. */
  const mask = (): [string, string] | null => {
    const el = panelRef.current;
    const lens = document.querySelector("[data-filter-toggle]");
    if (!el || !lens || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return null;
    const p = el.getBoundingClientRect();
    const b = lens.getBoundingClientRect();
    const cx = b.left + b.width / 2 - p.left;
    const cy = b.top + b.height / 2 - p.top;
    const far = Math.max(...[[0, 0], [p.width, 0], [0, p.height], [p.width, p.height]].map(([x, y]) => Math.hypot(x - cx, y - cy)));
    return [`circle(${b.height / 2}px at ${cx}px ${cy}px)`, `circle(${Math.ceil(far)}px at ${cx}px ${cy}px)`];
  };
  useLayoutEffect(() => {
    const m = mask();
    panelRef.current?.animate(m ? [{ clipPath: m[0] }, { clipPath: m[1] }] : [{ opacity: 0 }, { opacity: 1 }], { duration: MORPH_MS, easing: "ease-out" });
    contentRef.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: MORPH_MS - CONTENT_DELAY_MS, delay: CONTENT_DELAY_MS, easing: "ease-out", fill: "backwards" });
    scrimRef.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: MORPH_MS, easing: "ease-out" });
  }, []);
  /** Backwards into the button, then `then`. */
  const close = (then: () => void = onClose) => {
    if (closing.current) return;
    closing.current = true;
    const m = mask();
    contentRef.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: CONTENT_DELAY_MS, easing: "ease-in", fill: "forwards" });
    scrimRef.current?.animate([{ opacity: 1 }, { opacity: 0 }], { duration: MORPH_MS, easing: "ease-in", fill: "forwards" });
    const anim = panelRef.current?.animate(m ? [{ clipPath: m[1] }, { clipPath: m[0] }] : [{ opacity: 1 }, { opacity: 0 }], { duration: MORPH_MS, easing: "ease-in", fill: "forwards" });
    if (anim) anim.onfinish = then;
    else then();
  };
  useEffect(() => {
    if (!closeRef) return;
    closeRef.current = () => close();
    return () => {
      closeRef.current = null;
    };
  });
  useOutside(true, () => close(), anchor, panelRef);

  const section = (key: string) => sections.find((x) => x.key === key);
  const group = (key: string): ReactNode => {
    const sec = section(key);
    if (!sec) return null;
    let body: ReactNode;
    if (key === "when") body = <MonthRange months={months} value={e.when} onChange={(when) => setDraft(ex({ when })(draft))} />;
    else if (key === "stay")
      body = (
        <div role="radiogroup" aria-label={sec.title} className="flex w-full gap-1.5">
          {sec.items.map((it) => (
            <button key={it.key} type="button" role="radio" aria-checked={it.on} data-on={it.on || undefined} onClick={() => setDraft(it.patch(draft))} className={cn(CHIP, "flex-1 justify-center px-2")}>
              {it.label}
            </button>
          ))}
        </div>
      );
    else if (key === "price") body = <BudgetRange value={e.budget} onChange={(budget) => setDraft(ex({ budget })(draft))} label={sec.title} />;
    else body = <Capsules items={sec.items} onPick={(it) => setDraft(it.patch(draft))} />;
    return (
      <div key={key} className="flex min-w-0 flex-col gap-1.5">
        <h4 className="text-small font-semibold text-muted">{sec.title}</h4>
        {body}
      </div>
    );
  };

  return createPortal(
    <>
      <div ref={scrimRef} aria-hidden data-filter-scrim className="fixed inset-0 z-[38] bg-(--scrim-filter)" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={t("filterHouses")}
        data-houses-filter
        className="fixed bottom-(--tabbar-safe) left-1/2 top-[calc(var(--band-h)+12px+var(--float-top-h,var(--float-height))+12px)] z-[39] flex w-[min(1600px,calc(100vw-2*var(--page-gutter)))] -translate-x-1/2 flex-col overflow-hidden rounded-(--card-radius) bg-(--surface) text-left shadow-(--shadow-float)"
      >
        <div ref={contentRef} className="flex min-h-0 flex-1 flex-col">
          <div className="shrink-0 px-8 pt-5">
            <PanelSearch draft={draft} setDraft={setDraft} />
          </div>
          <div className="grid min-h-0 flex-1 grid-cols-2 gap-x-14 overflow-y-auto overscroll-contain px-8 pt-4">
            {HOUSE_COLUMNS.map((col, i) => (
              <div key={i} className="flex min-w-0 flex-col gap-5">
                {col.map((part) => (
                  <section key={part.title} className="flex flex-col gap-2">
                    <h3 className="text-eyebrow uppercase text-ink">{td(`part.${part.title}` as "part.where")}</h3>
                    {part.groups.map((g) =>
                      typeof g === "string" ? (
                        group(g)
                      ) : (
                        <div key={g.join("-")} className="grid grid-cols-2 gap-x-6">
                          {g.map(group)}
                        </div>
                      ),
                    )}
                  </section>
                ))}
              </div>
            ))}
          </div>
          <div className="flex shrink-0 items-center justify-between gap-4 px-8 pb-4 pt-3">
            <button type="button" onClick={() => setDraft(clearDetail("houses", draft))} className="text-body text-muted underline-offset-4 hover:text-ink hover:underline">
              {t("clear")}
            </button>
            <Button disabled={n === 0} onClick={() => close(() => (onApply(), onClose()))}>
              {t("showHouses", { count: n })}
            </Button>
          </div>
        </div>
      </div>
    </>,
    document.body,
  );
}

/** The panel's search: a big capsule field; typing lists cities, themes and hosts from the Houses – a pick sets the filter (into the draft). */
function PanelSearch({ draft, setDraft }: { draft: SearchState; setDraft: (s: SearchState) => void }) {
  const t = useTranslations("explore.searchBar.detail");
  const tModel = useTranslations("house.model");
  const format = useFormat();
  const store = useStore();
  const phase = usePlatformPhase();
  const [q, setQ] = useState("");
  const houses = useMemo(() => getVisibleHouses(store.stays, phase), [store.stays, phase]);
  const e = draft.ex;
  const hits = useMemo(() => {
    const text = foldPlace(q.trim().toLowerCase());
    if (!text) return [];
    const has = (label: string) => foldPlace(label.toLowerCase()).includes(text);
    const cities = [...new Set(houses.map(regionOfStay))].filter(has).map((c) => ({ key: `city-${c}`, kind: t("kindCity"), label: c, patch: ex({ regions: e.regions.includes(c) ? e.regions : [...e.regions, c] }) }));
    const themes = themeOptionsOf(houses)
      .map((o) => ({ o, label: o.lifestyle ? tModel(`lifestyles.${o.lifestyle}.name`) : format.vibe(o.vibe!) }))
      .filter(({ label }) => has(label))
      .map(({ o, label }) => ({ key: `theme-${o.id}`, kind: t("kindTheme"), label, patch: ex({ lifestyles: o.lifestyle && !e.lifestyles.includes(o.lifestyle) ? [...e.lifestyles, o.lifestyle] : e.lifestyles, vibes: o.vibe && !e.vibes.includes(o.vibe) ? [...e.vibes, o.vibe] : e.vibes, sub: null }) }));
    const hostIds = [...new Set(houses.map((h) => h.hostId))];
    const hosts = hostIds
      .map((id) => findUser(store, id))
      .filter((u): u is NonNullable<typeof u> => !!u && has(u.name))
      .map((u) => ({ key: `host-${u.id}`, kind: t("kindHost"), label: u.name.split(" ")[0], patch: ex({ host: u.id }) }));
    return [...cities, ...themes, ...hosts].slice(0, SUGGESTIONS);
  }, [q, houses, e, store, t, tModel, format]);
  const pick = (patch: Patch) => {
    setDraft(patch(draft));
    setQ("");
  };
  return (
    <div className="relative">
      <label className="relative block">
        <span className="sr-only">{t("searchLabel")}</span>
        <Search aria-hidden className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted" strokeWidth={2} />
        <input
          type="search"
          value={q}
          onChange={(ev) => setQ(ev.target.value)}
          onKeyDown={(ev) => {
            if (ev.key === "Enter" && hits[0]) {
              ev.preventDefault();
              pick(hits[0].patch);
            }
          }}
          placeholder={t("searchPlaceholder")}
          className="h-12 w-full rounded-full bg-(--search-chip) pl-12 pr-5 text-body-lg text-ink outline-none transition-colors placeholder:text-muted focus-visible:ring-2 focus-visible:ring-(--focus-ring) [&::-webkit-search-cancel-button]:hidden"
        />
      </label>
      {q.trim() !== "" && (
        <ul className="absolute inset-x-0 top-[calc(100%+6px)] z-10 overflow-hidden rounded-(--card-radius) bg-(--surface) py-2 shadow-(--shadow-float)">
          {hits.length === 0 ? (
            <li className="px-5 py-2 text-body text-muted">{t("searchNone")}</li>
          ) : (
            hits.map((h) => (
              <li key={h.key}>
                <button type="button" onClick={() => pick(h.patch)} className="flex w-full items-center justify-between gap-4 px-5 py-2.5 text-left text-body text-ink hover:bg-(--search-chip)">
                  {h.label}
                  <span className="text-small text-muted">{h.kind}</span>
                </button>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}

/**
 * The budget (CLAUDE.md "Such- und Filter-Panel"): a small bar chart – Houses per €100 step (€300 … €1,500+) from the Houses' price per
 * person – and under it a range slider with two thumbs over the chart's full width; right the range ("€400 – €900") or "Any". Bars inside
 * the range strong (the text colour – graphite, dark light), outside faint.
 */
function BudgetRange({ value, onChange, label }: { value: { min: number; max: number } | null; onChange: (v: { min: number; max: number } | null) => void; label: string }) {
  const t = useTranslations("explore.searchBar.detail");
  const price = usePlacePrice();
  const store = useStore();
  const phase = usePlatformPhase();
  const houses = useMemo(() => getVisibleHouses(store.stays, phase), [store.stays, phase]);
  const lo = value ? Math.max(BUDGET.min, value.min) : BUDGET.min;
  const hi = value ? Math.min(BUDGET.max, value.max) : BUDGET.max;
  const buckets = useMemo(() => {
    const steps = Array.from({ length: (BUDGET.max - BUDGET.min) / BUDGET.bucket + 1 }, (_, i) => BUDGET.min + i * BUDGET.bucket);
    const counts = steps.map(() => 0);
    for (const h of houses) {
      const p = eurRange(h)?.min;
      if (p === undefined) continue;
      const i = Math.min(steps.length - 1, Math.max(0, Math.floor((p - BUDGET.min) / BUDGET.bucket)));
      counts[i] += 1;
    }
    return steps.map((from, i) => ({ from, count: counts[i] }));
  }, [houses]);
  const top = Math.max(1, ...buckets.map((b) => b.count));
  const set = (min: number, max: number) => onChange(min <= BUDGET.min && max >= BUDGET.max ? null : { min, max: max >= BUDGET.max ? OPEN_MAX : max });
  const text = !value ? t("priceAny") : hi >= BUDGET.max ? t("priceFrom", { price: price(lo, "EUR") }) : t("priceRange", { from: price(lo, "EUR"), to: price(hi, "EUR") });
  return (
    <div className="flex items-end gap-5">
      <div className="min-w-0 flex-1">
        <div aria-hidden className="flex h-12 items-end gap-0.5">
          {buckets.map((b) => {
            const inside = b.from + BUDGET.bucket > lo && (hi >= BUDGET.max || b.from <= hi);
            return <span key={b.from} className={cn("flex-1 rounded-t-[3px] transition-colors duration-150", inside ? "bg-ink" : "bg-ink/15")} style={{ height: `${Math.max(4, (b.count / top) * 100)}%` }} />;
          })}
        </div>
        <div className="range-dual mt-1">
          <span aria-hidden className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-ink/12" />
          <span aria-hidden className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-ink" style={{ left: `${((lo - BUDGET.min) / (BUDGET.max - BUDGET.min)) * 100}%`, right: `${100 - ((hi - BUDGET.min) / (BUDGET.max - BUDGET.min)) * 100}%` }} />
          <input type="range" aria-label={t("priceMin", { label })} min={BUDGET.min} max={BUDGET.max} step={BUDGET.step} value={lo} onChange={(ev) => set(Math.min(Number(ev.target.value), hi - BUDGET.step), hi)} />
          <input type="range" aria-label={t("priceMax", { label })} min={BUDGET.min} max={BUDGET.max} step={BUDGET.step} value={hi} onChange={(ev) => set(lo, Math.max(Number(ev.target.value), lo + BUDGET.step))} />
        </div>
      </div>
      <span className="w-36 shrink-0 pb-0.5 text-right text-body font-semibold tabular-nums text-ink">{text}</span>
    </div>
  );
}
/** "€1,500+" means no upper limit. */
const OPEN_MAX = 1_000_000;

/**
 * The month bar (CLAUDE.md "Such- und Filter-Panel"): the next 12 months as one row, the year small above the first month of each year.
 * The first tap sets the start, the second the end, the months between marked (graphite); a tap on a marked month clears it. Under it the
 * range as words ("Feb – Apr 2027"). No days.
 */
function MonthRange({ months, value, onChange }: { months: string[]; value: { from: string; to: string } | null; onChange: (value: { from: string; to: string } | null) => void }) {
  const t = useTranslations("explore.searchBar.detail");
  const monthName = useMonthName();
  const [pending, setPending] = useState(false);
  const pick = (m: string) => {
    const marked = !!value && m >= value.from && m <= value.to;
    if (marked) {
      onChange(null);
      setPending(false);
    } else if (value && pending) {
      onChange(m < value.from ? { from: m, to: value.to } : { from: value.from, to: m });
      setPending(false);
    } else {
      onChange({ from: m, to: m });
      setPending(true);
    }
  };
  const words = !value
    ? t("anyMonth")
    : value.from === value.to
      ? monthName(value.from, true)
      : value.from.slice(0, 4) === value.to.slice(0, 4)
        ? t("monthRange", { from: monthName(value.from, "bare"), to: monthName(value.to, true) })
        : t("monthRange", { from: monthName(value.from, true), to: monthName(value.to, true) });
  return (
    <div className="flex flex-col gap-1.5">
      <div className="grid grid-cols-12 gap-0.5">
        {months.map((m, i) => (
          <span key={`y-${m}`} aria-hidden className="h-4 text-badge font-semibold text-muted">
            {i === 0 || m.endsWith("-01") ? m.slice(0, 4) : ""}
          </span>
        ))}
        {months.map((m) => {
          const on = !!value && m >= value.from && m <= value.to;
          return (
            <button
              key={m}
              type="button"
              aria-pressed={on}
              aria-label={monthName(m, true)}
              onClick={() => pick(m)}
              className={cn("h-10 min-w-0 rounded-lg text-small font-medium transition-colors duration-150", on ? "bg-(--chip-on-bg) text-(--chip-on-text)" : "bg-(--search-chip) text-ink hover:bg-(--search-chip-hover)")}
            >
              {monthName(m, "bare")}
            </button>
          );
        })}
      </div>
      <span className="text-small text-muted">{words}</span>
    </div>
  );
}

/**
 * Phones (CLAUDE.md "Such-Kapsel als Einstieg"): the same capsule at the bottom, floating right over the tab bar (the thumb's zone), as wide
 * as the bar: the wordmark · the question or the trip's summary (Houses → /go) or "Find a place" (Places → the full-screen place search) ·
 * ⚙ (the full-screen filters) · on Houses ♡ "Saved". The page keeps room for it (html[data-bottom-capsule], globals.css).
 */
function MobileSearch({ view, state, onApply, count, open, setOpen }: ToolsProps & { open: boolean; setOpen: (open: boolean) => void }) {
  const t = useTranslations("explore.searchBar");
  const tc = useTranslations("explore.capsule");
  const fields = useFields(view, state, "");
  const n = detailCount(view, state);
  const mounted = useHydrated();
  useEffect(() => {
    document.documentElement.setAttribute("data-bottom-capsule", "");
    return () => document.documentElement.removeAttribute("data-bottom-capsule");
  }, []);
  return (
    <>
      {mounted &&
        createPortal(
          <div data-bottom-search className="fixed inset-x-0 bottom-[calc(var(--tabbar-clear)+8px)] z-30 px-(--page-margin) md:hidden">
            <div role="search" className="material flex h-(--bar-h) items-center gap-1 rounded-full p-1">
              {/* Phones: no wordmark, the two doors with short labels, ⚙ and (Houses) ♡ on the right. */}
              {view === "houses" ? (
                <IntentSummary state={state} onApply={onApply} phone />
              ) : (
                <button type="button" onClick={() => setOpen(true)} className={cn(SEGMENT, "flex-1 px-2", fields[0].value && "font-semibold")}>
                  <MapPin aria-hidden className="size-4 shrink-0" strokeWidth={1.75} />
                  <span className="truncate">{fields[0].value ?? tc("findPlace")}</span>
                </button>
              )}
              <span aria-hidden className="h-5 w-px shrink-0 bg-ink/12" />
              <OpenSegment here={view === "places"} place={state.ex.place} phone />
              <button
                type="button"
                aria-label={n ? t("filtersCount", { count: n }) : t("filters")}
                onClick={() => setOpen(true)}
                className="relative flex size-9 shrink-0 items-center justify-center rounded-full text-ink hover:bg-(--search-field-hover)"
              >
                <SlidersHorizontal aria-hidden className="size-4.5" strokeWidth={2} />
                {n > 0 && <CountBadge n={n} />}
              </button>
              {view === "houses" && (
                <span className="shrink-0 [&_[data-saved-toggle]]:size-9">
                  <SavedToggle />
                </span>
              )}
            </div>
          </div>,
          document.body,
        )}
      {open && createPortal(<FullScreen view={view} state={state} onApply={onApply} count={count} onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}

function FullScreen({ view, state, onApply, count, onClose }: ToolsProps & { onClose: () => void }) {
  const t = useTranslations("explore.searchBar");
  const [draft, setDraft] = useState(state);
  const [query, setQuery] = useState("");
  const fields = useFields(view, draft, query);
  const details = useDetailSections(view, draft);
  useEffect(() => {
    const unlock = lockScroll();
    document.documentElement.setAttribute("data-dialog-open", "");
    return () => {
      unlock();
      document.documentElement.removeAttribute("data-dialog-open");
    };
  }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [onClose]);
  const n = count(draft);
  return (
    <div role="dialog" aria-modal="true" aria-label={t("openSearch")} className="fixed inset-0 z-[80] flex flex-col bg-(--bg) pt-(--safe-top)">
      <div className="flex items-center gap-2 px-(--page-margin) py-3">
        <button type="button" aria-label={t("back")} onClick={onClose} className="flex size-10 shrink-0 items-center justify-center rounded-full text-ink hover:bg-(--search-chip)">
          <ArrowLeft aria-hidden className="size-5" strokeWidth={2} />
        </button>
        <h2 className="text-h3 text-ink">{t("openSearch")}</h2>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-(--page-margin) pb-32">
        <div className="flex flex-col gap-6">
          {/* Houses: the trip comes from /go (the capsule) – only the filters here; Places: the place search too. */}
          {(view === "places" ? fields.slice(0, 1) : []).map((f) => (
            <section key={f.key} className="flex flex-col gap-2">
              <span className="text-small font-semibold text-muted">{f.key === "where" ? t("where") : f.title}</span>
              {f.key === "where" && <WhereInput value={query} onChange={setQuery} onEnter={() => f.items[0] && (setDraft(f.items[0].patch(draft)), setQuery(""))} />}
              {f.items.length ? <Capsules items={f.items} onPick={(it) => (setDraft(it.patch(draft)), setQuery(""))} /> : <p className="text-body text-muted">{t("noMatches", { text: query.trim() })}</p>}
            </section>
          ))}
        </div>
        <h2 className="mt-8 text-h3 text-ink">{t("filters")}</h2>
        <div className="mt-2 flex flex-col">
          {details.map((s) => (
            <details key={s.key} className="group border-b border-(--line) py-1" open={s.items.some((i) => i.on)}>
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between text-body font-medium text-ink [&::-webkit-details-marker]:hidden">
                {s.title}
                <span aria-hidden className="text-muted transition-transform group-open:rotate-180">⌄</span>
              </summary>
              <div className="pb-4">
                <Capsules items={s.items} onPick={(it) => setDraft(it.patch(draft))} />
              </div>
            </details>
          ))}
        </div>
      </div>
      <div className="fixed inset-x-0 bottom-0 flex items-center gap-4 bg-(--bg) px-(--page-margin) pt-3 pb-[calc(12px+var(--safe-bottom))] shadow-(--shadow-bar-foot)">
        <button type="button" onClick={() => setDraft(clearFields(clearDetail(view, draft)))} className="shrink-0 text-body text-muted underline-offset-4 hover:text-ink hover:underline">
          {t("clear")}
        </button>
        <Button
          className="flex-1"
          disabled={n === 0}
          onClick={() => {
            onApply(draft);
            onClose();
          }}
        >
          {t(view === "places" ? "showPlaces" : "showHouses", { count: n })}
        </Button>
      </div>
    </div>
  );
}

/**
 * The search for the Houses and Places tabs: the header's capsule (from 744px, portalled into SiteHeader's slot), the phones' "🔍 Search"
 * and full-screen search. `?open=filters` (a page without the search) and the header's field elsewhere (lib/exploreBridge.ts) open ⚙ – on
 * phones the full screen.
 */
export function ExploreTools(props: ToolsProps) {
  const headerSlot = useHeaderSlot();
  const [detailOpen, setDetailOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  useEffect(() => {
    const openFilters = () => (window.matchMedia("(min-width: 46.5rem)").matches ? setDetailOpen(true) : setMobileOpen(true));
    const url = new URL(window.location.href);
    if (url.searchParams.get("open") === "filters") {
      url.searchParams.delete("open");
      window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
      requestAnimationFrame(openFilters);
    }
    return registerFeed(openFilters);
  }, []);
  return (
    <>
      {headerSlot && createPortal(<ExploreBar {...props} detailOpen={detailOpen} setDetailOpen={setDetailOpen} />, headerSlot)}
      <MobileSearch {...props} open={mobileOpen} setOpen={setMobileOpen} />
    </>
  );
}

/** Pages that look for Houses but aren't the tabs (city pages): the same capsule; a pick leads to /houses with it set, ⚙ to its filters. */
export function ExploreBarNav() {
  const router = useRouter();
  const state: SearchState = { ex: EMPTY_FILTERS, pf: EMPTY_PLACE_FILTERS };
  const go = (s: SearchState) => router.push(`/houses${searchQuery(new URLSearchParams(), s)}`);
  return <ExploreBar view="houses" state={state} onApply={go} count={() => 1} detailOpen={false} setDetailOpen={() => router.push("/houses?open=filters")} />;
}

/**
 * The top bar inside the two flows (CLAUDE.md "Obere Leiste in den Abläufen", "Tab-Leiste in den Abläufen", from 744px): the same row as on
 * Explore – [Find my people · Open a House] (♡) – portalled into the header's slot; the flow's own half pressed in. The search capsule fades
 * out on arrival (opacity + width, 200ms) and back in on Houses when the flow is left; the rest stays centred. The other half switches straight
 * to the other flow; the pressed one leaves the flow (to Houses) – Open a House's draft saves itself, so there is no question.
 */
export function FlowBar({ flow }: { flow: "go" | "create" }) {
  const t = useTranslations("explore.capsule");
  const tFlow = useTranslations("explore.flowBar");
  const router = useRouter();
  const headerSlot = useHeaderSlot();
  const searchRef = useRef<HTMLSpanElement>(null);
  const leave = () => router.push("/houses");
  // Out on arrival; marks the way back so Houses fades it in again.
  useLayoutEffect(() => {
    const el = searchRef.current;
    if (el) fadeSearch(el, "out");
    return () => {
      flowLeftAt = Date.now();
    };
  }, [headerSlot]);
  if (!headerSlot) return null;
  return createPortal(
    <div role="navigation" aria-label={tFlow("label")} className="pointer-events-auto flex min-w-0 flex-nowrap items-center gap-2">
      <span ref={searchRef} inert className="flex shrink-0">
        <button
          type="button"
          data-search-toggle
          tabIndex={-1}
          aria-label={tFlow("search")}
          onClick={() => router.push("/houses?open=filters")}
          className="group material relative flex h-(--float-height) shrink-0 items-center rounded-full px-1.5 text-(--text)!"
        >
          <span className="flex h-8 items-center px-3.5">
            <LogoSearchMark />
          </span>
        </button>
      </span>
      <SplitCapsule
        leftPressed={flow === "go"}
        rightPressed={flow === "create"}
        left={
          <button type="button" aria-pressed={flow === "go"} onClick={() => (flow === "go" ? leave() : router.push("/go"))} className={FLOAT_SEGMENT}>
            <PeopleAccent aria-hidden className="size-4 shrink-0" />
            <span className="truncate">{t("findPeople")}</span>
          </button>
        }
        right={
          flow === "create" ? (
            <button type="button" aria-pressed onClick={leave} className={FLOAT_SEGMENT}>
              <HousePlusAccent aria-hidden className="size-4 shrink-0" />
              <span className="truncate">{t("openHouse")}</span>
            </button>
          ) : (
            <OpenSegment here={false} place={null} wide />
          )
        }
      />
    </div>,
    headerSlot,
  );
}

/** When a flow's bar went away last – Houses fades its search capsule back in if that was just now (a client navigation). */
let flowLeftAt = 0;

/** The search capsule out of (or back into) the row: opacity and width, 200ms; the row's 8px gap goes with it. Reduced motion: at once. */
function fadeSearch(el: HTMLElement, dir: "out" | "in") {
  const w = el.scrollWidth;
  const open = { width: `${w}px`, opacity: 1, marginRight: "0px" };
  const shut = { width: "0px", opacity: 0, marginRight: "-8px" };
  const frames = dir === "out" ? [open, shut] : [shut, open];
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  el.style.overflow = "hidden";
  const anim = el.animate(frames, { duration: reduce ? 0 : 200, easing: "ease-out", fill: dir === "out" ? "forwards" : "none" });
  if (dir === "in") anim.onfinish = () => (el.style.overflow = "");
}

/**
 * The shared capsule (CLAUDE.md "Geteilte Kapsel als Yin-Yang") – ONE component for Explore (Houses, Places) and both flows (FlowBar): two
 * shapes that interlock like a lying yin-yang – fully round outside, inside a soft S-curve (from 4 % right of the middle at the top, swinging
 * right in the upper half and left in the lower, to 4 % left of it at the foot), an even 4px gap along it. The paths are computed from the
 * capsule's own width and height (ResizeObserver, local px – also under the top bar's zoom); each shape its own SVG, the shadow a
 * drop-shadow on it so it follows the curve exactly (globals.css .split-shape). The pressed half (its flow open; or the click itself) shrinks
 * to 0.94 round its own middle – shape, words and icon together – with a weaker shadow; 180ms ease-out.
 */
function SplitCapsule({ left, right, leftPressed, rightPressed, onPressLeft, onPressRight }: { left: ReactNode; right: ReactNode; leftPressed: boolean; rightPressed: boolean; onPressLeft?: () => void; onPressRight?: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setSize((s) => (s && s.w === el.offsetWidth && s.h === el.offsetHeight ? s : { w: el.offsetWidth, h: el.offsetHeight }));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const paths = size ? yinYangPaths(size.w, size.h) : null;
  return (
    <div ref={ref} data-action-capsule className="relative grid h-(--float-height) min-w-0 grid-cols-2">
      <SplitHalf side="left" pressed={leftPressed} onPress={onPressLeft} path={paths?.left} size={size}>
        {left}
      </SplitHalf>
      <SplitHalf side="right" pressed={rightPressed} onPress={onPressRight} path={paths?.right} size={size}>
        {right}
      </SplitHalf>
    </div>
  );
}

/** The gap between the two shapes along the curve, px. */
const SPLIT_GAP = 4;

/** The two shapes' outlines in the capsule's own coordinates (w × h): round ends, the S-curve between them, the gap split half and half. */
function yinYangPaths(w: number, h: number): { left: string; right: string } {
  const r = h / 2;
  const x0 = w / 2;
  const a = 0.04 * w; // top 4 % right of the middle, foot 4 % left
  const k = 0.35 * h; // how far the curve swings out
  const d = 0.5 * k; // the tangent through the middle
  const e = 0.15 * h;
  const g = SPLIT_GAP / 2;
  const f = (n: number) => Math.round(n * 100) / 100;
  const curve = (o: number) => ({
    t: [x0 + a + o, 0],
    c1: [x0 + a + k + o, 0.15 * h],
    c2: [x0 + d + o, r - e],
    m: [x0 + o, r],
    c3: [x0 - d + o, r + e],
    c4: [x0 - a - k + o, 0.85 * h],
    b: [x0 - a + o, h],
  });
  const L = curve(-g);
  const R = curve(g);
  const p = (pt: number[]) => `${f(pt[0])} ${f(pt[1])}`;
  const left = `M ${p([r, 0])} L ${p(L.t)} C ${p(L.c1)} ${p(L.c2)} ${p(L.m)} C ${p(L.c3)} ${p(L.c4)} ${p(L.b)} L ${p([r, h])} A ${f(r)} ${f(r)} 0 0 1 ${p([r, 0])} Z`;
  const right = `M ${p(R.t)} L ${p([w - r, 0])} A ${f(r)} ${f(r)} 0 0 1 ${p([w - r, h])} L ${p(R.b)} C ${p(R.c4)} ${p(R.c3)} ${p(R.m)} C ${p(R.c2)} ${p(R.c1)} ${p(R.t)} Z`;
  return { left, right };
}

/**
 * One half: its column holds the words (centred in the half); its shape is an SVG as wide as the whole capsule, anchored at the half's outer
 * side, so the path's capsule coordinates fit. Shape inline (the dev server serves globals.css a save late); shadow, hover and motion in
 * globals.css (.split-half, .split-shape).
 */
function SplitHalf({ side, pressed, onPress, path, size, children }: { side: "left" | "right"; pressed: boolean; onPress?: () => void; path?: string; size: { w: number; h: number } | null; children: ReactNode }) {
  return (
    <div
      data-split-half
      data-side={side}
      data-pressed={pressed || undefined}
      onClickCapture={onPress}
      style={pressed ? { transform: "scale(0.94)" } : undefined}
      className="split-half relative flex min-w-0 items-center"
    >
      {path && size && (
        <svg aria-hidden className="split-shape pointer-events-none absolute top-0 z-0 overflow-visible" style={{ [side]: 0, width: size.w, height: size.h }} viewBox={`0 0 ${size.w} ${size.h}`}>
          <path d={path} fill="var(--split-face-bg, var(--float-surface))" />
        </svg>
      )}
      {children}
    </div>
  );
}
