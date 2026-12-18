// The social cover rule (CLAUDE.md "Explore-Karten = soziales Titelbild"): every card's title picture shows people DOING something – alone or
// in a group (aim: about half groups), the activity in front, candid, from behind or at a middle distance. No portraits, selfies, posing,
// faces in close-up, empty rooms or profile photos. Search terms per category; NEVER the place's name – the climate (lib/data/regions.ts) is added instead. The fetch script
// (scripts/fetch-social-covers.ts, by hand only) fills socialCoverCandidates.json; getHouseCover draws from it first.
import type { PeopleKey } from "@/lib/data/taxonomy";
import type { ClimateRegion } from "@/lib/data/regions";
import socialJson from "@/lib/data/socialCoverCandidates.json";

export const SOCIAL_QUERIES: Record<PeopleKey, readonly string[]> = {
  open: ["friends dinner table laughing", "group terrace sunset", "friends hiking together", "person walking market"],
  remote: ["people working together long table", "person laptop terrace view", "friends laptops cafe"],
  founders: ["people working together long table", "person laptop terrace view", "team whiteboard together"],
  creators: ["friends filming together", "person filming camera outdoors", "musician playing outdoors"],
  students: ["students studying together cafe", "student reading library", "friends walking campus"],
  wellness: ["group yoga outdoors", "person meditating nature", "friends cooking together"],
  active: ["group workout outdoors", "surfer riding wave", "friends surfing together", "person running beach"],
  adventurers: ["friends hiking together", "group terrace sunset", "person climbing rock", "backpacker walking trail"],
};

/** The climate words added to a search (never a place name). */
export const CLIMATE_WORDS: Record<ClimateRegion, string> = {
  tropical: "tropical",
  mediterranean: "mediterranean",
  "european city": "european city",
  mountain: "mountain",
};

/** A search term for a category in a climate. */
export const socialQueryOf = (category: PeopleKey, climate: ClimateRegion, i = 0): string => {
  const list = SOCIAL_QUERIES[category];
  return `${list[i % list.length]} ${CLIMATE_WORDS[climate]}`;
};

export interface SocialCandidate {
  id: string;
  url: string;
  photographer: string;
  source: string;
  sourceUrl: string;
  license: string;
  query: string;
  categories: PeopleKey[];
  /** The climates it fits; empty = any */
  climates: ClimateRegion[];
  /** A group (2+ people) – the rest one person doing something */
  group?: boolean;
}

export const SOCIAL_CANDIDATES = socialJson as SocialCandidate[];
