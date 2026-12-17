// Start a House's templates (CLAUDE.md "Start a House – Templates"): ONE sorted list – the order here is the order on step 0. An entry points to
// a Suggested House from Explore (by its id) or is a template of its own (a Suggested House as its base, with its own title, theme, mood).
// Mixed by theme, place and mood – not all calm.
import type { Stay } from "@/lib/types";
import type { Vibe } from "@/lib/mock";
import { SUGGESTED_HOUSES } from "./suggestedHouses";
import type { CreatorInfo, Filming } from "@/lib/creator";

type OwnTemplate = { id: string; base: string; title: string; vibe: Vibe; lifestyle: "calm" | "focus" | "social" | "active" | "build"; line: string; /** A creator template (CLAUDE.md "Creator-Unterschritte") */ creator?: CreatorInfo; filming?: Filming };
type TemplateEntry = { suggested: string } | { own: OwnTemplate };

export const HOUSE_TEMPLATES: readonly TemplateEntry[] = [
  { suggested: "sg-040" }, // Creator house · Canggu · focus
  // IRL Stream House · Bangkok (CLAUDE.md "Creator-Unterschritte"): Creator, IRL streams, a Stream House.
  { own: { id: "tpl-bangkok-stream", base: "sg-013", title: "IRL Stream House · Bangkok", vibe: "creator", lifestyle: "build", line: "Stream the city together – night markets, rooftops, collabs every day.", creator: { formats: ["irl", "short"], size: null }, filming: "stream" } },
  { suggested: "sg-013" }, // Social month · Bangkok
  { suggested: "sg-121" }, // Surf month · Cape Town
  { suggested: "sg-073" }, // Founder house · Lisbon
  { suggested: "sg-031" }, // Active month · Chiang Mai
  { own: { id: "tpl-lisbon-social", base: "sg-079", title: "Social month in Lisbon", vibe: "social", lifestyle: "social", line: "Long dinners, rooftops, a crew to explore the city with." } },
  { suggested: "sg-055" }, // Slow month · Ubud · calm
  { suggested: "sg-100" }, // Surf & work · Da Nang
  { suggested: "sg-097" }, // Focus month · Mexico City
  { suggested: "sg-052" }, // Active month · Canggu
  { own: { id: "tpl-tbilisi-culture", base: "sg-118", title: "Culture month in Tbilisi", vibe: "culture", lifestyle: "social", line: "Old town, wine bars, art – a month to take it all in together." } },
  { suggested: "sg-010" }, // Founder house · Bangkok
  { suggested: "sg-088" }, // Focus month · Medellín
  { suggested: "sg-070" }, // Social month · Ubud
  { suggested: "sg-109" }, // Slow month · Koh Phangan · calm
];

/** The templates as Houses, in the list's order (an entry whose Suggested House isn't there is left out). */
export function houseTemplates(): Stay[] {
  // A hidden idea (active: false) is no template either.
  const byId = new Map(SUGGESTED_HOUSES.filter((h) => h.active !== false).map((h) => [h.id, h]));
  return HOUSE_TEMPLATES.flatMap((entry) => {
    if ("suggested" in entry) {
      const house = byId.get(entry.suggested);
      return house ? [house] : [];
    }
    const base = byId.get(entry.own.base);
    if (!base) return [];
    const { id, title, vibe, lifestyle, line, creator, filming } = entry.own;
    return [{ ...base, id, slug: `template-${id}`, hostId: `suggested:${id}`, title, vibe, lifestyle, description: line, hostNote: line, ...(creator && { creator }), ...(filming && { filming }) } as Stay];
  });
}
