// Mock: three Creator Houses (CLAUDE.md "Creator-Unterschritte") – what the host makes, their (self-reported) size, filming in the House.
// IRL House Bangkok a Stream House, Streaming Villa Lisbon too, Creator House Uluwatu films now and then.
import type { CreatorInfo, Filming } from "@/lib/creator";
import type { Stay } from "@/lib/mock";
import { migrateThemes } from "@/lib/data/taxonomy";

const CREATOR_HOUSES: Record<string, { creator: CreatorInfo; filming: Filming }> = {
  s22: { creator: { formats: ["irl", "short"], size: "10-100k" }, filming: "stream" },
  s21: { creator: { formats: ["video", "irl"], size: "100k+" }, filming: "stream" },
  s2: { creator: { formats: ["video", "photo", "short"], size: "1-10k" }, filming: "some" },
};

export function withCreatorInfo(stay: Stay): Stay {
  const info = CREATOR_HOUSES[stay.id];
  return info ? { ...stay, creator: info.creator, filming: info.filming } : stay;
}

/** Every mock House migrated into the three layers (CLAUDE.md "Themes in drei Ebenen"): its old themes → people and activities; Social →
 *  vibe together when it has no vibe of its own. */
export function withTaxonomy(stay: Stay): Stay {
  if (stay.people || stay.activities) return stay;
  const t = migrateThemes([stay.vibe, ...(stay.moreVibes ?? [])], stay.houseVibe ?? null);
  return { ...stay, people: t.people, activities: t.activities, ...(t.vibe && { houseVibe: t.vibe }) };
}
