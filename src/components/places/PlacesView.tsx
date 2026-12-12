"use client";

// The Places tab (CLAUDE.md "Places für Nutzer", "Navigation neu – Houses & Places"): /places – only Place cards, in Explore's grid.
// The search lives in the header (Houses | Places · the field · ⚙, components/explore/ExploreSearch.tsx); its state is the URL – place, month
// and the free text are Explore's, the Places filters (type, rooms, price per room, pool, workspaces, crew-ready, the crew size) their own
// (lib/placeFilters.ts). No search field or filter button in the page.
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { ExploreTools, searchQuery, type SearchState } from "@/components/explore/ExploreSearch";
import { CyclingHead } from "@/components/explore/SpotlightIntro";
import { HousesPlacesTabs } from "@/components/explore/HousesPlacesTabs";
import { placeById } from "@/lib/data/places";
import { FindOwnPlace } from "./FindOwnPlace";
import { MoreIn } from "./WhereToLook";
import { pushSearch, useExploreFilters, useLocationSearch } from "@/lib/exploreFilterState";
import { matchesPlace, parsePlaceFilters } from "@/lib/placeFilters";
import { publicPlaces } from "@/lib/simpuloPlaces";
import { useStore } from "@/lib/store";
import { PlaceCard } from "./PlaceCard";

export function PlacesView() {
  const t = useTranslations("simpuloPlaces");
  const store = useStore();
  const all = useMemo(() => publicPlaces(store.places), [store.places]);
  const ex = useExploreFilters();
  const search = useLocationSearch();
  const pf = useMemo(() => parsePlaceFilters(new URLSearchParams(search)), [search]);
  const state: SearchState = { ex, pf };
  const places = all.filter((p) => matchesPlace(p, ex, pf));
  const chosen = placeById(ex.place);
  const apply = (s: SearchState) => pushSearch(searchQuery(new URLSearchParams(window.location.search), s), "search");
  const count = (s: SearchState) => all.filter((p) => matchesPlace(p, s.ex, s.pf)).length;
  return (
    <div className="explore-root">
      <ExploreTools view="places" state={state} onApply={apply} count={count} />
      {/* The head like Houses' (CLAUDE.md "Places-Überschrift wie auf Houses"): the headline, the changing grey sentence, on the right
          "12 places →" (the filtered count) on the sentence's baseline; then the cards on the page grid, two a row from 744px. Below the
          list "Find your own place" (CLAUDE.md "Find your own place"). */}
      <div className="page-grid pb-16 pt-4 md:pt-2">
        <CyclingHead title={t("hero.title")} sentences={[t("hero.s1"), t("hero.s2"), t("hero.s3"), t("hero.s4")]} link={t("hero.count", { count: places.length })} href="#places-list" below={<HousesPlacesTabs active="places" />} />
        {/* A place chosen in the search capsule: "More in {place}" and its links right under the grey line (CLAUDE.md "Where to look als Kapseln"). */}
        {chosen && <MoreIn className="mt-4" place={chosen.name.split(",")[0]} country={chosen.country} q={{ city: chosen.name.split(",")[0], month: ex.month ?? "", people: pf.fits ?? 0 }} />}
        <div id="places-list" className="mt-6 scroll-mt-24">
          {places.length === 0 ? (
            <p className="text-body text-muted">{t("empty")}</p>
          ) : (
            <ul className="grid gap-(--card-gap) md:grid-cols-2">
              {places.map((place) => (
                <li key={place.id} className="min-w-0">
                  <PlaceCard place={place} />
                </li>
              ))}
            </ul>
          )}
        </div>
        <FindOwnPlace className="mt-(--section-gap)" city={chosen?.name.split(",")[0] ?? ""} month={ex.month ?? ""} people={pf.fits ?? 4} sources={chosen ? "none" : "countries"} key={chosen?.id ?? "none"} />
      </div>
    </div>
  );
}
