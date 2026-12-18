// Places → climate (CLAUDE.md "Explore-Karten = soziales Titelbild"): the cover searches never name the place, only its climate – so a card
// in Bali shows friends on a warm terrace, not a landmark. A plain table, matched on the city, area, region or country words of a House.
// Unknown places: "european city" (the neutral choice). A tropical House never gets a snow, winter or ski picture.

export type ClimateRegion = "tropical" | "mediterranean" | "european city" | "mountain";

/** Lower-case words of a place → its climate. First match wins (mountains before their countries). */
export const REGION_TABLE: readonly { words: readonly string[]; climate: ClimateRegion }[] = [
  { climate: "mountain", words: ["chamonix", "zillertal", "alps", "innsbruck", "zermatt", "dolomites", "tbilisi", "banff", "andorra", "kathmandu", "pokhara"] },
  {
    climate: "tropical",
    words: [
      "bali", "canggu", "ubud", "uluwatu", "bangkok", "chiang mai", "koh phangan", "phuket", "krabi", "da nang", "hoi an", "nha trang", "ho chi minh", "hanoi",
      "indonesia", "thailand", "vietnam", "philippines", "siargao", "malaysia", "sri lanka", "goa", "mexico city", "tulum", "playa del carmen", "oaxaca",
      "mexico", "medellín", "medellin", "colombia", "cartagena", "costa rica", "brazil", "florianópolis", "floripa", "rio", "gili", "zanzibar", "dubai",
    ],
  },
  {
    climate: "mediterranean",
    words: [
      "lisbon", "ericeira", "porto", "madeira", "portugal", "barcelona", "valencia", "malaga", "sevilla", "seville", "mallorca", "majorca", "spain",
      "tenerife", "canary", "athens", "greece", "crete", "italy", "rome", "sicily", "split", "croatia", "cyprus", "malta", "cape town", "bodrum", "turkey",
    ],
  },
];

/** The climate of a House (or a typed place). */
export function climateOf(place: { location?: { city?: string; area?: string; country?: string } | null; city?: string; region?: string } | string | null | undefined): ClimateRegion {
  const text = (typeof place === "string" ? place : [place?.location?.city, place?.location?.area, place?.location?.country, place?.city, place?.region].filter(Boolean).join(" ")).toLowerCase();
  if (!text) return "european city";
  return REGION_TABLE.find((r) => r.words.some((w) => text.includes(w)))?.climate ?? "european city";
}

/** Words in a picture's search or page that don't fit a tropical place. */
export const TROPICAL_REJECT = /\b(snow|snowy|winter|ski|skiing|skier|alps|frost|ice)\b/i;

/** Whether a picture (its query, page slug, alt) may be used in this climate. */
export const fitsClimate = (climate: ClimateRegion, words: string): boolean => climate !== "tropical" || !TROPICAL_REJECT.test(words.replace(/-/g, " "));
