// Creator Houses (CLAUDE.md "Creator-Unterschritte"): what a creator makes, how big their audience is (self-reported) and whether the House
// films – the same shape on a House and on a search (Find my people). Pure: no clock, no store.
import type { Vibe } from "@/lib/types";

export const CREATOR_FORMATS = ["irl", "video", "short", "photo", "podcast"] as const;
export type CreatorFormat = (typeof CREATOR_FORMATS)[number];

export const CREATOR_SIZES = ["<1k", "1-10k", "10-100k", "100k+"] as const;
export type CreatorSize = (typeof CREATOR_SIZES)[number];

export const FILMING = ["none", "some", "stream"] as const;
export type Filming = (typeof FILMING)[number];

export interface CreatorInfo {
  formats: CreatorFormat[];
  /** Self-reported; null until picked */
  size: CreatorSize | null;
}

/** The theme that turns the creator steps on. */
export const CREATOR_THEME: Vibe = "creator";

/** A size's key for words (en.ts creator.sizes.*): "<1k" → "lt1k". */
const SIZE_KEY = { "<1k": "lt1k", "1-10k": "k1to10", "10-100k": "k10to100", "100k+": "k100plus" } as const;
export const sizeKey = (s: CreatorSize) => SIZE_KEY[s];

/** Whether a set of themes includes Creator. */
export const hasCreatorTheme = (themes: readonly (string | null | undefined)[]) => themes.includes(CREATOR_THEME);

/**
 * How well two creators fit (Find my people, CLAUDE.md "Creator-Unterschritte" › Matching): 0 = never (no filming with a Stream House),
 * else 1 + a bonus for the same or the next size step and for shared formats. Without creator info on one side: 1 (no preference).
 */
export function creatorFit(a: { creator?: CreatorInfo | null; filming?: Filming | null }, b: { creator?: CreatorInfo | null; filming?: Filming | null }): number {
  const fa = a.filming ?? null;
  const fb = b.filming ?? null;
  if ((fa === "none" && fb === "stream") || (fa === "stream" && fb === "none")) return 0;
  if (!a.creator || !b.creator) return 1;
  let score = 1;
  if (a.creator.size && b.creator.size) {
    const gap = Math.abs(CREATOR_SIZES.indexOf(a.creator.size) - CREATOR_SIZES.indexOf(b.creator.size));
    score += gap === 0 ? 2 : gap === 1 ? 1 : 0;
  }
  if (a.creator.formats.some((f) => b.creator!.formats.includes(f))) score += 1;
  return score;
}
