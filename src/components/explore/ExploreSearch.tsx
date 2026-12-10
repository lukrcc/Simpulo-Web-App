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
import { ArrowLeft, CalendarDays, MapPin, Search, SlidersHorizontal, Sparkles, Users, X, type LucideIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useMonthName } from "@/components/explore/SearchFields";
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
import { EMPTY_FILTERS, HOUSE_TYPE_KEYS, SEARCH_LENGTH_KEYS, SPOTS_MINS, withFilters, type ExploreFilters, type LengthKey } from "@/lib/exploreFilters";
import { useHeaderSlot, useMobileSlot } from "@/lib/headerSlot";
import { DESK_MINS, EMPTY_PLACE_FILTERS, FITS_SIZES, PLACE_TYPE_KEYS, placeDetailCount, ROOM_MINS, ROOM_PRICE_STEPS, withPlaceFilters, type PlaceFilters } from "@/lib/placeFilters";
import { publicPlaces } from "@/lib/simpuloPlaces";
import { useStore } from "@/lib/store";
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
const LANGUAGES_SHOWN = 6;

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
  const languages = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of getVisibleHouses(store.stays, phase)) if (s.language) counts.set(s.language, (counts.get(s.language) ?? 0) + 1);
    return [...counts].toSorted((a, b) => b[1] - a[1]).slice(0, LANGUAGES_SHOWN).map(([code]) => code);
  }, [store.stays, phase]);
  const e = state.ex;
  const f = state.pf;
  if (view === "houses")
    return [
      { key: "price", col: "left", title: t("price"), items: HOUSE_PRICE_STEPS.map((n) => ({ key: String(n), label: t("upTo", { price: price(n, "EUR") }), on: e.budget?.max === n && e.budget.min === 0, patch: ex({ budget: e.budget?.max === n && e.budget.min === 0 ? null : { min: 0, max: n } }) })) },
      { key: "spots", col: "left", title: t("spots"), items: SPOTS_MINS.map((n) => ({ key: String(n), label: t("atLeast", { count: n }), on: e.spots === n, patch: ex({ spots: e.spots === n ? null : n }) })) },
      { key: "type", col: "right", title: t("type"), items: HOUSE_TYPE_KEYS.map((k) => ({ key: k, label: t(k), on: e.houseType === k, patch: ex({ houseType: e.houseType === k ? null : k }) })) },
      { key: "language", col: "right", title: t("language"), items: languages.map((code) => ({ key: code, label: format.language(code), on: e.languages.includes(code), patch: ex({ languages: toggle(e.languages, code) }) })) },
      // People: Houses with someone from Your people inside · a verified host.
      {
        key: "people",
        col: "full",
        title: t("people"),
        items: [
          { key: "friends", label: t("friendsInside"), on: e.friendsInside, patch: ex({ friendsInside: !e.friendsInside }) },
          { key: "verified", label: t("verifiedHost"), on: e.verifiedOnly, patch: ex({ verifiedOnly: !e.verifiedOnly }) },
        ],
      },
    ].filter((s) => s.items.length > 0) as Section[];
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
  return [e.budget !== null, e.spots !== null, e.houseType !== null, e.languages.length > 0, e.who !== null, e.age !== null, e.accommodation !== null, e.hostExperience !== null, e.verifiedOnly, e.lifestyles.length > 0, e.hostOffers, e.depth !== null, e.crewSizes.length > 0, e.friendsInside].filter(Boolean).length;
}

/** The ⚙ filters cleared (the fields stay). */
function clearDetail(view: SearchView, s: SearchState): SearchState {
  if (view === "places") return { ...s, pf: { ...EMPTY_PLACE_FILTERS, fits: s.pf.fits } };
  const e = s.ex;
  return { ...s, ex: { ...EMPTY_FILTERS, vibes: e.vibes, place: e.place, month: e.month, lengths: e.lengths, text: e.text, host: e.host, sub: e.sub, sort: e.sort } };
}

/** The fields cleared (the ⚙ filters stay). */
function clearFields(s: SearchState): SearchState {
  return { ex: { ...s.ex, vibes: [], place: null, month: null, lengths: s.ex.lengths.filter((l) => !SEARCH_LENGTH_KEYS.includes(l)), text: null, host: null, sub: null }, pf: { ...s.pf, fits: null } };
}

// ---------------------------------------------------------------------------------------------------------------------------------------

/** A chip in the panels: grey ground (black 6 %, dark white 10 %), hover a step darker, chosen dark with white words. */
const CHIP =
  "inline-flex h-10 items-center rounded-full bg-(--search-chip) px-4 text-nav font-medium text-ink transition-colors duration-150 hover:bg-(--search-chip-hover) data-on:bg-(--chip-on-bg) data-on:text-(--chip-on-text) focus-visible:outline-2 focus-visible:outline-(--focus-ring)";
/** Each field's icon. */
const FIELD_ICON: Record<FieldKey, LucideIcon> = { where: MapPin, when: CalendarDays, theme: Sparkles, size: Users };

/** Capsules with a ground, wrapping. */
function Capsules({ items, onPick }: { items: Item[]; onPick: (item: Item) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((it) => (
        <button key={it.key} type="button" aria-pressed={it.on} data-on={it.on || undefined} onClick={() => onPick(it)} className={CHIP}>
          {it.label}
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
    <span aria-hidden className="absolute -right-0.5 -top-0.5 flex size-4.5 items-center justify-center rounded-full bg-accent text-badge font-semibold leading-none text-on-signal tabular-nums">
      {n}
    </span>
  );
}

/** The header's capsule (from 744px): three fields and ⚙. */
export function ExploreBar({ view, state, onApply, count, detailOpen, setDetailOpen }: ToolsProps & { detailOpen: boolean; setDetailOpen: (open: boolean) => void }) {
  const t = useTranslations("explore.searchBar");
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
  return (
    // The fields inside the header's search capsule (CLAUDE.md "Header als schwebende Kapseln": the capsule – glass, 52px, the wordmark –
    // is SiteHeader's): three fields with icon + words, fine lines between, ⚙ round at the right end. Not positioned itself – the panels take
    // the capsule's width.
    <div ref={rootRef} role="search" className="flex h-9 min-w-0 items-center gap-1">
      {fields.map((f) => (
        <Fragment key={f.key}>
          <span className={cn("relative flex h-9 min-w-0 shrink items-center rounded-full transition-[background-color,box-shadow] duration-150", open === f.key ? "bg-(--search-field-open) shadow-(--search-field-open-shadow)" : "hover:bg-(--search-field-hover)")}>
            <button
              type="button"
              aria-expanded={open === f.key}
              aria-haspopup="dialog"
              onClick={() => (setOpen(open === f.key ? null : f.key), setQuery(""), setDetailOpen(false))}
              className={cn("flex h-full min-w-0 items-center justify-center gap-2 rounded-full px-4 text-body", f.value ? "font-semibold text-ink" : open === f.key ? "text-ink" : "text-muted")}
            >
              {(() => {
                const Icon = FIELD_ICON[f.key];
                return <Icon aria-hidden className="size-4 shrink-0 text-muted" strokeWidth={1.75} />;
              })()}
              <span className="truncate">{f.value ?? f.placeholder}</span>
            </button>
            {f.value && (
              <button type="button" aria-label={t("clearField", { label: f.value })} data-no-tooltip data-tap="none" onClick={() => onApply(f.clear(state))} className="mr-1.5 flex size-5 shrink-0 items-center justify-center rounded-full text-muted hover:text-ink">
                <X aria-hidden className="size-3.5" strokeWidth={2.25} />
              </button>
            )}
          </span>
        </Fragment>
      ))}
      <button
        type="button"
        aria-label={n ? t("filtersCount", { count: n }) : t("filters")}
        aria-expanded={detailOpen}
        onClick={() => (setDetailOpen(!detailOpen), setOpen(null))}
        className={cn("relative flex size-9 shrink-0 items-center justify-center rounded-full bg-(--search-chip) text-ink transition-colors hover:bg-(--search-chip-hover)", detailOpen && "bg-(--search-chip-hover)")}
      >
        <SlidersHorizontal aria-hidden className="size-4.5" strokeWidth={2} />
        {n > 0 && <CountBadge n={n} />}
      </button>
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
      {detailOpen && <DetailPanel view={view} state={state} onApply={onApply} count={count} onClose={() => setDetailOpen(false)} anchor={rootRef} />}
    </div>
  );
}

/** ⚙'s panel under the capsule: the view's filters, a draft until "Show n". */
function DetailPanel({ view, state, onApply, count, onClose, anchor }: ToolsProps & { onClose: () => void; anchor: React.RefObject<HTMLDivElement | null> }) {
  const t = useTranslations("explore.searchBar");
  const [draft, setDraft] = useState(state);
  const sections = useDetailSections(view, draft);
  useOutside(true, onClose, anchor);
  const n = count(draft);
  return (
    <div role="dialog" aria-label={t("filters")} className={PANEL}>
      <h2 className="mb-4 text-h3 text-ink">{t("filters")}</h2>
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
        <Button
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

/** Phones: the capsule "🔍 Search" in the header (with the count of what's on) and the full-screen search it opens. */
function MobileSearch({ view, state, onApply, count, open, setOpen }: ToolsProps & { open: boolean; setOpen: (open: boolean) => void }) {
  const t = useTranslations("explore.searchBar");
  const slot = useMobileSlot();
  const fields = useFields(view, state, "");
  const n = fields.filter((f) => f.value).length + detailCount(view, state);
  return (
    <>
      {slot &&
        createPortal(
          <button type="button" aria-label={n ? t("openSearchCount", { count: n }) : t("openSearch")} onClick={() => setOpen(true)} className="relative flex h-10 items-center gap-2 rounded-full bg-(--header-pill) pl-3.5 pr-4 text-nav font-medium text-(--header-fg)">
            <Search aria-hidden className="size-4.5" strokeWidth={2} />
            {t("openSearch")}
            {n > 0 && <CountBadge n={n} />}
          </button>,
          slot,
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
          {fields.map((f) => (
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
