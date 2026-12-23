// Crew mix (CLAUDE.md "Crew-Mix als Host-Einstellung"): how the host wants the crew split by gender – open (anyone), balanced (half and half),
// women only, men only. Pure – no store, no clock: the caller passes the House's numbers and the genders of the people who are in (host and
// confirmed members). The profile's gender is never shown – it only decides which spots someone can take.
//   balanced: an even crew exactly half/half; an odd one may lean ±1 (each side at most the larger half).
//   diverse: counts on any free spot (open, balanced; women/men only when the host allows it – default no there).
import type { Stay, User } from "@/lib/types";

export const CREW_MIXES = ["open", "balanced", "women", "men"] as const;
export type CrewMix = (typeof CREW_MIXES)[number];
/** The profile's gender (User.gender: 'woman' | 'man' | 'other' = diverse); unset = not said yet. */
export type Gender = NonNullable<User["gender"]>;

type MixStay = Pick<Stay, "spotsTotal"> & Partial<Pick<Stay, "genderMix" | "genderMixDiverse" | "who" | "audience">>;

/** A House's crew mix – the older "women only" (who/audience) reads as "women". */
export function crewMixOf(stay: MixStay): CrewMix {
  if (stay.genderMix) return stay.genderMix;
  return stay.who === "women" || stay.audience === "women" ? "women" : "open";
}

/** May a diverse person ask? The host's option; default yes for open/balanced, no for women/men. */
export function diverseAllowed(stay: MixStay): boolean {
  const mix = crewMixOf(stay);
  return stay.genderMixDiverse ?? (mix === "open" || mix === "balanced");
}

/** Each side's ceiling in a balanced crew: even → exactly half, odd → the larger half (±1). */
export const balancedCap = (total: number) => Math.ceil(total / 2);

/**
 * Free spots this person can take, given who's in (`inGenders`: host + confirmed members). Unknown gender (not said yet) is never blocked
 * here – the profile asks for it before a request. Taking a side in an even balanced crew must still leave the other side its half.
 */
export function getOpenSpotsFor(stay: MixStay, gender: Gender | undefined, inGenders: readonly (Gender | undefined)[]): number {
  const free = Math.max(0, stay.spotsTotal - inGenders.length);
  if (free === 0) return 0;
  const mix = crewMixOf(stay);
  if (gender === "other") return mix === "open" || mix === "balanced" || diverseAllowed(stay) ? free : 0;
  if (gender === undefined) return free;
  if (mix === "women") return gender === "woman" ? free : 0;
  if (mix === "men") return gender === "man" ? free : 0;
  if (mix === "balanced") return Math.max(0, Math.min(free, sideLeft(stay.spotsTotal, gender, inGenders)));
  return free;
}

/** Spots left for one side of a balanced crew. */
function sideLeft(total: number, side: "woman" | "man", inGenders: readonly (Gender | undefined)[]): number {
  const mine = inGenders.filter((g) => g === side).length;
  const other = inGenders.filter((g) => g === (side === "woman" ? "man" : "woman")).length;
  const others = inGenders.length - mine - other;
  // Odd: each side at most the larger half; the other side keeps at least the smaller half (minus who's already in or diverse).
  const cap = balancedCap(total);
  const keepForOther = Math.max(0, Math.floor(total / 2) - other - others);
  return Math.min(cap - mine, total - inGenders.length - keepForOther);
}

/** For the House page: spots left for women and for men in a balanced crew. */
export function spotsBySide(stay: MixStay, inGenders: readonly (Gender | undefined)[]): { women: number; men: number } {
  return { women: getOpenSpotsFor(stay, "woman", inGenders), men: getOpenSpotsFor(stay, "man", inGenders) };
}
