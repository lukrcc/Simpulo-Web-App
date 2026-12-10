// The honest status of a House's place (CLAUDE.md "Open-a-House-Flow neu"): chosen (not booked yet) · the crew decides · booked (only once
// the host confirmed the booking). Houses from before the field: booked when locked with a booking, else chosen or the crew.
import type { Stay } from "@/lib/types";

export type PlaceStatus = NonNullable<Stay["placeStatus"]>;

export function placeStatusOf(stay: Pick<Stay, "placeStatus" | "accommodationStatus" | "bookingConfirmedAt">): PlaceStatus {
  if (stay.placeStatus) return stay.bookingConfirmedAt ? "booked" : stay.placeStatus;
  if (stay.bookingConfirmedAt) return "booked";
  return stay.accommodationStatus === "locked" ? "chosen" : "crew_decides";
}
