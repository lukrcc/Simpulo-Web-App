// The honest status of a House's place (CLAUDE.md "Open-a-House-Flow neu"): chosen (not booked yet) · the crew decides · booked (only once
// the host confirmed the booking). Houses from before the field: booked when locked with a booking, else chosen or the crew.
import type { Stay } from "@/lib/types";

export type PlaceStatus = NonNullable<Stay["placeStatus"]>;

export function placeStatusOf(stay: Pick<Stay, "placeStatus" | "accommodationStatus" | "bookingConfirmedAt">): PlaceStatus {
  if (stay.placeStatus) return stay.bookingConfirmedAt ? "booked" : stay.placeStatus;
  if (stay.bookingConfirmedAt) return "booked";
  return stay.accommodationStatus === "locked" ? "chosen" : "crew_decides";
}

/**
 * Where a House's place comes from, for the card's chip (CLAUDE.md "Unterkunfts-Status auf Karten"): "simpulo" – a Simpulo Place ·
 * "external" – the host has a place set: a listing link (any site) or their own place · null – no place yet (the crew decides). Read from the
 * stored fields (Stay.placeSource keeps the finer "link" / "own" / "crew" of Start a House). Never a site's name or logo on a card.
 */
export type CardPlaceSource = "simpulo" | "external" | null;

export function cardPlaceSourceOf(stay: Pick<Stay, "simpuloPlaceId" | "placeSource" | "placeId" | "listing" | "accommodationLink" | "placeChoice">): CardPlaceSource {
  if (stay.simpuloPlaceId || stay.placeSource === "simpulo" || stay.placeChoice?.type === "simpulo") return "simpulo";
  if (stay.placeId || stay.listing?.url || stay.accommodationLink || stay.placeChoice?.type === "external") return "external";
  return null;
}
