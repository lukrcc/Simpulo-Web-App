// Explore's search without a House (CLAUDE.md "Explore-Suche ohne Treffer"): a place is waiting for its first crew – the emoji by place
// (otherwise by its country's kind of place), the rows' sizes and the rough travel speed for "Close by". Structure only – the words are en.ts.

/** One emoji per place people often search; others by their country, else ✨. */
export const PLACE_EMOJI: Record<string, string> = {
  "Da Nang": "🏖️",
  Medellín: "🌄",
  Bodrum: "⛵",
  Austin: "🎸",
  Tulum: "🌴",
  "Cape Town": "🏔️",
  Tbilisi: "🍷",
  Kyoto: "⛩️",
  Siargao: "🏄",
  Taghazout: "🏄",
};
export const COUNTRY_EMOJI: Record<string, string> = {
  Vietnam: "🏖️", Thailand: "🌴", Indonesia: "🌴", Philippines: "🏝️", Türkiye: "⛵", Greece: "⛵", Croatia: "⛵", Italy: "🍝", Spain: "☀️", Portugal: "🌊",
  Colombia: "🌄", Mexico: "🌮", Peru: "🏔️", Japan: "⛩️", "United States": "🗽", Morocco: "🏜️", "South Africa": "🏔️", Georgia: "🍷",
};
export const placeEmoji = (name: string, country: string) => PLACE_EMOJI[name] ?? COUNTRY_EMOJI[country] ?? "✨";

/** "Close by and open now": at most this many Houses, within lib/savedSearches.ts NEARBY_KM. "Same vibe elsewhere": this many. */
export const EMPTY_ROWS = { closeBy: 12, sameVibe: 12 } as const;
/** Rough travel time for "Close by": a drive under this many km (at DRIVE_KMH), beyond it only the distance. */
export const DRIVE_MAX_KM = 450;
export const DRIVE_KMH = 65;

/** What a searcher chose (search_no_results): open a House · be told · a House close by · the same vibe elsewhere · nothing. */
export const EMPTY_WAYS = ["open", "notify", "close_by", "same_vibe", "none"] as const;
export type EmptyWay = (typeof EMPTY_WAYS)[number];
