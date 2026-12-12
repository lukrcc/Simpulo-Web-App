// The Theme section's options (CLAUDE.md "Such- und Filter-Panel"): ONE de-duplicated list – the lifestyles first, then the Houses' themes
// by count; an id that is both (social) is one option that stands for both (it picks the lifestyle and the theme together). Desktop panel,
// phones' full screen and later the cards read it.
import { LIFESTYLES, type Lifestyle } from "@/config/house-model";
import type { Stay, Vibe } from "./types";

export interface ThemeOption {
  /** The colour's id (--theme-<id>) and the key */
  id: string;
  lifestyle: Lifestyle | null;
  vibe: Vibe | null;
}

export function themeOptionsOf(houses: readonly Pick<Stay, "vibe">[]): ThemeOption[] {
  const counts = new Map<Vibe, number>();
  for (const h of houses) counts.set(h.vibe, (counts.get(h.vibe) ?? 0) + 1);
  const vibes = [...counts].toSorted((a, b) => b[1] - a[1]).map(([v]) => v);
  const out: ThemeOption[] = LIFESTYLES.map((l) => ({ id: l, lifestyle: l, vibe: (vibes as string[]).includes(l) ? (l as Vibe) : null }));
  for (const v of vibes) if (!out.some((o) => o.id === v)) out.push({ id: v, lifestyle: null, vibe: v });
  return out;
}
