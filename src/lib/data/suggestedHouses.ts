// Suggested Houses (CLAUDE.md "Suggested Houses", "Kuratierte Ideas mit festem Bild + adaptives Explore"): the 100 curated ideas of
// lib/data/ideas.ts – proposals without people, a starting point for real Houses, visible in Test and in Launch (Dev menu "Daten"). Never a
// real, bookable House: no host, no crew, no join. The generator (lib/data/generate.ts) stays but no longer fills this list.
import type { Stay } from "@/lib/mock";
import { IDEA_KEYS, IDEAS } from "@/lib/data/ideas";
import { stays } from "@/lib/mock";

/** The curated ideas; no title twice against the real Houses: a repeat names its month ("Surf month in Canggu" → "Surf May in Canggu"). */
export const SUGGESTED_HOUSES: readonly Stay[] = (() => {
  const taken = new Set(stays.filter((s) => !s.isExample).map((s) => s.title.toLowerCase()));
  return IDEAS.map((h) => {
    let title = h.title;
    if (taken.has(title.toLowerCase())) {
      const month = new Date(`${h.startDate}T00:00:00Z`).toLocaleString("en", { month: "long", timeZone: "UTC" });
      title = / month /i.test(title) ? title.replace(/ month /i, ` ${month} `) : `${title} · ${month}`;
      for (let n = 2; taken.has(title.toLowerCase()); n++) title = `${title.replace(/ [IVX]+$/, "")} ${["II", "III", "IV", "V", "VI", "VII", "VIII"][n - 2] ?? n}`;
    }
    taken.add(title.toLowerCase());
    return title === h.title ? h : { ...h, title };
  });
})();

/** Is this a Suggested House (CLAUDE.md "Suggested Houses")? The old example Houses count as suggested too. */
export const isSuggested = (stay: Pick<Stay, "kind" | "isExample">) => stay.kind === "suggested" || Boolean(stay.isExample);

/** The id of the nth idea in a city ("bangkok-5" → "sg-…") – Explore's shelves pin ideas by it (lib/data/exploreShelves.ts). */
export const suggestedIdOf = (key: string): string | undefined => IDEA_KEYS[key];

/**
 * Switching an idea (prepared for Admin › Explore, CLAUDE.md "Ideen: Reihenfolge, active, pinned"): pure – a new list, the one idea changed.
 * TODO(backend): the switch is saved (Firestore `suggestions/{id}`: active, pinned), the store reads it over the dataset.
 */
export function setIdeaActive<T extends Pick<Stay, "id" | "active">>(ideas: readonly T[], id: string, active: boolean): T[] {
  return ideas.map((s) => (s.id === id ? { ...s, active } : s));
}
export function setIdeaPinned<T extends Pick<Stay, "id" | "pinned">>(ideas: readonly T[], id: string, pinned: boolean): T[] {
  return ideas.map((s) => (s.id === id ? { ...s, pinned } : s));
}
