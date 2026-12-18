// Cover pools (CLAUDE.md "Titelbilder aus kuratierten Themen-Pools"): every House and idea gets its title picture from a curated pool for its
// theme – never a portrait, never a face in close-up, never a picture from a listing link. One pool for "together" (Anyone, mixed, no answers),
// one per category of the taxonomy, one per important interest. Each pool lists English search terms for the image API
// (scripts/fetch-cover-candidates.ts) and how many pictures it should hold once curated (Admin › System › Bilder).
import type { PeopleKey } from "@/lib/data/taxonomy";

export type CoverPoolId =
  | "together"
  | Exclude<PeopleKey, "open">
  | "surf"
  | "yoga"
  | "gym"
  | "hiking"
  | "food"
  | "nightlife"
  | "streaming"
  | "coworking"
  | "cooking"
  | "diving";

export type CoverPoolKind = "together" | "category" | "interest";

export interface CoverPool {
  id: CoverPoolId;
  kind: CoverPoolKind;
  /** How many approved pictures the pool should hold */
  target: number;
  /** English search terms for the image API – scenes, hands, things, people from behind; no portraits */
  queries: readonly string[];
}

export const COVER_POOLS: readonly CoverPool[] = [
  { id: "together", kind: "together", target: 40, queries: ["friends dinner table", "group cooking hands", "terrace sunset friends from behind", "long table outdoor dinner", "friends board games table", "villa pool friends", "shared kitchen breakfast", "rooftop friends evening"] },
  { id: "remote", kind: "category", target: 20, queries: ["laptop desk window view", "coworking space plants", "laptop beach terrace", "coffee laptop notebook", "home office tropical"] },
  { id: "creators", kind: "category", target: 20, queries: ["camera gear desk", "filming camera tripod", "music studio microphone", "photographer street", "editing laptop video"] },
  { id: "founders", kind: "category", target: 20, queries: ["whiteboard sticky notes", "laptop team table", "startup office loft", "notebook planning coffee", "coding screen night"] },
  { id: "students", kind: "category", target: 18, queries: ["library books table", "study notebook coffee", "bikes city street", "language books cafe", "campus walk autumn"] },
  { id: "wellness", kind: "category", target: 20, queries: ["yoga mat sunrise", "meditation cushion", "healthy bowl breakfast", "sauna wood", "journaling nature"] },
  { id: "active", kind: "category", target: 20, queries: ["boxing gloves", "surfboard beach", "running shoes", "kettlebell gym", "climbing wall chalk"] },
  { id: "adventurers", kind: "category", target: 20, queries: ["hiking trail mountain", "backpack viewpoint", "boat island turquoise", "desert road", "waterfall jungle"] },
  { id: "surf", kind: "interest", target: 10, queries: ["surfboards beach", "surf waves sunset", "surfboard rack", "surfer from behind"] },
  { id: "yoga", kind: "interest", target: 10, queries: ["yoga mat terrace", "yoga class outdoor from behind", "meditation group"] },
  { id: "gym", kind: "interest", target: 10, queries: ["gym weights", "kettlebell", "boxing gym", "crossfit box"] },
  { id: "hiking", kind: "interest", target: 10, queries: ["hiking boots trail", "hikers mountain ridge", "forest path"] },
  { id: "food", kind: "interest", target: 10, queries: ["street food market", "fruit market", "shared plates table", "breakfast bowl"] },
  { id: "nightlife", kind: "interest", target: 10, queries: ["rooftop bar night", "festival lights crowd", "live music small venue", "night market lights"] },
  { id: "streaming", kind: "interest", target: 10, queries: ["streaming setup", "gaming setup lights", "microphone desk", "camera desk"] },
  { id: "coworking", kind: "interest", target: 10, queries: ["coworking space", "laptop cafe", "desk plants window"] },
  { id: "cooking", kind: "interest", target: 10, queries: ["cooking hands kitchen", "chopping vegetables", "pasta making", "grill friends"] },
  { id: "diving", kind: "interest", target: 10, queries: ["scuba diving reef", "snorkel turquoise", "diving boat"] },
];

export const COVER_POOL_IDS = COVER_POOLS.map((p) => p.id);
export const coverPoolOf = (id: string): CoverPool | undefined => COVER_POOLS.find((p) => p.id === id);

/** An interest (taxonomy `INTERESTS` key) or old activity → its pool (unset: none, the category decides). */
export const INTEREST_POOL: Record<string, CoverPoolId> = {
  surf: "surf",
  yoga: "yoga",
  meditation: "yoga",
  gym: "gym",
  martialArts: "gym",
  running: "gym",
  fitness: "gym",
  hiking: "hiking",
  adventure: "hiking",
  food: "food",
  healthyFood: "food",
  coffee: "food",
  nightlife: "nightlife",
  music: "nightlife",
  streaming: "streaming",
  gaming: "streaming",
  vlogging: "streaming",
  podcasting: "streaming",
  coding: "coworking",
  ai: "coworking",
  design: "coworking",
  writing: "coworking",
  startup: "coworking",
  cooking: "cooking",
  diving: "diving",
};

/** One curated candidate (lib/data/coverCandidates.json; fetched by scripts/fetch-cover-candidates.ts). Source and photographer always kept. */
export interface CoverCandidate {
  id: string;
  /** The picture: a local file (mock) or the API's image URL (hotlinked, as the licence wants) */
  url: string;
  photographer: string;
  /** "pexels" · "pixabay" · "unsplash" */
  source: string;
  /** The photo's page at the source (the credit links there) */
  sourceUrl: string;
  /** The licence summary */
  license: string;
  query: string;
  pools: CoverPoolId[];
  /** Mock: the first `target` per pool start approved, so there are pictures at once */
  preApproved: CoverPoolId[];
}

/** The source's display name in the credit line. */
export const SOURCE_NAME: Record<string, string> = { pexels: "Pexels", pixabay: "Pixabay", unsplash: "Unsplash" };
