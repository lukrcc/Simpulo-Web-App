// The three layers of "what a House is" (CLAUDE.md "Themes in drei Ebenen"), ONE place for Find my people, Start a House and Explore:
//   people (WHO, at most 2) – creators · founders · remote · students · travelers
//   activities (WHAT, at most 3, optional) – surf · fitness · wellness · adventure · culture · nightlife · food
//   vibe (HOW) – own · balanced · together (the House vibe)
// The old single theme list (config/themes.ts, `Stay.vibe` / `moreVibes`, a search's `themes`) is migrated on read: Social → vibe together
// (when no vibe is set), Holiday → gone, Party → nightlife, Creator / Founder / Remote work / Students → people, the rest → activities.
// The old theme stays stored next to it (derived from the new layers – `legacyVibesOf`) so older parts keep working.
import { Camera, Compass, GraduationCap, Landmark, Laptop, Leaf, Moon, Mountain, Rocket, Sparkles, Utensils, WavesHorizontal, Dumbbell, type LucideIcon } from "lucide-react";
import type { Vibe } from "@/lib/mock";

// The categories (CLAUDE.md "Find my people – 8 Kategorien"): WHO the House is for, ONE list for Find my people, Start a House, the cards'
// badge and Explore's rows. "open" (Open to all) is exclusive and fits everyone. Kept extendable – later perhaps: families, 50+, artists,
// language exchange (add a key here, its words in en.ts `taxonomy.people` / `taxonomy.peopleSub`, an icon below).
export const PEOPLE = ["open", "remote", "creators", "founders", "students", "wellness", "active", "adventurers"] as const;
export type PeopleKey = (typeof PEOPLE)[number];
export const ACTIVITIES = ["surf", "fitness", "wellness", "adventure", "culture", "nightlife", "food"] as const;
export type ActivityKey = (typeof ACTIVITIES)[number];
export type TaxonKey = PeopleKey | ActivityKey;
export type HouseVibeKey = "own" | "balanced" | "together";

export const PEOPLE_MAX = 3;

/** Each category's colour (CLAUDE.md "Find people – Schritt 1 leichter"): a soft pastel circle behind the icon, the icon in a darker shade of
 *  the same colour (≥ 4.5 : 1 on the pastel). Dark mode tints the circle from `ink` (tokens.css .category-dot). */
export const CATEGORY_COLOR: Record<PeopleKey, { soft: string; ink: string }> = {
  open: { soft: "#fde3d3", ink: "#a8441c" },
  remote: { soft: "#d9ecfb", ink: "#1f5f92" },
  creators: { soft: "#fde0d0", ink: "#a14a24" },
  founders: { soft: "#e6e0fa", ink: "#5a46a8" },
  students: { soft: "#fbf0c7", ink: "#7d6210" },
  wellness: { soft: "#dfeedd", ink: "#3d6b3a" },
  active: { soft: "#d3f2e6", ink: "#1d6a50" },
  adventurers: { soft: "#f1e6d4", ink: "#7a5a2c" },
};
/** The activities still offered as their own step – the others are categories now (wellness, surf/fitness → active, adventure → adventurers). */
export const OFFERED_ACTIVITIES = ["culture", "nightlife", "food"] as const satisfies readonly ActivityKey[];
export const ACTIVITIES_MAX = 3;

export const TAXON_ICON: Record<TaxonKey, LucideIcon> = {
  open: Sparkles,
  active: Dumbbell,
  adventurers: Compass,
  creators: Camera,
  founders: Rocket,
  remote: Laptop,
  students: GraduationCap,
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
  "surf-water": { people: "active" },
  fitness: { people: "active" },
  wellness: { people: "wellness" },
  adventure: { people: "adventurers" },
  culture: { activity: "culture" },
  party: { activity: "nightlife" },
  social: { people: "open" },
  holiday: { people: "open" },
};

/** New layer → the old theme stored beside it (for the older parts: images, titles, Explore's sub themes). */
const TO_VIBE: Record<TaxonKey, Vibe> = {
  creators: "creator",
  founders: "founder",
  remote: "remote-work",
  students: "students",
  open: "social",
  active: "fitness",
  adventurers: "adventure",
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

/** Stored layers in today's categories (CLAUDE.md "Find my people – 8 Kategorien"): travelers → adventurers; the activities that are
 *  categories now move there (surf/fitness → active, wellness → wellness, adventure → adventurers); "open" stays alone; at most 3. */
const PEOPLE_RENAMED: Record<string, PeopleKey> = { travelers: "adventurers", easygoing: "open", social: "open", holiday: "open", calm: "wellness" };
const ACTIVITY_TO_PEOPLE: Partial<Record<string, PeopleKey>> = { surf: "active", fitness: "active", wellness: "wellness", adventure: "adventurers" };
export function normalizeLayers(people: readonly string[], activities: readonly string[]): { people: PeopleKey[]; activities: ActivityKey[] } {
  const out: PeopleKey[] = [];
  const add = (k: PeopleKey | undefined) => {
    if (k && !out.includes(k)) out.push(k);
  };
  for (const k of people) add(isPeople(k) ? k : PEOPLE_RENAMED[k]);
  for (const k of activities) add(ACTIVITY_TO_PEOPLE[k]);
  const rest = out.filter((k) => k !== "open");
  const cats = rest.length > 0 ? rest.slice(0, PEOPLE_MAX) : out.includes("open") ? (["open"] as PeopleKey[]) : [];
  const acts = activities.filter((k): k is ActivityKey => isActivity(k) && !ACTIVITY_TO_PEOPLE[k]);
  return { people: cats, activities: [...new Set(acts)].slice(0, ACTIVITIES_MAX) };
}

/** The three layers of anything that has them – or, for older data, migrated from its themes. */
export function taxonomyOf(x: { people?: readonly PeopleKey[]; activities?: readonly ActivityKey[]; houseVibe?: HouseVibeKey | null; vibe?: unknown; moreVibes?: readonly unknown[]; themes?: readonly unknown[] }): Taxonomy {
  const hv = x.houseVibe ?? (typeof x.vibe === "string" && (x.vibe === "own" || x.vibe === "balanced" || x.vibe === "together") ? (x.vibe as HouseVibeKey) : null);
  if (x.people || x.activities) return { ...normalizeLayers(x.people ?? [], x.activities ?? []), vibe: hv };
  const themes = [...(typeof x.vibe === "string" ? [x.vibe] : []), ...(x.moreVibes ?? []), ...(x.themes ?? [])].filter((t): t is string => typeof t === "string");
  const m = migrateThemes(themes, hv);
  return { ...normalizeLayers(m.people, m.activities), vibe: m.vibe };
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

/** Old values without a place in the taxonomy → the closest new term (CLAUDE.md "Explore-Kopf aufgeräumt ohne Kapseln"). */
const LEGACY_BADGE: Record<string, TaxonKey> = { holiday: "open", social: "open", easygoing: "open", calm: "wellness", together: "open", travelers: "adventurers" };

/** The card's ONE theme badge: the first people key, else the main activity, else an old value mapped (Holiday/Social → Open to all,
 *  Calm → Wellness); null when there is nothing. Only words of the current taxonomy ever show. */
export function badgeTaxonOf(x: Parameters<typeof taxonomyOf>[0] & { lifestyle?: string | null }): TaxonKey | null {
  const t = taxonomyOf(x);
  if (t.people[0]) return t.people[0];
  if (t.activities[0]) return t.activities[0];
  const old = [...(typeof x.vibe === "string" ? [x.vibe] : []), ...(x.moreVibes ?? []), ...(typeof x.lifestyle === "string" ? [x.lifestyle] : [])];
  for (const v of old) if (typeof v === "string" && LEGACY_BADGE[v]) return LEGACY_BADGE[v];
  return null;
}

const overlapCount = <T,>(a: readonly T[], b: readonly T[]) => a.filter((x) => b.includes(x)).length;

/** How well two sides fit (Find my people): people weigh most, then the vibe, then activities – 0 when nothing at all is shared. */
export function taxonomyScore(a: Taxonomy, b: Taxonomy): number {
  // "Open to all" fits everything (CLAUDE.md "Find my people – 8 Kategorien"): a search or a House with "open" matches every other side.
  const open = a.people.includes("open") || b.people.includes("open") ? 1 : 0;
  return open + 3 * overlapCount(a.people, b.people) + (a.vibe && b.vibe && a.vibe === b.vibe ? 2 : 0) + overlapCount(a.activities, b.activities);
}

// "What are you into?" (CLAUDE.md "Find people – Schritt 1 quer, ein Interessen-Schritt"): ONE tag list for Find people and Start a House –
// it replaces the categories' own extra questions (creator formats and size, the sports). Each tag names the categories it belongs to, so the
// step shows the picked categories' tags first ("open" = for anyone). Words in en.ts `taxonomy.interests`, reasons `matching.reasons.into`.
// `aliases`: older free words (a House's `interests`, profiles) that mean the same tag. A new tag = one line here + its word + its reason.
export const INTERESTS = [
  { key: "streaming", cats: ["creators"], aliases: ["irl streaming", "twitch"] },
  { key: "vlogging", cats: ["creators"], aliases: ["content", "youtube"] },
  { key: "photography", cats: ["creators", "adventurers"], aliases: ["photo", "photos"] },
  { key: "podcasting", cats: ["creators"], aliases: ["podcast"] },
  { key: "editing", cats: ["creators"], aliases: [] },
  { key: "startup", cats: ["founders"], aliases: ["startups", "founder"] },
  { key: "ecommerce", cats: ["founders"], aliases: [] },
  { key: "ai", cats: ["founders", "remote"], aliases: [] },
  { key: "coding", cats: ["remote", "founders"], aliases: ["gamedev", "dev"] },
  { key: "design", cats: ["remote", "creators"], aliases: [] },
  { key: "writing", cats: ["remote", "creators"], aliases: [] },
  { key: "studying", cats: ["students"], aliases: ["study"] },
  { key: "languages", cats: ["students", "adventurers"], aliases: ["language exchange"] },
  { key: "surf", cats: ["active", "adventurers"], aliases: ["surfing"] },
  { key: "gym", cats: ["active"], aliases: ["fitness", "crossfit"] },
  { key: "running", cats: ["active"], aliases: [] },
  { key: "yoga", cats: ["wellness", "active"], aliases: ["pilates"] },
  { key: "martialArts", cats: ["active"], aliases: ["muay thai", "bjj", "boxing"] },
  { key: "climbing", cats: ["active", "adventurers"], aliases: [] },
  { key: "diving", cats: ["active", "adventurers"], aliases: ["snorkeling"] },
  { key: "cycling", cats: ["active"], aliases: [] },
  { key: "hiking", cats: ["adventurers", "active"], aliases: ["walking"] },
  { key: "roadTrips", cats: ["adventurers"], aliases: ["scooters"] },
  { key: "meditation", cats: ["wellness"], aliases: [] },
  { key: "sauna", cats: ["wellness"], aliases: ["recovery"] },
  { key: "healthyFood", cats: ["wellness"], aliases: ["healthy food", "nutrition"] },
  { key: "food", cats: ["open"], aliases: ["street food", "seafood", "markets", "night markets", "dinners", "late dinners"] },
  { key: "cooking", cats: ["open"], aliases: [] },
  { key: "nightlife", cats: ["open"], aliases: ["party"] },
  { key: "culture", cats: ["open"], aliases: ["temples", "city walks", "art"] },
  { key: "music", cats: ["open"], aliases: [] },
  { key: "coffee", cats: ["open", "remote"], aliases: [] },
  { key: "gaming", cats: ["open", "creators"], aliases: ["cozy games", "chess"] },
  { key: "reading", cats: ["open", "students"], aliases: ["books"] },
  { key: "beach", cats: ["open"], aliases: ["beaches", "sunsets"] },
  { key: "boardGames", cats: ["open"], aliases: [] },
] as const satisfies readonly { key: string; cats: readonly PeopleKey[]; aliases: readonly string[] }[];
export type InterestKey = (typeof INTERESTS)[number]["key"];
/** At most this many tags; the step first shows this many, the rest behind "Show more". */
export const INTERESTS_MAX = 10;
export const INTERESTS_SHOWN = 20;

export const isInterestKey = (k: string): k is InterestKey => INTERESTS.some((i) => i.key === k);

/** A word (a tag key, an alias, or something typed) → its tag key; anything else stays as typed (lower case, trimmed). */
export function interestOf(word: string): string {
  const w = word.trim().toLowerCase();
  const hit = INTERESTS.find((i) => i.key.toLowerCase() === w || (i.aliases as readonly string[]).includes(w));
  return hit ? hit.key : w;
}
/** Words into tags, each once (a House's old `interests`, a search's tags). */
export const interestsOf = (words: readonly string[] = []): string[] => [...new Set(words.map(interestOf).filter(Boolean))];

/** The step's order: the tags of the picked categories first (in list order), then the rest. "Anyone" picked: the "open" tags first. */
export function orderedInterests(people: readonly PeopleKey[]): InterestKey[] {
  const first = INTERESTS.filter((i) => (i.cats as readonly PeopleKey[]).some((c) => people.includes(c)));
  return [...first, ...INTERESTS.filter((i) => !first.includes(i))].map((i) => i.key);
}
