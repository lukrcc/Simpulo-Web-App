// /go – "Where to next?" in four steps (CLAUDE.md "Such-Kapsel als Einstieg"). Structure only, no words (en.ts explore.go).
import type { DurationStepKey } from "@/config/durations";
import type { LengthKey } from "@/lib/exploreFilters";

/** Step 1: the six destinations as picture tiles (+ the "Open to anywhere" pill). `image`: a city/landscape photo of the place, never an
 *  interior (Bangkok: the skyline from the mock places); without one the cover of the most popular House there (lib/data/placeImage). */
export const GO_DESTINATIONS = [
  { label: "Bali", placeId: "area:bali", type: "region", image: "/destinations/canggu.jpg" },
  { label: "Lisbon", placeId: "lisbon", type: "city", image: "/destinations/lisbon.jpg" },
  { label: "Bangkok", placeId: "bangkok", type: "city", image: "/mock/places/pl-bkk-thonglor/01.jpg" },
  { label: "Chiang Mai", placeId: "chiang-mai", type: "city", image: "/destinations/chiang-mai.jpg" },
  { label: "Ericeira", placeId: "ericeira", type: "city", image: "/destinations/ericeira.jpg" },
  { label: "Madeira", placeId: "area:madeira", type: "region", image: "/destinations/funchal-madeira.jpg" },
] as const;

/** Step 3: how long – the weeks (for the intent) and the Houses filter's length (?len=). */
export const GO_DURATIONS = [
  { key: "weekend", weeks: { min: 0, max: 1 }, length: "weekend", step: "weekend" },
  { key: "short", weeks: { min: 1, max: 2 }, length: "weeks", step: "w2" },
  { key: "month", weeks: { min: 3, max: 6 }, length: "month", step: "m1" },
  { key: "months", weeks: { min: 8, max: 13 }, length: "long", step: "m2" },
  { key: "longer", weeks: { min: 13, max: 52 }, length: "long", step: "m4" },
] as const satisfies readonly { key: string; weeks: { min: number; max: number }; length: LengthKey; /** Start a House's duration step (the saved search's shape) */ step: DurationStepKey }[];
export type GoDurationKey = (typeof GO_DURATIONS)[number]["key"];

/** The steps (CLAUDE.md "Find my people – Ablauf und Ergebnis"): start (only with saved searches) · where · when · how long · themes · vibe ·
 *  the result on the same page. */
// The creator steps only with the theme Creator (CLAUDE.md "Creator-Unterschritte").
// The emotional order (CLAUDE.md "Find my people – emotionaler Ablauf"): who → (creator: formats, size) → what → how (creator: filming) →
// when → how long → where (optional) → the result.
// "What kind of crew?" (Same focus / Mix it up) right after "How do you like to live?" (CLAUDE.md "Interessen, Skills, Crew-Art").
// CLAUDE.md "Find people – Budget, Sprache, Zeitzone, Women only": Active's sports after "What do you love doing?", the budget right after
// "How long", "A few details" (languages, women only, work hours – optional) the last step before the place.
// CLAUDE.md "Find people – Schritt 1 quer, ein Interessen-Schritt": the categories' own extra questions (creator formats and size, the
// sports) are gone – ONE optional step "What are you into?" (the tags) right after the categories replaces them and "What do you love doing?".
export const GO_STEPS = ["start", "people", "into", "vibe", "crewMix", "creatorFilming", "when", "long", "budget", "details", "where", "result"] as const;
/** The live counter shows a number only from this many matches – below, "We'll find them for you". */
export const FIND_COUNTER_MIN = 10;
export const GO_CREATOR_STEPS = ["creatorFilming"] as const;
/** Hidden for now (CLAUDE.md "Karten radikal vereinfacht"): "What kind of crew?" and "Filming" – the fields stay in the data with their defaults. */
export const GO_HIDDEN_STEPS: readonly string[] = ["crewMix", "creatorFilming"];
/** At most this many places, and themes. */
export const GO_MAX_PLACES = 3;
export const GO_MAX_THEMES = 3;
/** The avatars fly together before the result (ms). */
export const GO_GATHER_MS = 800;
export type GoStep = (typeof GO_STEPS)[number];
