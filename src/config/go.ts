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
  { key: "weekend", weeks: { min: 0, max: 1 }, length: "weekend", step: "weekend", months: 0.1 },
  { key: "short", weeks: { min: 1, max: 2 }, length: "weeks", step: "w2", months: 0.5 },
  { key: "month", weeks: { min: 3, max: 6 }, length: "month", step: "m1", months: 1 },
  { key: "months", weeks: { min: 8, max: 13 }, length: "long", step: "m2", months: 2 },
  { key: "longer", weeks: { min: 13, max: 52 }, length: "long", step: "m4", months: 3 },
] as const satisfies readonly { key: string; weeks: { min: number; max: number }; length: LengthKey; /** The stay in months for the budget's total (under a month: pro rata – a weekend 3 nights ÷ 30) */ months: number; /** Start a House's duration step (the saved search's shape) */ step: DurationStepKey }[];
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

/** Find people's search animation before a result (CLAUDE.md "Find people – Flow überarbeitet"): how long it plays (ms) – "Skip" ends it. */
export const MATCHING_ANIMATION_MS = 12000;
/** The search animation's faces (CLAUDE.md "Find people – Such-Animation in Bewegung"): one turn around your face (linear, endless) … */
export const ORBIT_DURATION_MS = 40000;
/** … and each face's gentle up-and-down (± px, 3–5 s, its own phase). */
export const FLOAT_AMPLITUDE_PX = 6;
/** The orbit's radius (px) and the faces on it (px). The animation's stage is sized from them (CLAUDE.md "Such-Animation – feste Bühne"):
 *  radius + float + half a face + a margin < half the stage – nothing leaves it, nothing overlaps the text below. */
export const ORBIT_RADIUS_PX = 112;
export const ORBIT_FACE_PX = 48;
/** The budget step's histogram (Houses by all-in price a person a month) shows only from this many Houses with a price – fewer say nothing. */
export const HISTOGRAM_MIN_POINTS = 20;

/** The no-match screen (CLAUDE.md "Find people – Kein-Treffer-Screen + gespeicherte Suche"): the "Start together" card from this many other
 *  compatible searches. */
export const GROUP_PROPOSAL_MIN_OTHERS = 1;
/** At most this many active (live or paused) searches a person – a new one beyond asks which to replace. */
export const MAX_ACTIVE_SEARCHES = 3;
/** A search ends with its latest wanted month, never later than this many days after it was saved. */
export const SEARCH_MAX_DAYS = 90;
