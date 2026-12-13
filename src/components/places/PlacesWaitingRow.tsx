"use client";

// "Places waiting for a crew" (CLAUDE.md "Places im Produkt"): a row on Explore under the House sections – Place cards, "See all" → /places.
// Houses stay in front; a Place is a House waiting for its crew. No Places: no row.
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { CardRow } from "@/components/ui/CardRow";
import { publicPlaces } from "@/lib/simpuloPlaces";
import { useStore } from "@/lib/store";
import { PlaceCard } from "./PlaceCard";

export function PlacesWaitingRow() {
  const t = useTranslations("simpuloPlaces");
  const store = useStore();
  const places = useMemo(() => publicPlaces(store.places), [store.places]);
  if (places.length === 0) return null;
  return (
    <div data-places-waiting className="explore-width pb-(--section-gap)">
      {/* cols 0: "See all" always (the row is a side entrance to /places). */}
      <CardRow id="placesWaiting" title={t("waiting.title")} cards={places.map((place) => ({ key: place.id, node: <PlaceCard place={place} /> }))} cols={0} showCount={false} seeAll="/places" />
    </div>
  );
}
