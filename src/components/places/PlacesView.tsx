"use client";

// The Places tab (CLAUDE.md "Places für Nutzer", "Navigation neu – Houses & Places"): /places – only Place cards, in Explore's grid.
// The search lives in the header (Houses | Places · the field · ⚙, components/explore/ExploreSearch.tsx); its state is the URL – place, month
// and the free text are Explore's, the Places filters (type, rooms, price per room, pool, workspaces, crew-ready, the crew size) their own
// (lib/placeFilters.ts). No search field or filter button in the page.
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { ExploreTools, searchQuery, type SearchState } from "@/components/explore/ExploreSearch";
import { Container } from "@/components/layout/Container";
import { EXPLORE_GRID } from "@/config/explore";
import { usePlatformPhase } from "@/config/platform";
import { pushSearch, useExploreFilters, useLocationSearch } from "@/lib/exploreFilterState";
import { matchesPlace, parsePlaceFilters } from "@/lib/placeFilters";
import { publicPlaces } from "@/lib/simpuloPlaces";
import { useStore } from "@/lib/store";
import { PlaceCard } from "./PlaceCard";

export function PlacesView() {
  const t = useTranslations("simpuloPlaces");
  const store = useStore();
  // Before the launch the places are examples, like the mock Houses (CLAUDE.md "Plattform-Phase").
  const example = usePlatformPhase() === "prelaunch";
  const all = useMemo(() => publicPlaces(store.places), [store.places]);
  const ex = useExploreFilters();
  const search = useLocationSearch();
  const pf = useMemo(() => parsePlaceFilters(new URLSearchParams(search)), [search]);
  const state: SearchState = { ex, pf };
  const places = all.filter((p) => matchesPlace(p, ex, pf));
  const countries = new Set(places.map((p) => p.listing?.location.country)).size;
  const apply = (s: SearchState) => pushSearch(searchQuery(new URLSearchParams(window.location.search), s), "search");
  const count = (s: SearchState) => all.filter((p) => matchesPlace(p, s.ex, s.pf)).length;
  return (
    <div className="explore-root">
      <ExploreTools view="places" state={state} onApply={apply} count={count} />
      <Container className="pb-16 pt-4 split:pt-(--section-gap) md:pt-8">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h1 className="text-section text-ink">{t("title")}</h1>
          {places.length > 0 && <p className="text-body text-muted">{t("summary", { count: places.length, countries })}</p>}
        </div>
        <p className="mt-2 max-w-[640px] text-body text-muted">{t("intro")}</p>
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
    </div>
  );
}
