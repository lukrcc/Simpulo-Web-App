"use client";

// Explore's two rows after the feed (CLAUDE.md "Explore – Ideas for you"): Open Houses (the feed) → "Ideas for you" (Suggested Houses as
// ideas – no buttons, the whole card opens "This House doesn't exist yet" with "I'm in" and "Host it instead") → "Places for a crew" (Simpulo
// Places, the card opens the place's page with "Start a House here"). Both rows run to the window's right edge; the cards are the Explore
// card's size (.explore-slide). Within a row no picture twice: a repeat takes the next one from its place's library.
import { coverChoicesOf } from "@/lib/covers/getHouseCover";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { useRequireAuth } from "@/components/auth/AuthProvider";
import { HouseCard } from "@/components/HouseCard";
import { PlaceCard } from "@/components/places/PlaceCard";
import { Button } from "@/components/ui/ActionButton";
import { RowHead } from "@/components/ui/CardRow";
import { Img } from "@/components/ui/Img";
import { Sheet } from "@/components/ui/Sheet";
import { Shelf } from "@/components/ui/Shelf";
import { IDEAS_ROW_MAX, PLACES_ROW_MAX } from "@/config/explore";
import { useFormat } from "@/i18n/format";
import { houseImagesFor } from "@/lib/data/houseImages";
import { ideaSearchOf } from "@/lib/ideas";
import { saveFindSearch, useFindSearches } from "@/lib/findSearches";
import { placeShortOf } from "@/lib/shortName";
import { publicPlaces } from "@/lib/simpuloPlaces";
import { startHref } from "@/lib/startSuggested";
import { useStore } from "@/lib/store";
import type { Place, Stay } from "@/lib/types";
import { cn, housePhotos } from "@/lib/utils";

/** Each card's first picture, never one twice in a row: a repeat takes the next unused one of its place's library (else it keeps its own). */
function rotate<T>(items: readonly T[], first: (x: T) => string | undefined, alternatives: (x: T) => string[]): Map<T, string> {
  const used = new Set<string>();
  const out = new Map<T, string>();
  for (const x of items) {
    const own = first(x);
    const pick = own && !used.has(own) ? own : (alternatives(x).find((src) => !used.has(src)) ?? own);
    if (pick) {
      used.add(pick);
      out.set(x, pick);
    }
  }
  return out;
}

export function IdeasRow({ ideas, className }: { ideas: readonly Stay[]; className?: string }) {
  const t = useTranslations("houseIdeas");
  const [open, setOpen] = useState<Stay | null>(null);
  const shown = useMemo(() => ideas.slice(0, IDEAS_ROW_MAX), [ideas]);
  const photo = useMemo(() => rotate(shown, (s) => housePhotos(s)[0], (s) => [...coverChoicesOf(s).map((c) => c.src), ...houseImagesFor(placeShortOf(s) || s.city, 8).map((i) => i.src)]), [shown]);
  if (shown.length === 0) return null;
  return (
    <section data-ideas-row aria-labelledby="row-ideas" className={cn("explore-width", className)}>
      <RowHead id="row-ideas" title={t("rowTitle")} />
      <Shelf variant="flat" top="mt-4">
        {shown.map((stay) => {
          const src = photo.get(stay);
          return (
            <div key={stay.id} className="explore-slide shrink-0">
              <HouseCard stay={stay} variant="shelf" photos={src ? [src] : undefined} onOpen={() => setOpen(stay)} />
            </div>
          );
        })}
      </Shelf>
      <IdeaPanel idea={open} onClose={() => setOpen(null)} />
    </section>
  );
}

/** "This House doesn't exist yet": "I'm in" (a saved search filled from the idea – where, when, how long, people, activities, vibe – and
 *  one more interested) and "Host it instead" (Start a House filled from it). */
export function IdeaPanel({ idea, onClose }: { idea: Stay | null; onClose: () => void }) {
  const t = useTranslations("houseIdeas");
  const store = useStore();
  const format = useFormat();
  const requireAuth = useRequireAuth();
  const me = store.currentUserId;
  const mine = useFindSearches(me ?? null);
  const live = idea ? (store.stays.find((s) => s.id === idea.id) ?? idea) : null;
  const inAlready = Boolean(live && me && (live.interestedIds ?? []).includes(me));
  const joinIdea = () => {
    if (!live) return;
    requireAuth(
      () => {
        const now = new Date().toISOString();
        const search = ideaSearchOf(live, store.currentUserId ?? null, now);
        // The same idea twice is one search (the newest wins).
        if (!mine.some((s) => s.id === search.id)) saveFindSearch(search);
        store.interestSuggested(live.id);
      },
      { reason: "save" },
    );
  };
  return (
    <Sheet open={live !== null} onClose={onClose} title={t("panelTitle")} narrow focusOverlay>
      {live && (
        <div data-idea-panel={live.id} className="flex flex-col gap-5">
          <div className="relative aspect-video overflow-hidden rounded-2xl bg-surface">
            {housePhotos(live)[0] && <Img src={housePhotos(live)[0]} alt="" fill sizes="440px" className="object-cover" />}
          </div>
          <div>
            <p className="text-eyebrow uppercase text-muted">{t("panelEyebrow")}</p>
            <h3 className="mt-1 text-h3 text-ink">{live.title}</h3>
            <p className="mt-1 text-body text-muted">
              {[format.stayDates(live), placeShortOf(live)].filter(Boolean).join(" · ")}
            </p>
          </div>
          <p className="text-body text-ink">{t("panelText")}</p>
          {inAlready ? (
            <p data-idea-in className="rounded-2xl bg-(--fill) px-4 py-3 text-body text-ink">{t("youreIn")}</p>
          ) : (
            <Button data-idea-join onClick={joinIdea} className="w-full">
              {t("imIn")}
            </Button>
          )}
          <Link href={startHref(live)} data-idea-host className="self-center text-body font-semibold text-ink underline-offset-4 hover:underline">
            {t("hostIt")}
          </Link>
        </div>
      )}
    </Sheet>
  );
}

export function PlacesCrewRow({ className }: { className?: string }) {
  const t = useTranslations("houseIdeas");
  const store = useStore();
  const places = useMemo(() => publicPlaces(store.places).slice(0, PLACES_ROW_MAX), [store.places]);
  const photo = useMemo(() => rotate<Place>(places, (p) => p.photos[0], (p) => p.photos.slice(1)), [places]);
  if (places.length === 0) return null;
  return (
    <section data-places-crew aria-labelledby="row-placesCrew" className={cn("explore-width", className)}>
      <RowHead id="row-placesCrew" title={t("placesRowTitle")} />
      <Shelf variant="flat" top="mt-4">
        {places.map((place) => (
          <div key={place.id} className="explore-slide shrink-0">
            <PlaceCard place={place} photo={photo.get(place)} />
          </div>
        ))}
      </Shelf>
    </section>
  );
}
