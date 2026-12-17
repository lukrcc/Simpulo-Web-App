"use client";

// Explore's thematic rows (CLAUDE.md "Explore als thematische Reihen"): from lib/data/exploreShelves.ts, in its order – each a mix of real
// Houses and ideas. The row head: icon + title (+ a grey line) left, "See all →" right; every row flush left, running out to the right. An
// idea: the same card and size as the Houses of its row, a small "Idea" badge, "No host yet · N interested"; a tap opens "This House doesn't
// exist yet". Sizes: large ~3 cards a screen instead of 4, compact a flatter card (Places). The first row ("forYou") is the Spotlight above.
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { HouseCard } from "@/components/HouseCard";
import { IdeaPanel } from "@/components/explore/IdeasRows";
import { PlaceCard } from "@/components/places/PlaceCard";
import { Shelf } from "@/components/ui/Shelf";
import { EXPLORE_SHELVES, fillShelf, SHELF_MIN_SHOWN, shelfCity, type ExploreShelf } from "@/lib/data/exploreShelves";
import type { PeopleKey } from "@/lib/data/taxonomy";
import { publicPlaces } from "@/lib/simpuloPlaces";
import { findUser, getCrew, useStore } from "@/lib/store";
import type { Stay } from "@/lib/types";
import { useNow } from "@/lib/useNow";
import { useYourPeople } from "@/lib/useYourPeople";
import { cn, openSpots } from "@/lib/utils";
import { peopleSignal } from "@/lib/yourPeople";

const SLIDE: Record<ExploreShelf["size"], string> = { normal: "explore-slide", large: "explore-slide explore-slide-lg", compact: "explore-slide" };

/** Where "See all →" leads: the filtered view of the row. */
function seeAllOf(shelf: ExploreShelf, city: string | null, month: string): string {
  if (shelf.id === "places") return "/places";
  if (shelf.id === "network") return "/houses?friends=1";
  if (shelf.id === "lastSpots") return "/houses?sort=soonest";
  if (shelf.id === "seasonal") return city ? `/houses?q=${encodeURIComponent(city)}&month=${month}` : "/houses";
  if (shelf.filter.people?.length) return `/houses?t=${shelf.filter.people.join(",")}`;
  return "/houses";
}

export function ExploreShelves({ real, ideas, chips }: { real: readonly Stay[]; ideas: readonly Stay[]; chips: readonly PeopleKey[] }) {
  const t = useTranslations("explore.shelves");
  const tRows = useTranslations("common.ui.rows");
  const store = useStore();
  const people = useYourPeople();
  const now = useNow();
  const [openIdea, setOpenIdea] = useState<Stay | null>(null);
  const today = now === null ? null : new Date(now).toISOString().slice(0, 10);
  const peopleIds = useMemo(() => new Set(people.map((p) => p.user.id)), [people]);
  const rows = useMemo(() => {
    if (today === null) return [];
    const ctx = {
      today,
      chips,
      openSpots,
      // A real House: someone of yours is host or in the crew; an idea: someone of yours is interested.
      inNetwork: (s: Stay) => (s.isExample ? (s.interestedIds ?? []).some((id) => peopleIds.has(id)) : peopleSignal(store, s, people) !== null),
    };
    return EXPLORE_SHELVES.filter((shelf) => shelf.id !== "forYou").flatMap((shelf) => {
      if (shelf.filter.places) return chips.length > 0 ? [] : [{ shelf, stays: [] as Stay[], city: null }];
      const stays = fillShelf(shelf, real, ideas, ctx);
      return stays.length >= SHELF_MIN_SHOWN ? [{ shelf, stays, city: shelfCity(shelf, real, today) }] : [];
    });
  }, [today, chips, real, ideas, people, peopleIds, store]);
  const places = useMemo(() => publicPlaces(store.places), [store.places]);
  if (today === null) return null;
  const month = today.slice(0, 7);

  return (
    <div data-explore-shelves className="flex flex-col gap-12 pb-16 pt-10">
      {rows.map(({ shelf, stays, city }) => {
        if (shelf.filter.places && places.length < SHELF_MIN_SHOWN) return null;
        const title = shelf.id === "seasonal" ? t("seasonal", { city: city ?? "" }) : t(shelf.id as "lastSpots");
        return (
          <section key={shelf.id} data-shelf={shelf.id} data-shelf-size={shelf.size} aria-labelledby={`shelf-${shelf.id}`} className="explore-width">
            <div className="flex items-baseline justify-between gap-4">
              <h2 id={`shelf-${shelf.id}`} className="flex min-w-0 flex-wrap items-baseline gap-x-2.5 gap-y-0.5 text-row text-ink">
                {shelf.icon && <span aria-hidden>{shelf.icon}</span>}
                <span>{title}</span>
                {shelf.subtitle && <span className="text-body font-normal text-muted">{t(`${shelf.id}Sub` as "creatorsSub")}</span>}
              </h2>
              <Link href={seeAllOf(shelf, city, month)} className="group inline-flex shrink-0 items-center gap-1.5 text-body font-semibold text-ink transition-colors duration-150 hover:text-ink/70">
                {tRows("seeAll")}
                <ArrowRight aria-hidden className="size-4 transition-transform duration-150 group-hover:translate-x-0.5" />
              </Link>
            </div>
            <Shelf variant="flat" top="mt-4">
              {shelf.filter.places
                ? places.map((place) => (
                    <div key={place.id} className={cn(SLIDE[shelf.size], "shrink-0")}>
                      <PlaceCard place={place} className="aspect-4/3" />
                    </div>
                  ))
                : stays.map((stay) => (
                    <div key={stay.id} data-shelf-card={stay.isExample ? "idea" : "house"} className={cn(SLIDE[shelf.size], "relative shrink-0")}>
                      {stay.isExample ? (
                        <>
                          <HouseCard stay={stay} variant="shelf" onOpen={() => setOpenIdea(stay)} />
                          <span data-idea-badge className="pointer-events-none absolute right-3 top-3 z-20 rounded-full bg-(--image-badge) px-3 py-1.5 text-small font-semibold text-white backdrop-blur-md">
                            {t("idea")}
                          </span>
                        </>
                      ) : (
                        <HouseCard stay={stay} variant="shelf" host={findUser(store, stay.hostId)} crew={getCrew(store, stay)} />
                      )}
                    </div>
                  ))}
            </Shelf>
          </section>
        );
      })}
      <IdeaPanel idea={openIdea} onClose={() => setOpenIdea(null)} />
    </div>
  );
}
