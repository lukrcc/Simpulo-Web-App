// The entries into Open a House at the right moments (CLAUDE.md "Einstiege in Open a House"): each one starts the flow with what it
// already knows (place, dates, lifestyle, theme, crew, a House to copy) and says where it came from (?entry=, the event open_house_entry),
// so Admin › Analyse sees which entry brings Houses. At most one per screen, as a card – never a pop-up. Structure only; words in en.ts
// `openEntries.*`.

export const OPEN_ENTRIES = [
  /** a) Explore: after 12 cards, once per list – "Not your dates? Open your own House." */
  "explore",
  /** b) A search that found nothing (PlaceWaiting) – starts with the place */
  "emptySearch",
  /** c) A full House page – "Love this vibe? Open the next one." (a copy: place, lifestyle, theme, price range) */
  "fullHouse",
  /** d) A request that didn't work out, or the waitlist – "Open your own House nearby" (place, dates) */
  "declined",
  /** e) The House chat 28 days before the end – "Where next? Keep the crew together." (the crew invited) */
  "chatNext",
  /** f) Your houses after moving out – "Do it again" */
  "doItAgain",
  /** g) Your houses › Hosting – "+ Open another House" (the values of the last hosted House) */
  "hostAnother",
  /** h) Profile › Next with a place and month – "Open a House in {place} for {month}?" */
  "profileNext",
  /** i) Your people › a person – "Plan a House with {name}" */
  "planWith",
] as const;
export type OpenEntry = (typeof OPEN_ENTRIES)[number];

/** The letters of the prompt, for the admin's table. */
export const ENTRY_LETTER: Record<OpenEntry, string> = {
  explore: "a",
  emptySearch: "b",
  fullHouse: "c",
  declined: "d",
  chatNext: "e",
  doItAgain: "f",
  hostAnother: "g",
  profileNext: "h",
  planWith: "i",
};

export const ENTRY_PARAM = "entry";
export const isOpenEntry = (value: string | null): value is OpenEntry => (OPEN_ENTRIES as readonly string[]).includes(value ?? "");

/** a) Explore: the card after this many House cards (once per list). */
export const EXPLORE_ENTRY_AFTER = 12;
/** e) The chat card this many days before a House ends. */
export const CHAT_NEXT_DAYS_BEFORE_END = 28;

/** A /create link with its entry: "/create?place=…" + "&entry=fullHouse". */
export function withEntry(href: string, entry: OpenEntry): string {
  return `${href}${href.includes("?") ? "&" : "?"}${ENTRY_PARAM}=${entry}`;
}
