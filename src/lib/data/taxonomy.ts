// The three layers of "what a House is" (CLAUDE.md "Themes in drei Ebenen"), ONE place for Find my people, Start a House and Explore:
//   people (WHO, at most 2) – creators · founders · remote · students · travelers
//   activities (WHAT, at most 3, optional) – surf · fitness · wellness · adventure · culture · nightlife · food
//   vibe (HOW) – own · balanced · together (the House vibe)
// The old single theme list (config/themes.ts, `Stay.vibe` / `moreVibes`, a search's `themes`) is migrated on read: Social → vibe together
// (when no vibe is set), Holiday → gone, Party → nightlife, Creator / Founder / Remote work / Students → people, the rest → activities.
// The old theme stays stored next to it (derived from the new layers – `legacyVibesOf`) so older parts keep working.
import { Camera, GraduationCap, Landmark, Laptop, Leaf, Luggage, Moon, Mountain, Rocket, Utensils, WavesHorizontal, Dumbbell, type LucideIcon } from "lucide-react";
import type { Vibe } from "@/lib/mock";

export const PEOPLE = ["creators", "founders", "remote", "students", "travelers"] as const;
export type PeopleKey = (typeof PEOPLE)[number];
export const ACTIVITIES = ["surf", "fitness", "wellness", "adventure", "culture", "nightlife", "food"] as const;
export type ActivityKey = (typeof ACTIVITIES)[number];
export type TaxonKey = PeopleKey | ActivityKey;
export type HouseVibeKey = "own" | "balanced" | "together";

export const PEOPLE_MAX = 2;
export const ACTIVITIES_MAX = 3;

export const TAXON_ICON: Record<TaxonKey, LucideIcon> = {
  creators: Camera,
  founders: Rocket,
  remote: Laptop,
  students: GraduationCap,
  travelers: Luggage,
  surf: WavesHorizontal,
  fitness: Dumbbell,
  wellness: Leaf,
  adventure: Mountain,
  culture: Landmark,
  nightlife: Moon,
  food: Utensils,
};

export const isPeople = (k: string): k is PeopleKey => (PEOPLE as readonly string[]).includes(k);
export const isActivity = (k: string): k is ActivityKey => (ACTIVITIES as readonly string[]).includes(k);

/** Old theme → new layer. */
const FROM_VIBE: Partial<Record<Vibe, { people?: PeopleKey; activity?: ActivityKey; vibe?: HouseVibeKey }>> = {
  creator: { people: "creators" },
  founder: { people: "founders" },
  "remote-work": { people: "remote" },
  students: { people: "students" },
  "surf-water": { activity: "surf" },
  fitness: { activity: "fitness" },
  wellness: { activity: "wellness" },
  adventure: { activity: "adventure" },
  culture: { activity: "culture" },
  party: { activity: "nightlife" },
  social: { vibe: "together" },
  // holiday: gone
};

/** New layer → the old theme stored beside it (for the older parts: images, titles, Explore's sub themes). */
const TO_VIBE: Record<TaxonKey, Vibe> = {
  creators: "creator",
  founders: "founder",
  remote: "remote-work",
  students: "students",
  travelers: "holiday",
  surf: "surf-water",
  fitness: "fitness",
  wellness: "wellness",
  adventure: "adventure",
  culture: "culture",
  nightlife: "party",
  food: "social",
};

export interface Taxonomy {
  people: PeopleKey[];
  activities: ActivityKey[];
  vibe: HouseVibeKey | null;
}

/** Old themes into the three layers (each once, within the maxima); a vibe already set wins over Social. */
export function migrateThemes(themes: readonly (string | null | undefined)[], vibe?: HouseVibeKey | null): Taxonomy {
  const out: Taxonomy = { people: [], activities: [], vibe: vibe ?? null };
  for (const t of themes) {
    const m = t ? FROM_VIBE[t as Vibe] : undefined;
    if (!m) continue;
    if (m.people && !out.people.includes(m.people) && out.people.length < PEOPLE_MAX) out.people.push(m.people);
    if (m.activity && !out.activities.includes(m.activity) && out.activities.length < ACTIVITIES_MAX) out.activities.push(m.activity);
    if (m.vibe && !out.vibe) out.vibe = m.vibe;
  }
  return out;
}

/** The three layers of anything that has them – or, for older data, migrated from its themes. */
export function taxonomyOf(x: { people?: readonly PeopleKey[]; activities?: readonly ActivityKey[]; houseVibe?: HouseVibeKey | null; vibe?: unknown; moreVibes?: readonly unknown[]; themes?: readonly unknown[] }): Taxonomy {
  const hv = x.houseVibe ?? (typeof x.vibe === "string" && (x.vibe === "own" || x.vibe === "balanced" || x.vibe === "together") ? (x.vibe as HouseVibeKey) : null);
  if (x.people || x.activities) return { people: [...(x.people ?? [])], activities: [...(x.activities ?? [])], vibe: hv };
  const themes = [...(typeof x.vibe === "string" ? [x.vibe] : []), ...(x.moreVibes ?? []), ...(x.themes ?? [])].filter((t): t is string => typeof t === "string");
  return migrateThemes(themes, hv);
}

/** The old themes stored beside the new layers: people first, then activities (the first is the House's main theme). */
export function legacyVibesOf(people: readonly PeopleKey[], activities: readonly ActivityKey[]): Vibe[] {
  return [...new Set([...people, ...activities].map((k) => TO_VIBE[k]))];
}

/** A House's people and activities – the card's badges and Explore's chips. */
export const taxaOf = (x: Parameters<typeof taxonomyOf>[0]): TaxonKey[] => {
  const t = taxonomyOf(x);
  return [...t.people, ...t.activities];
};

const overlapCount = <T,>(a: readonly T[], b: readonly T[]) => a.filter((x) => b.includes(x)).length;

/** How well two sides fit (Find my people): people weigh most, then the vibe, then activities – 0 when nothing at all is shared. */
export function taxonomyScore(a: Taxonomy, b: Taxonomy): number {
  return 3 * overlapCount(a.people, b.people) + (a.vibe && b.vibe && a.vibe === b.vibe ? 2 : 0) + overlapCount(a.activities, b.activities);
}
