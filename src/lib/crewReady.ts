// Crew-ready (CLAUDE.md "Crew-ready-Standard"): one place decides whether a listed place meets the standard – the flow's live check, the badge
// on cards, the sort in Open a House and the admin review all read it. Values in config/policies.ts CREW_READY.
import { CREW_READY } from "@/config/policies";
import type { CrewCheck, Place, PlaceListing } from "./types";

export const CREW_CHECKS: readonly CrewCheck[] = ["entireUnit", "bedrooms", "bathrooms", "commonKitchen", "wifi", "bedroomPhotos", "minStay"];

/** Each point measured from the listing's facts (missing facts don't pass). People = beds. */
export function crewChecksOf(listing: PlaceListing | undefined): Record<CrewCheck, boolean> {
  const c = listing?.crew;
  const people = listing?.beds ?? 0;
  return {
    entireUnit: Boolean(c?.entireUnit),
    bedrooms: (c?.bedroomsWithDoor ?? 0) >= CREW_READY.minBedroomsWithDoor,
    bathrooms: Boolean(c && c.bathrooms > 0 && people / c.bathrooms <= CREW_READY.maxPeoplePerBathroom),
    commonKitchen: Boolean(c?.commonArea && c.kitchen),
    wifi: (listing?.workspace.wifiMbps ?? 0) >= CREW_READY.minWifiMbps,
    bedroomPhotos: Boolean(c?.photosPerBedroom),
    minStay: (listing?.minStayWeeks ?? 0) >= CREW_READY.minStayWeeks,
  };
}

/** The points as they count: the admin's override over the automatic result. */
export function crewChecks(place: Pick<Place, "listing">): Record<CrewCheck, boolean> {
  const auto = crewChecksOf(place.listing);
  const overrides = place.listing?.review?.overrides ?? {};
  return Object.fromEntries(CREW_CHECKS.map((k) => [k, overrides[k] ?? auto[k]])) as Record<CrewCheck, boolean>;
}

/** The points still missing. */
export const crewMissing = (place: Pick<Place, "listing">): CrewCheck[] => CREW_CHECKS.filter((k) => !crewChecks(place)[k]);

export const isCrewReady = (place: Pick<Place, "listing">): boolean => Boolean(place.listing) && crewMissing(place).length === 0;
