// The House page's new parts in the mock (CLAUDE.md "House-Detail"): the join mode, the interests, the amenities – deterministic per House
// (no clock, no randomness), filled from what the House already says (its tags, its theme, its description and "About the space").
import type { Stay } from "./mock";

const THEME_INTEREST: Record<string, string> = {
  fitness: "Fitness", "surf-water": "Surf", "remote-work": "Remote work", founder: "Startup", creator: "Creator", wellness: "Wellness", adventure: "Hiking",
  culture: "Culture", party: "Nightlife", holiday: "Beach", social: "Dinners", students: "Studying",
};

/** A small stable number from the House's id. */
function seedOf(id: string): number {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

export function withHouseDetail(stay: Stay): Stay {
  const seed = seedOf(stay.id);
  const text = `${stay.description ?? ""} ${stay.workSetup ?? ""} ${stay.title}`.toLowerCase();
  const interests = stay.interests ?? [...new Set([THEME_INTEREST[stay.vibe], ...(stay.tags ?? [])].filter((x): x is string => Boolean(x)))].slice(0, 4);
  const amenities: NonNullable<Stay["amenities"]> = stay.amenities ?? [
    "wifi" as const,
    ...(seed % 3 !== 0 || /\bac\b|air/.test(text) ? (["ac"] as const) : []),
    ...(seed % 2 === 0 ? (["washer"] as const) : []),
    "kitchen" as const,
    ...(/pool/.test(text) || stay.space?.shared?.includes("pool") ? (["pool"] as const) : []),
    ...(/desk|cowork|work/.test(text) || stay.space?.shared?.includes("workspace") ? (["workspace"] as const) : []),
  ];
  // About a quarter join straight in, a few are private (invite link only – never the current mock user's own); the rest ask (the default).
  const joinMode = stay.joinMode ?? (seed % 4 === 0 ? "open" : seed % 17 === 6 && !stay.isExample && stay.hostId !== "u1" ? "private" : "request");
  return { ...stay, interests, amenities, joinMode };
}
