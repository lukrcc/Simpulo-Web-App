// "What is it like to live with this person?" (CLAUDE.md "Profil: Wie ist es, mit dieser Person zu wohnen?") – structure only, the words
// in en.ts profile.living.* and profile.knownFor.*.
//
// Six fixed living fields (User.living + User.languages): rhythm · order · social · work hours · cooking · languages. Shown on the profile
// as symbol rows in the card "Living with {name}", chosen in Edit profile › "How you live" as capsules. The first three also feed the Crew
// fit model's houseVibe (livingToVibe), so matching keeps working.
//
// Known for: positive labels only, given after a House by the people who lived with you (the Simpulo card "Give your crew a nod", up to 2
// per housemate, voluntary). No negative options – criticism only through the existing anonymous notes to the host.
import type { HouseVibe, Living } from "@/lib/types";

export const LIVING_OPTIONS = {
  rhythm: ["early", "night", "flexible"],
  order: ["tidy", "relaxed"],
  social: ["social", "quiet", "balanced"],
  work: ["nineToFive", "early", "late", "flexible", "off"],
  cooking: ["cook", "sometimes", "out"],
  smoking: ["no", "yes"],
} as const satisfies { [K in keyof Omit<Living, "workTz" | "workText">]-?: readonly NonNullable<Living[K]>[] };

export type LivingField = keyof typeof LIVING_OPTIONS;
export const LIVING_FIELDS: readonly LivingField[] = ["rhythm", "order", "social", "work", "cooking", "smoking"];

/** The symbol of each answer (the profile's rows); "Flexible" / "Balanced" / "Relaxed" / "Eats out" keep a neutral one. */
export const LIVING_EMOJI: { [K in LivingField]: Record<(typeof LIVING_OPTIONS)[K][number], string> } = {
  rhythm: { early: "☀️", night: "🌙", flexible: "🔄" },
  order: { tidy: "🧹", relaxed: "🛋️" },
  social: { social: "🎉", quiet: "🎧", balanced: "⚖️" },
  work: { nineToFive: "💻", early: "💻", late: "💻", flexible: "💻", off: "🏖️" },
  cooking: { cook: "🍳", sometimes: "🥘", out: "🥡" },
  smoking: { no: "🚭", yes: "🚬" },
};
export const LANGUAGES_EMOJI = "🗣";

/** Every positive label someone can be known for – in this order on the profile (the most given first). */
export const KNOWN_FOR = ["cook", "tidy", "fun", "quiet", "host", "helpful"] as const;
export type KnownForTag = (typeof KNOWN_FOR)[number];
/** A housemate gives at most this many labels to each person. */
export const KNOWN_FOR_PER_PERSON = 2;

/** The Crew fit model's houseVibe from the living fields (rhythm, social, order) – energy stays as it was. */
export function livingToVibe(living: Living, before?: HouseVibe): HouseVibe {
  const step = { early: 1, flexible: 2, night: 3, quiet: 1, balanced: 2, social: 3, tidy: 1, relaxed: 3 } as const;
  return {
    ...before,
    ...(living.rhythm && { rhythm: step[living.rhythm] }),
    ...(living.social && { social: step[living.social] }),
    ...(living.order && { tidy: step[living.order] }),
  };
}

/** The living fields from an older houseVibe (profiles that only answered the four vibe questions). */
export function vibeToLiving(vibe: HouseVibe | undefined): Living {
  if (!vibe) return {};
  return {
    ...(vibe.rhythm && { rhythm: vibe.rhythm === 1 ? "early" : vibe.rhythm === 3 ? "night" : "flexible" }),
    ...(vibe.social && { social: vibe.social === 1 ? "quiet" : vibe.social === 3 ? "social" : "balanced" }),
    ...(vibe.tidy && { order: vibe.tidy === 3 ? "relaxed" : "tidy" }),
  };
}

/** A person's living fields: their own, filled up from their houseVibe. */
export const livingOf = (user: { living?: Living; houseVibe?: HouseVibe }): Living => ({ ...vibeToLiving(user.houseVibe), ...user.living });
