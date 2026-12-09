// Simpulo Places for users (CLAUDE.md "Places für Nutzer"): the places owners list, seen on Explore › Places and /places/[id]. A Place is
// never booked alone – a House is (a Place + a period + a crew). Read places only through these helpers.
import type { Place, PlaceRoom, Stay } from "./types";

/** The places users see: listed and live – in their own order. Never sorted or filtered by `operator`: Simpulo's own places get no head
 *  start (CLAUDE.md "Places für Nutzer" › Gleichbehandlung). */
export function publicPlaces(places: readonly Place[]): Place[] {
  return places.filter((p) => p.listing?.status === "live");
}

/** Who offers it, for users: "Run by Simpulo", or the owner's first name and whether they're verified – nothing else of the owner. */
export function providerOf(place: Place, users: readonly { id: string; name: string; verified?: boolean }[]): { kind: "simpulo" } | { kind: "owner"; firstName: string; verified: boolean } {
  if (place.listing?.operator === "simpulo") return { kind: "simpulo" };
  const owner = users.find((u) => u.id === place.ownerId);
  return { kind: "owner", firstName: owner?.name.split(" ")[0] ?? "", verified: Boolean(owner?.verified) };
}

/** Its rooms one by one – a listing without them: its room kinds at an equal share of the rent. */
export function roomsOf(place: Place): PlaceRoom[] {
  const l = place.listing;
  if (l?.rooms?.length) return l.rooms;
  const count = Math.max(1, l?.roomKinds.length ?? place.rooms);
  const each = Math.round(place.monthlyRent / count);
  return Array.from({ length: count }, (_, i) => ({ id: `${place.id}-r${i + 1}`, name: `Room ${i + 1}`, sizeM2: 0, ensuite: false, pricePerMonth: each }));
}

/** The cheapest room's price a month, in the place's currency – "from €X / room". */
export function cheapestRoom(place: Place): number {
  return Math.min(...roomsOf(place).map((r) => r.pricePerMonth));
}

/** Every month (YYYY-MM) a period from–to touches. */
function monthsBetween(from: string, to: string): string[] {
  const out: string[] = [];
  let y = Number(from.slice(0, 4));
  let m = Number(from.slice(5, 7));
  const end = to.slice(0, 7);
  for (let guard = 0; guard < 60; guard++) {
    const key = `${y}-${String(m).padStart(2, "0")}`;
    if (key > end) break;
    out.push(key);
    m += 1;
    if (m > 12) { m = 1; y += 1; }
  }
  return out;
}

/** The months a House can live here (YYYY-MM, ascending). */
export function availableMonthsOf(place: Place): string[] {
  const l = place.listing;
  if (!l) return [];
  if (l.availableMonths?.length) return [...l.availableMonths].toSorted();
  return [...new Set(l.availability.flatMap((a) => monthsBetween(a.from, a.to)))].toSorted();
}

export const bathroomsOf = (place: Place): number | null => place.listing?.crew?.bathrooms ?? null;
export const hasPool = (place: Place): boolean =>
  Boolean(place.listing?.crew?.extras.includes("pool") || place.listing?.extras.some((e) => e.toLowerCase().includes("pool")));
export const hasOutdoor = (place: Place): boolean =>
  Boolean(place.listing?.outdoorSpace || place.listing?.crew?.extras.some((e) => e === "garden" || e === "rooftop"));

/** "Canggu, Bali" – the city and its wider region (or the country). */
export function placeLocation(place: Place): string {
  const l = place.listing;
  if (!l) return place.address.city;
  if (l.area) return l.area;
  return [l.location.city, l.location.region ?? l.location.country].filter(Boolean).join(", ");
}

/** The Houses at a place: its windows (Stay.placeId) and the Houses opened on it from Open a House (Stay.simpuloPlaceId). */
export function housesAt(stays: readonly Stay[], placeId: string): Stay[] {
  return stays
    .filter((s) => !s.isExample && (s.placeId === placeId || s.simpuloPlaceId === placeId))
    .toSorted((a, b) => a.startDate.localeCompare(b.startDate));
}

/** The Simpulo Place a House is on (a live listed place) – by Open a House's pick, else the place it's a window of. */
export function simpuloPlaceOfStay(places: readonly Place[], stay: Pick<Stay, "simpuloPlaceId" | "placeId">): Place | undefined {
  const id = stay.simpuloPlaceId ?? stay.placeId;
  const place = id ? places.find((p) => p.id === id) : undefined;
  return place?.listing?.status === "live" ? place : undefined;
}

/** "Open a House here": Open a House with this place picked (create/model.ts prefillOf reads it). */
export const SIMPULO_PLACE_PARAM = "simpuloPlace";
export const openHereHref = (placeId: string) => `/create?${SIMPULO_PLACE_PARAM}=${encodeURIComponent(placeId)}`;

/** The room tier each room's price speaks for (CLAUDE.md "Preis pro Zimmer über Stufen"): cheaper → cozy, dearer → best. */
export function tiersOf(place: Place): ("cozy" | "standard" | "best")[] {
  const rooms = roomsOf(place);
  const mean = rooms.reduce((s, r) => s + r.pricePerMonth, 0) / rooms.length;
  return rooms.map((r) => (r.pricePerMonth < mean * 0.93 ? "cozy" : r.pricePerMonth > mean * 1.07 ? "best" : "standard"));
}
