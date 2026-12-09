"use client";

// Explore › Places (CLAUDE.md "Places für Nutzer", "Explore: Navigation und Werkzeuge getrennt"): /explore?view=places – only Place cards, in
// Explore's grid and card style; the normal feed stays Houses only. The header's middle is the navigation (Places active). Under the heading
// the view's own tools: "Search location" and "Filters" – type, rooms, price per room, pool, workspaces, months free – a draft until "Show N
// places". The filters are this view's alone (state here, so they never hang on in another view).
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { useMonthName } from "@/components/explore/SearchFields";
import { ViewSearchRow } from "@/components/explore/ViewSearchRow";
import { Container } from "@/components/layout/Container";
import { ExploreViewsRow, HeaderCenterNav } from "@/components/layout/header/HeaderCenter";
import { Button } from "@/components/ui/ActionButton";
import { PanelCapsule } from "@/components/ui/PanelCapsule";
import { Sheet } from "@/components/ui/Sheet";
import { EXPLORE_GRID } from "@/config/explore";
import { usePlatformPhase } from "@/config/platform";
import { convert, isCurrency } from "@/lib/currency";
import { availableMonthsOf, cheapestRoom, hasPool, placeLocation, publicPlaces, roomsOf } from "@/lib/simpuloPlaces";
import { useStore } from "@/lib/store";
import type { Place } from "@/lib/types";
import { PlaceCard, usePlacePrice } from "./PlaceCard";

type PlaceType = "house" | "apartment" | "loft";
interface PlaceFilters {
  types: PlaceType[];
  /** At least this many rooms */
  rooms: number | null;
  /** The cheapest room at most this (in EUR) */
  maxPrice: number | null;
  pool: boolean;
  /** At least this many workspaces */
  desks: number | null;
  /** Free in all of these months */
  months: string[];
}
const NO_FILTERS: PlaceFilters = { types: [], rooms: null, maxPrice: null, pool: false, desks: null, months: [] };
const ROOM_MINS = [4, 5, 6] as const;
const DESK_MINS = [3, 4, 5] as const;
/** Price steps per room and month (EUR) */
const PRICE_STEPS = [450, 600, 800, 1000] as const;

const countOf = (f: PlaceFilters) => f.types.length + (f.rooms ? 1 : 0) + (f.maxPrice ? 1 : 0) + (f.pool ? 1 : 0) + (f.desks ? 1 : 0) + f.months.length;

function matches(p: Place, f: PlaceFilters, text: string): boolean {
  const l = p.listing;
  if (!l) return false;
  if (text && !text.split(/\s+/).every((w) => [p.name, placeLocation(p), l.location.area, l.location.country].join(" ").toLowerCase().includes(w))) return false;
  if (f.types.length && !f.types.includes(l.type as PlaceType)) return false;
  if (f.rooms && roomsOf(p).length < f.rooms) return false;
  if (f.maxPrice && isCurrency(p.currency) && convert(cheapestRoom(p), p.currency, "EUR") > f.maxPrice) return false;
  if (f.pool && !hasPool(p)) return false;
  if (f.desks && l.workspace.desks < f.desks) return false;
  if (f.months.length) {
    const free = new Set(availableMonthsOf(p));
    if (!f.months.every((m) => free.has(m))) return false;
  }
  return true;
}

export function PlacesView({ headerSlot }: { headerSlot: HTMLElement | null }) {
  const t = useTranslations("simpuloPlaces");
  const store = useStore();
  // Before the launch the places are examples, like the mock Houses (CLAUDE.md "Plattform-Phase").
  const example = usePlatformPhase() === "prelaunch";
  const all = publicPlaces(store.places);
  const [text, setText] = useState("");
  const [filters, setFilters] = useState<PlaceFilters>(NO_FILTERS);
  const [open, setOpen] = useState(false);
  const query = text.trim().toLowerCase();
  const places = all.filter((p) => matches(p, filters, query));
  const countries = new Set(places.map((p) => p.listing?.location.country)).size;
  return (
    <div className="explore-root">
      {headerSlot && createPortal(<HeaderCenterNav active="places" />, headerSlot)}
      <Container className="pb-16 pt-8 split:pt-(--section-gap)">
        <ExploreViewsRow active="places" className="mb-4" />
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h1 className="text-section text-ink">{t("title")}</h1>
          {places.length > 0 && <p className="text-body text-muted">{t("summary", { count: places.length, countries })}</p>}
        </div>
        <p className="mt-2 max-w-[640px] text-body text-muted">{t("intro")}</p>
        <div className="mt-5">
          <ViewSearchRow view="places" value={text} onChange={setText} count={countOf(filters)} open={open} onFilters={() => setOpen(true)} />
        </div>
        {places.length === 0 ? (
          <p className="mt-8 text-body text-muted">{t("empty")}</p>
        ) : (
          <ul className={`${EXPLORE_GRID} mt-6`}>
            {places.map((place) => (
              <li key={place.id} className="min-w-0">
                <PlaceCard place={place} example={example} />
              </li>
            ))}
          </ul>
        )}
      </Container>
      <PlaceFilterSheet open={open} onClose={() => setOpen(false)} filters={filters} onApply={(f) => (setFilters(f), setOpen(false))} base={all} text={query} />
    </div>
  );
}

/** The Places view's filters – a draft, applied with "Show N places". */
function PlaceFilterSheet({ open, onClose, filters, onApply, base, text }: { open: boolean; onClose: () => void; filters: PlaceFilters; onApply: (f: PlaceFilters) => void; base: readonly Place[]; text: string }) {
  const t = useTranslations("simpuloPlaces.filters");
  const tc = useTranslations("simpuloPlaces.card");
  const monthName = useMonthName();
  const price = usePlacePrice();
  const [draft, setDraft] = useState(filters);
  const [was, setWas] = useState(open);
  if (open !== was) {
    setWas(open);
    if (open) setDraft(filters);
  }
  const months = useMemo(() => [...new Set(base.flatMap(availableMonthsOf))].toSorted().slice(0, 12), [base]);
  const count = base.filter((p) => matches(p, draft, text)).length;
  const toggle = <T,>(list: readonly T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const row = (label: string, children: React.ReactNode) => (
    <div className="flex flex-col gap-2">
      <span className="text-nav font-semibold text-ink">{label}</span>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
  return (
    <Sheet
      variant="panel"
      open={open}
      onClose={onClose}
      title={t("title")}
      footer={
        <div className="flex items-center justify-between gap-4 px-6 py-4">
          <button type="button" onClick={() => setDraft(NO_FILTERS)} className="text-body text-muted underline-offset-4 hover:text-ink hover:underline">
            {t("clear")}
          </button>
          <Button onClick={() => onApply(draft)} disabled={count === 0}>
            {t("show", { count })}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-5 px-6 pb-6">
        {row(t("type"), (["house", "apartment", "loft"] as const).map((v) => (
          <PanelCapsule key={v} on={draft.types.includes(v)} aria-pressed={draft.types.includes(v)} onClick={() => setDraft({ ...draft, types: toggle(draft.types, v) })}>
            {tc(`types.${v}`)}
          </PanelCapsule>
        )))}
        {row(t("rooms"), ROOM_MINS.map((n) => (
          <PanelCapsule key={n} on={draft.rooms === n} aria-pressed={draft.rooms === n} onClick={() => setDraft({ ...draft, rooms: draft.rooms === n ? null : n })}>
            {t("atLeast", { count: n })}
          </PanelCapsule>
        )))}
        {row(t("price"), PRICE_STEPS.map((n) => (
          <PanelCapsule key={n} on={draft.maxPrice === n} aria-pressed={draft.maxPrice === n} onClick={() => setDraft({ ...draft, maxPrice: draft.maxPrice === n ? null : n })}>
            {t("upTo", { price: price(n, "EUR") })}
          </PanelCapsule>
        )))}
        {row(t("pool"), (
          <PanelCapsule on={draft.pool} aria-pressed={draft.pool} onClick={() => setDraft({ ...draft, pool: !draft.pool })}>
            {t("withPool")}
          </PanelCapsule>
        ))}
        {row(t("desks"), DESK_MINS.map((n) => (
          <PanelCapsule key={n} on={draft.desks === n} aria-pressed={draft.desks === n} onClick={() => setDraft({ ...draft, desks: draft.desks === n ? null : n })}>
            {t("atLeast", { count: n })}
          </PanelCapsule>
        )))}
        {row(t("months"), months.map((m) => (
          <PanelCapsule key={m} on={draft.months.includes(m)} aria-pressed={draft.months.includes(m)} onClick={() => setDraft({ ...draft, months: toggle(draft.months, m) })}>
            {monthName(m, true)}
          </PanelCapsule>
        )))}
      </div>
    </Sheet>
  );
}
