"use client";

// Explore › Places (CLAUDE.md "Places für Nutzer"): /explore?view=places – only Place cards, in Explore's grid and card style. The normal
// feed stays Houses only. The header's middle is the same row as everywhere (Short Trips · Search · Themes · Places · Filters), Places
// active; its other entries lead back to the Houses.
import { useTranslations } from "next-intl";
import { createPortal } from "react-dom";
import { Container } from "@/components/layout/Container";
import { HeaderCenterNav } from "@/components/layout/header/HeaderCenter";
import { EXPLORE_GRID } from "@/config/explore";
import { usePlatformPhase } from "@/config/platform";
import { publicPlaces } from "@/lib/simpuloPlaces";
import { useStore } from "@/lib/store";
import { PlaceCard } from "./PlaceCard";

export function PlacesView({ headerSlot }: { headerSlot: HTMLElement | null }) {
  const t = useTranslations("simpuloPlaces");
  const store = useStore();
  // Before the launch the places are examples, like the mock Houses (CLAUDE.md "Plattform-Phase").
  const example = usePlatformPhase() === "prelaunch";
  const places = publicPlaces(store.places);
  const countries = new Set(places.map((p) => p.listing?.location.country)).size;
  return (
    <div className="explore-root">
      {headerSlot && createPortal(<HeaderCenterNav placesActive />, headerSlot)}
      <Container className="pb-16 pt-8 split:pt-(--section-gap)">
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
