"use client";

// Your houses › "Your places" ("Host from your place"): the places the host lives in and saved (lib/ownPlaces.ts) – cards in a row like the
// others (CLAUDE.md "Your houses – Reihen statt Reiter"; no calendar strip any more): the photo, the name, "Villa · Barceloneta", the label
// "4 free rooms"; on hover "Open a window" (Open a House from the place – only dates, spots and price to set) while the rental lasts.
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { windowHref } from "@/components/create/model";
import { PhotoTile } from "@/components/MyHouseTile";
import { buttonStyles } from "@/components/ui/ActionButton";
import { accommodationOf } from "@/config/accommodation";
import { isCrewReady } from "@/lib/crewReady";
import { placesOf } from "@/lib/ownPlaces";
import { findUser, getCurrentUser, useStore } from "@/lib/store";
import type { Place } from "@/lib/types";
import Link from "next/link";

/** The places as cards for Your houses' row "Your places" (none: an empty list – the row is left out). */
export function usePlaceCards(today: string): { key: string; node: ReactNode }[] {
  const store = useStore();
  const me = getCurrentUser(store);
  return placesOf(store, me?.id).map((place) => ({ key: place.id, node: <PlaceTile place={place} today={today} /> }));
}

export function PlaceTile({ place, today }: { place: Place; today: string }) {
  const t = useTranslations("houses.places");
  const tList = useTranslations("listPlace");
  const tTab = useTranslations("common.ui.cardTab");
  const store = useStore();
  const me = findUser(store, place.ownerId) ?? getCurrentUser(store);
  const kind = accommodationOf(place.accommodationType)?.type.label ?? "";
  // A new window can only open while the rental lasts.
  const canOpen = place.rentTo > today && (!place.listing || place.listing.status === "live");
  // A listed place (CLAUDE.md "Simpulo Places"): "In review" / "Paused"; live – "n free rooms", or "Free {month}" while its first period lies ahead.
  const l = place.listing;
  const firstFree = l?.availability.map((p) => p.from).toSorted().find((from) => from > today);
  const label = !l
    ? t("freeRooms", { count: place.freeSpots })
    : l.status !== "live"
      ? tList(`status.${l.status}`)
      : firstFree
        ? tList("freeFrom", { month: new Intl.DateTimeFormat("en", { month: "long", timeZone: "UTC" }).format(new Date(`${firstFree}T00:00:00Z`)) })
        : t("freeRooms", { count: place.freeSpots });
  return (
    <PhotoTile
      tall
      // → the place's own page (CLAUDE.md "Klare Ziele für alle House-Karten").
      href={`/places/${place.id}`}
      photo={place.photos[0]}
      title={place.name}
      sub={[kind ? kind.charAt(0).toUpperCase() + kind.slice(1) : "", place.address.city].filter(Boolean).join(" · ")}
      label={label}
      // Your own place: the notch with your photo and "You" (CLAUDE.md "Your places mit Besitzer-Aussparung"); the label top right.
      owner={me}
      ownerLabel={me?.id === place.ownerId ? tTab("you") : undefined}
      // The crew-ready standard met (CLAUDE.md "Crew-ready-Standard").
      badge={isCrewReady(place) ? tList("crew.badge") : undefined}
      hoverAction={
        canOpen ? (
          <Link href={windowHref(place.id)} className={buttonStyles("onImage", "sm")}>
            {t("openWindow")}
          </Link>
        ) : undefined
      }
    />
  );
}
