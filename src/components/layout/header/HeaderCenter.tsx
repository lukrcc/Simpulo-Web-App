"use client";

// The header's middle from 1100px (CLAUDE.md "Kopfleiste nur Text"): "Getaways · Search · Themes · Filters" – words only, no icons, no
// arrows; an open entry in the full text colour with a soft surface, an active Getaways filter semibold (no line between them, no count on Filters – the active filters show as chips on the page) – plain words, no capsules, centred between the logo and the right group. Explore passes its filter state
// (ExploreFeed portals it into the bar's slot); every other page gets HeaderCenterNav, whose entries lead to Explore.
import type { PanelHandlers } from "./HeaderPanel";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useLayoutEffect, useMemo, useRef, useState, type Ref } from "react";
import { BarCategories } from "@/components/explore/Filters";
import { SearchField } from "@/components/explore/SearchFields";
import { VIBE_ICONS } from "@/config/explore";
import { useFormat } from "@/i18n/format";
import { VIBES } from "@/lib/catalog";
import { cn } from "@/lib/utils";
import { SlidersHorizontal } from "lucide-react";
import { usePlacesVisible } from "@/components/places/usePlacesVisible";
import { HEADER_TOOL, hdrItem, hdrViewsRow } from "./headerItem";

/** Room kept between the middle and each side group. */
const CENTER_AIR = 24;
/** How many steps the middle can move together (0 = as it is). */
const SQUEEZE_STEPS = 3;

/** The Short Trips results: Explore with the length filter "up to 5 nights". */
const SHORT_TRIPS_HREF = "/explore?len=weekend";

export interface HeaderCenterProps {
  place: string | null;
  month: string | null;
  onWhereWhen: (change: {
    place?: string | null;
    month?: string | null;
  }) => void;
  /** The sheet closed (the other pages go to Explore with a place chosen) */
  onWhereWhenClose?: () => void;
  autoOpen?: boolean;
  /** The Short Trips results are what's shown (the link's active state) */
  shortTrips: boolean;
  /** On Explore itself: show the Short Trips results in place (its filters don't follow a link to the same page); elsewhere the link navigates */
  onShortTrips?: () => void;
  vibes: readonly string[];
  sub: string | null;
  onTheme: (vibe: string | null) => void;
  onSubTheme: (parent: string, sub: string) => void;
  filterCount: number;
  filtersOpen?: boolean;
  onFilters: () => void;
  /** Filters' hover and click from the page's header panel (useHeaderPanel); without, a click calls onFilters */
  filtersTrigger?: PanelHandlers["trigger"];
  /** The element All filters' sheet hangs under */
  filtersRef?: Ref<HTMLSpanElement>;
  /** Explore › Places is shown (CLAUDE.md "Places für Nutzer") – the entry's active state */
  placesActive?: boolean;
  /** On Explore itself: back to the default view (Houses) in place; elsewhere "Houses" is a link to /explore */
  onHouses?: () => void;
}

/** A view in the bar: the one capsule component (.panel-cap), a little lower to sit in the 47px bar. */
const VIEW_CAP = "panel-cap h-9! px-3.5! text-nav!";
const TOOL = HEADER_TOOL;

/** Explore's Places view: only Place cards (components/places/PlacesView.tsx). */
const PLACES_HREF = "/explore?view=places";

export function HeaderCenter({ filtersRef, ...p }: HeaderCenterProps) {
  const t = useTranslations("explore");
  const tf = useTranslations("explore.filtersUi");
  const tThemes = useTranslations("explore.barThemes");
  const tPlaces = useTranslations("simpuloPlaces");
  const tv = useTranslations("explore.views");
  const placesVisible = usePlacesVisible();
  // Exactly one view is active: Places, else Short Trips, else a theme, else Houses (the handlers keep them apart).
  const shortTripsActive = p.shortTrips && !p.placesActive;
  const themeActive = !p.placesActive && !shortTripsActive && (p.vibes.length > 0 || Boolean(p.sub));
  const housesActive = !p.placesActive && !shortTripsActive && !themeActive;
  const format = useFormat();
  const options = useMemo(
    () =>
      VIBES.map((v) => ({
        value: v.key,
        label: format.vibe(v.key),
        icon: VIBE_ICONS[v.key],
      })),
    [format],
  );
  // Exactly centred (CLAUDE.md "Kopfleiste zentriert"): the middle may be as wide as the window less twice the wider side (logo or right
  // group) – too wide, it moves together step by step (globals.css [data-squeeze]: the entries tighter, in three steps) before the grid
  // would push it off the middle.
  const box = useRef<HTMLDivElement>(null);
  const [squeeze, setSqueeze] = useState(0);
  useLayoutEffect(() => {
    const el = box.current;
    const row = el?.closest<HTMLElement>("[data-header-row]");
    if (!el || !row) return;
    const fit = () => {
      const left = row.querySelector<HTMLElement>("[data-header-left]");
      const right = row.querySelector<HTMLElement>("[data-header-right]");
      if (!left || !right || !right.offsetWidth) return;
      const side = Math.max(left.offsetWidth, right.offsetWidth) + CENTER_AIR;
      const room = row.clientWidth - 2 * side;
      let level = 0;
      for (; level < SQUEEZE_STEPS; level++) {
        el.dataset.squeeze = String(level);
        if (el.scrollWidth <= room) break;
      }
      el.dataset.squeeze = String(level);
      setSqueeze(level);
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(row);
    const right = row.querySelector("[data-header-right]");
    if (right) observer.observe(right);
    return () => observer.disconnect();
  }, [p.place, p.month, p.vibes, p.sub]);
  return (
    <div
      ref={box}
      data-header-center
      data-squeeze={squeeze}
      // The one row of views in the bar (CLAUDE.md "Kopfleiste als Seitenwerkzeug" – the same as HeaderViews on the other tabs).
      className={hdrViewsRow}
    >
      {/* Views (CLAUDE.md "Explore: Ansichten und Werkzeuge"): Houses · Short Trips · Themes · Places as capsules, exactly one active (graphite,
          white words) – Houses is the default (Explore without a view parameter). */}
      <div role="group" aria-label={tv("label")} className="flex min-w-0 items-center gap-1.5">
        <Link
          href="/explore"
          aria-current={housesActive ? "page" : undefined}
          data-on={housesActive ? "" : undefined}
          onClick={(e) => {
            if (!p.onHouses) return;
            e.preventDefault();
            p.onHouses();
          }}
          className={VIEW_CAP}
        >
          {tv("houses")}
        </Link>
        {/* Short Trips is a view – a link to its results (CLAUDE.md "Short Trips als Link"); on Explore set in place. */}
        <Link
          href={SHORT_TRIPS_HREF}
          aria-current={shortTripsActive ? "page" : undefined}
          data-on={shortTripsActive ? "" : undefined}
          onClick={(e) => {
            if (!p.shortTrips) {
              if (!p.onShortTrips) return;
              e.preventDefault();
              p.onShortTrips();
              return;
            }
            e.preventDefault();
            window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
          }}
          className={VIEW_CAP}
        >
          {tf("shortTrips")}
        </Link>
        <BarCategories buttonClass={VIEW_CAP} label={tThemes("menuLabel")} themesLabel={tThemes("themes")} all={options}
          value={p.placesActive ? [] : p.vibes}
          sub={p.placesActive ? null : p.sub}
          onSelect={p.onTheme}
          onSelectSub={p.onSubTheme}
        />
        {/* Places (CLAUDE.md "Places für Nutzer"): the places owners list – a view of its own, never mixed into the Houses; only once there
            are enough of them (usePlacesVisible). */}
        {placesVisible && (
          <Link href={PLACES_HREF} aria-current={p.placesActive ? "page" : undefined} data-on={p.placesActive ? "" : undefined} className={VIEW_CAP}>
            {tPlaces("view")}
          </Link>
        )}
      </div>
      {/* Tools – quiet icons, they work inside the view shown and never change it: Search (Where · When, the same panel as before) and Filters. */}
      <div className="ml-3 flex items-center gap-0.5">
        <SearchField
          trigger="text"
          iconOnly
          place={p.place}
          month={p.month}
          onChange={p.onWhereWhen}
          onClose={p.onWhereWhenClose}
          autoOpen={p.autoOpen}
        />
        <span ref={filtersRef} className="contents">
          <button
            type="button"
            {...(p.filtersTrigger ?? { onClick: p.onFilters })}
            aria-expanded={p.filtersOpen}
            aria-haspopup="dialog"
            aria-label={p.filterCount > 0 ? tf("filtersCount", { count: p.filterCount }) : t("filters")}
            className={TOOL}
          >
            <SlidersHorizontal aria-hidden className="size-[18px]" strokeWidth={1.75} />
            {p.filterCount > 0 && <span aria-hidden className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-(--brand-action)" />}
          </button>
        </span>
      </div>
    </div>
  );
}

/** The start page and the result pages without Explore's own state: the entries lead to Explore with the choice set. */
export function HeaderCenterNav({ placesActive = false }: { placesActive?: boolean } = {}) {
  const router = useRouter();
  const [picked, setPicked] = useState<{
    place: string | null;
    month: string | null;
  }>({ place: null, month: null });
  // The latest choice for the close handler (the sheet calls onClose right after the month's onChange).
  const latest = useRef(picked);
  const go = (params: Record<string, string | null>) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v) q.set(k, v);
    router.push(q.size ? `/explore?${q}` : "/explore");
  };
  const reset = () => {
    latest.current = { place: null, month: null };
    setPicked(latest.current);
  };
  return (
    <HeaderCenter
      place={picked.place}
      month={picked.month}
      onWhereWhen={(change) => {
        const next = { ...latest.current, ...change };
        latest.current = next;
        setPicked(next);
        if ("month" in change) {
          reset();
          go({ place: next.place, month: next.month });
        }
      }}
      onWhereWhenClose={() => {
        if (latest.current.place) {
          const place = latest.current.place;
          reset();
          go({ place });
        }
      }}
      shortTrips={false}
      vibes={[]}
      sub={null}
      onTheme={(vibe) => go({ vibe })}
      onSubTheme={(parent, sub) => go({ vibe: parent, sub })}
      filterCount={0}
      onFilters={() => go({ open: "filters" })}
      placesActive={placesActive}
      onHouses={() => go({})}
    />
  );
}
