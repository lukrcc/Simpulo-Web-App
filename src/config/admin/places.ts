// Admin › Analyse › Orte (CLAUDE.md "Analyse › Orte"): where Simpulo makes volume, where value, where demand meets no supply. The mapping
// hub → country → region lives here; Admin adds hubs to it (AdminData.places.hubRegions, over this table). Admin texts are German.

export const REGIONS = ["southeast-asia", "europe", "latin-america", "asia-premium", "north-america", "oceania", "africa", "middle-east"] as const;
export type RegionId = (typeof REGIONS)[number];

/** A hub (city or area) → its country and region. A hub missing here falls back to its country's region (COUNTRY_REGION). */
export const HUB_PLACES: Record<string, { country: string; region: RegionId }> = {
  Canggu: { country: "Indonesia", region: "southeast-asia" },
  Ubud: { country: "Indonesia", region: "southeast-asia" },
  Uluwatu: { country: "Indonesia", region: "southeast-asia" },
  Bali: { country: "Indonesia", region: "southeast-asia" },
  Bangkok: { country: "Thailand", region: "southeast-asia" },
  "Chiang Mai": { country: "Thailand", region: "southeast-asia" },
  "Koh Phangan": { country: "Thailand", region: "southeast-asia" },
  "Da Nang": { country: "Vietnam", region: "southeast-asia" },
  Lisbon: { country: "Portugal", region: "europe" },
  Ericeira: { country: "Portugal", region: "europe" },
  Barcelona: { country: "Spain", region: "europe" },
  Tarifa: { country: "Spain", region: "europe" },
  Berlin: { country: "Germany", region: "europe" },
  "Mexico City": { country: "Mexico", region: "latin-america" },
  Medellín: { country: "Colombia", region: "latin-america" },
  "Buenos Aires": { country: "Argentina", region: "latin-america" },
  Tokyo: { country: "Japan", region: "asia-premium" },
  Seoul: { country: "South Korea", region: "asia-premium" },
  Singapore: { country: "Singapore", region: "asia-premium" },
  "New York": { country: "United States", region: "north-america" },
  Austin: { country: "United States", region: "north-america" },
  "Cape Town": { country: "South Africa", region: "africa" },
  Dubai: { country: "United Arab Emirates", region: "middle-east" },
  Sydney: { country: "Australia", region: "oceania" },
};

/** A country's region (when its hub isn't in HUB_PLACES). */
export const COUNTRY_REGION: Record<string, RegionId> = {
  Indonesia: "southeast-asia", Thailand: "southeast-asia", Vietnam: "southeast-asia", Philippines: "southeast-asia", Malaysia: "southeast-asia", Cambodia: "southeast-asia",
  Portugal: "europe", Spain: "europe", Germany: "europe", France: "europe", Italy: "europe", Greece: "europe", Croatia: "europe", Austria: "europe", Switzerland: "europe", Netherlands: "europe", Belgium: "europe", Norway: "europe", "United Kingdom": "europe", Czechia: "europe", Georgia: "europe", Türkiye: "europe",
  Mexico: "latin-america", Colombia: "latin-america", Argentina: "latin-america", Brazil: "latin-america", "Costa Rica": "latin-america", Peru: "latin-america",
  Japan: "asia-premium", "South Korea": "asia-premium", Taiwan: "asia-premium", Singapore: "asia-premium", "Hong Kong": "asia-premium",
  "United States": "north-america", Canada: "north-america",
  Australia: "oceania", "New Zealand": "oceania",
  "South Africa": "africa", Kenya: "africa", Morocco: "africa", Egypt: "africa",
  "United Arab Emirates": "middle-east", Jordan: "middle-east", Israel: "middle-east", Oman: "middle-east",
};

/** A city that is really a region (the mock's "Bali"): its area is the hub. */
export const AREA_HUB_CITIES = ["Bali"] as const;

/**
 * The labels (Einordnung), thresholds editable in Admin (AdminData.places.rules): "many Houses" = at least this share of all Houses in the
 * period; the fill target; "value" = revenue per full House at least this factor × the average.
 *   Stern: many + fill ≥ target + value · Motor: many + fill ≥ target · Wert: value · Beobachten: the rest.
 */
export const PLACE_RULES = { manyShare: 0.1, fillTarget: 0.7, valueFactor: 1.5 } as const;
export type PlaceRules = { manyShare: number; fillTarget: number; valueFactor: number };
export const PLACE_LABELS = ["star", "motor", "value", "watch"] as const;
export type PlaceLabel = (typeof PLACE_LABELS)[number];

/** Fokus-Hubs: phases 1–4 (Marketing filters by them). */
export const FOCUS_PHASES = [1, 2, 3, 4] as const;

/** Where a search with no results comes from: at most the searcher's country (never more – CLAUDE.md "Analyse › Orte"). */
export const SEARCH_NO_RESULTS = "search_no_results" as const;
