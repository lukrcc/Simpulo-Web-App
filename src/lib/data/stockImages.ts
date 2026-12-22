// Simpulo's own picture library (CLAUDE.md "Ideas aus Houses"), the last fallback for an idea card: a picture by city, else by category (same
// climate first), deterministic per seed. Mock: it reads the idea pictures we already hold (lib/data/ideas.ts) – later a curated library behind
// the same function (Firestore `stockImages`, licences checked).
import { IDEA_ENTRIES } from "@/lib/data/ideas";
import { climateOf } from "@/lib/data/regions";
import type { PeopleKey } from "@/lib/data/taxonomy";

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const norm = (s: string) => s.trim().toLowerCase();

/** A library picture for a city and a category – the city's own first, then the category in the same climate, then the category anywhere. */
export function stockImageFor(city: string, category: PeopleKey, seed: string): string | null {
  const withImage = IDEA_ENTRIES.filter((e) => e.image);
  const sameCity = withImage.filter((e) => norm(e.city) === norm(city));
  const sameCat = withImage.filter((e) => e.category === category);
  const climate = climateOf(city);
  const sameClimate = sameCat.filter((e) => climateOf(e.city) === climate);
  const pool = sameCity.length > 0 ? sameCity : sameClimate.length > 0 ? sameClimate : sameCat;
  return pool.length > 0 ? pool[hash(seed) % pool.length].image : null;
}
