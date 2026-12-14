"use client";

// "Places waiting for a crew" (CLAUDE.md "Explore – Places neu platziert"): in Explore's "All" view a row right after the Spotlight, before the
// endless feed – at most PLACES_ROW_MAX Place cards; "See all →" switches to the "Ideas" view (Suggested Houses and Places mixed). Houses stay
// in front; a Place is a House waiting for its crew. No Places: no row.
import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { RowHead } from "@/components/ui/CardRow";
import { Shelf } from "@/components/ui/Shelf";
import { PLACES_ROW_MAX } from "@/config/explore";
import { publicPlaces } from "@/lib/simpuloPlaces";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { PlaceCard } from "./PlaceCard";

export function PlacesWaitingRow({ onSeeAll, className }: { onSeeAll: () => void; className?: string }) {
  const t = useTranslations("simpuloPlaces");
  const tRow = useTranslations("common.ui.rows");
  const store = useStore();
  const places = useMemo(() => publicPlaces(store.places).slice(0, PLACES_ROW_MAX), [store.places]);
  if (places.length === 0) return null;
  return (
    <section data-places-waiting aria-labelledby="row-placesWaiting" className={cn("explore-width", className)}>
      <RowHead
        id="row-placesWaiting"
        title={t("waiting.title")}
        aside={
          <button type="button" onClick={onSeeAll} className="group inline-flex shrink-0 items-center gap-1.5 text-body font-semibold text-ink transition-colors duration-150 hover:text-ink/70">
            {tRow("seeAll")}
            <ArrowRight aria-hidden className="size-4 transition-transform duration-150 group-hover:translate-x-0.5" />
          </button>
        }
      />
      <Shelf variant="flat" top="mt-4">
        {places.map((place) => (
          <div key={place.id} className="explore-slide shrink-0">
            <PlaceCard place={place} />
          </div>
        ))}
      </Shelf>
    </section>
  );
}
