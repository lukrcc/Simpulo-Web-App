// /go – "Where to next?" in four steps (CLAUDE.md "Such-Kapsel als Einstieg"). Structure only, no words (en.ts explore.go).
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
  { key: "weekend", weeks: { min: 0, max: 1 }, length: "weekend" },
  { key: "short", weeks: { min: 1, max: 2 }, length: "weeks" },
  { key: "month", weeks: { min: 3, max: 6 }, length: "month" },
  { key: "months", weeks: { min: 8, max: 13 }, length: "long" },
  { key: "longer", weeks: { min: 13, max: 52 }, length: "long" },
] as const satisfies readonly { key: string; weeks: { min: number; max: number }; length: LengthKey }[];
export type GoDurationKey = (typeof GO_DURATIONS)[number]["key"];

/** The steps. */
export const GO_STEPS = ["where", "when", "long", "vibe"] as const;
export type GoStep = (typeof GO_STEPS)[number];
