// "Host from your place": the places a host lives in and saved (lib/types.ts Place) and the windows opened in them (Houses with placeId).
// The one place that reads them – Your houses › Your places, Open a House, the "Host lives here" capsule.
import type { Place, PlaceListing, Stay } from "./types";

type Records = { places: readonly Place[]; stays: readonly Stay[] };

/** A person's saved places, the newest first. */
export const placesOf = ({ places }: Pick<Records, "places">, userId: string | null | undefined): Place[] =>
  userId ? places.filter((p) => p.ownerId === userId).toSorted((a, b) => b.createdAt.localeCompare(a.createdAt)) : [];

export const placeById = ({ places }: Pick<Records, "places">, id: string | null | undefined): Place | undefined => (id ? places.find((p) => p.id === id) : undefined);

/** The windows of a place: its Houses (no drafts, none closed), by start date. */
export const windowsOf = ({ stays }: Pick<Records, "stays">, placeId: string): Stay[] =>
  stays.filter((s) => s.placeId === placeId && s.status !== "draft" && s.status !== "draft_unclaimed" && s.status !== "closed").toSorted((a, b) => a.startDate.localeCompare(b.startDate));

/** "Host lives here": a House opened in the host's own place. */
export const hostLivesHere = (stay: Pick<Stay, "placeId" | "isExample">): boolean => Boolean(stay.placeId) && !stay.isExample;

/** A window's crew at most: the free rooms + the host (who counts as one of the crew, CLAUDE.md "Join-Ablauf"). */
export const maxCrewOf = (place: Pick<Place, "freeSpots">): number => place.freeSpots + 1;

/** A window lies inside the host's rental period (YYYY-MM-DD; the last night ends on rentTo at the latest). */
export const insideRental = (place: Pick<Place, "rentFrom" | "rentTo">, startDate: string, endDate: string): boolean =>
  Boolean(startDate && endDate) && startDate >= place.rentFrom && endDate <= place.rentTo;

/** A listing as a Place (the fields every place has, from the listing). */
export function placeFromListing(base: { id: string; ownerId: string; name: string; accommodationType: string; photos: string[]; currency: Place["currency"]; createdAt: string }, listing: PlaceListing): Place {
  const rooms = listing.roomKinds.length;
  const from = listing.availability.map((a) => a.from).toSorted()[0] ?? "";
  const to = listing.availability.map((a) => a.to).toSorted().at(-1) ?? "";
  return {
    ...base,
    rooms,
    freeSpots: Math.max(0, rooms - (listing.ownerHosts ? 1 : 0)),
    rules: [],
    address: { city: listing.location.area || listing.location.city, region: `${listing.location.city}, ${listing.location.country}` },
    rentFrom: from,
    rentTo: to,
    // Rooms one by one (CLAUDE.md "Places für Nutzer"): the rent is their sum.
    monthlyRent: listing.rooms?.length ? listing.rooms.reduce((sum, r) => sum + r.pricePerMonth, 0) : listing.price.mode === "month" ? listing.price.amount : listing.price.amount * rooms,
    allowedToHost: listing.licenseConfirmed,
    listing,
  };
}


/** Simpulo's fee for owners (CLAUDE.md "List your place"): 0 % – the guests' 10 % service fee is the only fee (config/policies.ts FEE_MODEL). */
export { FEE_MODEL as PLACE_FEES } from "@/config/policies";
/** A listing's minimum stay – never under 2 weeks. */
export const MIN_STAY_WEEKS = 2;
/** At least this many photos. */
export const MIN_PLACE_PHOTOS = 5;
/** The onboarding asks for at least this many (CLAUDE.md "Eigentümer-Onboarding"); more come in "Finish your setup" (up to MIN_PLACE_PHOTOS). */
export const MIN_LISTING_PHOTOS = 3;
