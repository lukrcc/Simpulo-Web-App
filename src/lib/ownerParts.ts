// Owner parts behind their switch (CLAUDE.md "Admin-Postfach"): visible with OWNER_PLACES_ENABLED, or for a place the team listed.
import { OWNER_PLACES_ENABLED } from "@/config/platform";
import type { Place } from "./types";

export const ownerPartsFor = (place: Pick<Place, "listing"> | null | undefined): boolean => OWNER_PLACES_ENABLED || Boolean(place?.listing?.createdByAdmin);

/** Any owner part at all for this person: the switch, or one of their places listed by the team. */
export const ownerPartsAny = (places: readonly Pick<Place, "listing">[]): boolean => OWNER_PLACES_ENABLED || places.some((p) => Boolean(p.listing?.createdByAdmin));
