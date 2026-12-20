// The hub places (CLAUDE.md "Marketing-Fahrplan › Grundsätze"): Simpulo is international from day one with no place limit, but Ideas and Find
// people suggest these first, so early searches overlap. Change the list here (English names as in the place search).
export const HUB_LOCATIONS: readonly string[] = ["Bali", "Bangkok", "Lisbon", "Dubai", "Mexico City"];

/** Whether a House or idea sits in a hub – its city, area or region names one (Canggu → "Bali, Indonesia"). */
export function isHubPlace(place: { city?: string; region?: string; location?: { city?: string; area?: string } }): boolean {
  const text = [place.city, place.region, place.location?.city, place.location?.area].filter(Boolean).join(" · ").toLowerCase();
  return HUB_LOCATIONS.some((h) => text.includes(h.toLowerCase()));
}
