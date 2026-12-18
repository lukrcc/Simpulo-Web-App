// Find my people's mock seekers (CLAUDE.md "Find my people – Ablauf und Ergebnis"): people who saved a search like yours – only for the
// mock (dev/demo), never in production. They make the three results testable: A Houses fit · B no House, but people want the same · C nobody.
// A seeker is one of the mock users (first name + photo come from them); the search has Start a House's shape (place, months, how long,
// themes, vibe). Later: the saved searches of real people from the backend.
import { USES_MOCK_DATA } from "@/lib/appMode";
import type { DurationStepKey } from "@/config/durations";
import type { Vibe } from "@/lib/mock";
import type { CreatorInfo, Filming } from "@/lib/creator";

export interface Seeker {
  id: string;
  /** A mock user – the face and first name */
  userId: string;
  /** Place ids (lib/data/places) – empty: open to anywhere */
  placeIds: string[];
  /** "YYYY-MM" – empty: flexible */
  months: string[];
  durationStep: DurationStepKey;
  themes: Vibe[];
  houseVibe: "own" | "balanced" | "together";
  /** A creator (CLAUDE.md "Creator-Unterschritte"): what they make, their size; filming in the House */
  creator?: CreatorInfo;
  filming?: Filming;
  /** "Auto-start a House when someone matches" (CLAUDE.md "Find people – Auto-Start") – mock: most say yes (autoStartOf) */
  autoStart?: boolean;
}

/** Mock: whether a seeker auto-starts (all but a few) and when they saved their search (the earliest becomes the host). */
export const autoStartOf = (k: Seeker) => k.autoStart ?? !["sk-4", "sk-9", "sk-14"].includes(k.id);
export const seekerSince = (k: Seeker) => `2026-11-${String(1 + (Number(k.id.slice(3)) % 28)).padStart(2, "0")}T09:00:00.000Z`;

const SEEKERS: Seeker[] = [
  // Madeira in spring: nobody hosts there yet – B ("4 people want the same").
  { id: "sk-1", userId: "u5", placeIds: ["area:madeira"], months: ["2027-04", "2027-05"], durationStep: "m1", themes: ["remote-work", "adventure"], houseVibe: "balanced" },
  { id: "sk-2", userId: "u8", placeIds: ["area:madeira", "lisbon"], months: ["2027-05"], durationStep: "m1", themes: ["remote-work"], houseVibe: "together" },
  { id: "sk-3", userId: "u11", placeIds: ["area:madeira"], months: ["2027-05", "2027-06"], durationStep: "w6", themes: ["adventure", "wellness"], houseVibe: "balanced" },
  { id: "sk-4", userId: "u14", placeIds: [], months: ["2027-05"], durationStep: "m1", themes: ["remote-work"], houseVibe: "own" },
  // Bali, Lisbon, Bangkok: alongside the Houses there.
  { id: "sk-5", userId: "u7", placeIds: ["area:bali"], months: ["2027-03"], durationStep: "m1", themes: ["surf-water", "wellness"], houseVibe: "balanced" },
  { id: "sk-6", userId: "u9", placeIds: ["area:bali", "bangkok"], months: ["2027-02", "2027-03"], durationStep: "m2", themes: ["fitness"], houseVibe: "together" },
  { id: "sk-7", userId: "u12", placeIds: ["lisbon"], months: ["2027-04"], durationStep: "m1", themes: ["founder", "creator"], houseVibe: "together" },
  { id: "sk-8", userId: "u15", placeIds: ["bangkok"], months: ["2027-01", "2027-02"], durationStep: "w2", themes: ["social", "culture"], houseVibe: "together" },
  { id: "sk-9", userId: "u18", placeIds: ["ericeira"], months: ["2027-06"], durationStep: "w3", themes: ["surf-water"], houseVibe: "own" },
  // Creators of different sizes (Bangkok, Bali, Lisbon): matched by size step and format, never "no filming" with a Stream House.
  { id: "sk-11", userId: "u23", placeIds: ["bangkok"], months: ["2027-02", "2027-03"], durationStep: "m1", themes: ["creator"], houseVibe: "together", creator: { formats: ["irl", "short"], size: "10-100k" }, filming: "stream" },
  { id: "sk-12", userId: "u24", placeIds: ["bangkok", "area:bali"], months: ["2027-03"], durationStep: "m1", themes: ["creator", "fitness"], houseVibe: "balanced", creator: { formats: ["short", "photo"], size: "1-10k" }, filming: "some" },
  { id: "sk-13", userId: "u25", placeIds: ["area:bali"], months: ["2027-03", "2027-04"], durationStep: "m2", themes: ["creator"], houseVibe: "together", creator: { formats: ["video", "podcast"], size: "100k+" }, filming: "stream" },
  { id: "sk-14", userId: "u26", placeIds: ["lisbon"], months: ["2027-04"], durationStep: "w3", themes: ["creator", "founder"], houseVibe: "own", creator: { formats: ["photo"], size: "<1k" }, filming: "none" },
  { id: "sk-10", userId: "u21", placeIds: ["chiang-mai"], months: ["2027-05"], durationStep: "m1", themes: ["remote-work", "wellness"], houseVibe: "own" },
];

export const MOCK_SEEKERS: readonly Seeker[] = USES_MOCK_DATA ? SEEKERS : [];
