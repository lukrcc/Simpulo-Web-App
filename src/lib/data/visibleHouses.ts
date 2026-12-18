import { examples, showsExamples, type PlatformPhase } from "@/config/platform";
import { isPrivateHouse } from "@/lib/houseModel";
import type { Stay } from "../types";

/** The dataset's Suggested Houses (lib/data/suggestedHouses.ts) – their ids. The old example Houses (pre-launch, beta) are `kind: "suggested"`
 *  too, but keep their phase rules below. */
const isDatasetSuggestion = (s: Pick<Stay, "id">) => s.id.startsWith("sg-");

/**
 * The one source of the Houses anyone can see (Explore, its filters, counts, the Spotlight and the shelves): the store's Houses for the
 * platform phase. Live: every real House, no examples. Pre-launch and beta: the real Houses (beta: the founding Houses) and the example
 * Houses – an example gives way once its category has `examples.hideCategoryAtRealCount` real Houses, and all examples go at
 * `examples.removeAllAtRealCount` real Houses in all (config/platform.ts). The Suggested Houses (CLAUDE.md "Suggested Houses") always
 * show, after all the others, in every phase. The callers apply listing, head start and blocking on top.
 */
export function getVisibleHouses<T extends Pick<Stay, "id" | "isExample" | "vibe" | "status" | "startDate" | "endDate" | "templateId">>(stays: readonly T[], phase: PlatformPhase): T[] {
  // A proposal someone started for an overlapping time (CLAUDE.md "Suggested → Start this House"): the real House shows instead.
  // A hidden idea (active: false, CLAUDE.md "Ideen: Reihenfolge, active, pinned") shows nowhere.
  const suggested = stays.filter((s) => isDatasetSuggestion(s) && (s as { active?: boolean }).active !== false && !startedFor(stays, s));
  // A private House (invite link only, CLAUDE.md "Beitritts-Modus pro House") is never in a public list.
  const rest = stays.filter((s) => !isDatasetSuggestion(s) && !isPrivateHouse(s as Pick<Stay, "joinMode">));
  const real = rest.filter((s) => !s.isExample);
  if (!showsExamples(phase)) return [...real, ...suggested];
  const live = real.filter((s) => s.status === "published" || s.status === "booked");
  if (live.length >= examples.removeAllAtRealCount) return [...real, ...suggested];
  const perVibe = new Map<string, number>();
  for (const s of live) perVibe.set(s.vibe, (perVibe.get(s.vibe) ?? 0) + 1);
  return [...rest.filter((s) => !s.isExample || (perVibe.get(s.vibe) ?? 0) < examples.hideCategoryAtRealCount), ...suggested];
}

/** The real Houses started from this proposal (`templateId`) whose time overlaps the proposal's – open or booked, never cancelled. */
export function startedFor<T extends Pick<Stay, "id" | "isExample" | "status" | "startDate" | "endDate" | "templateId">>(stays: readonly T[], template: Pick<Stay, "id" | "startDate" | "endDate">): T | undefined {
  return stays.find(
    (s) => s.templateId === template.id && !s.isExample && (s.status === "published" || s.status === "booked") && s.startDate <= template.endDate && s.endDate >= template.startDate,
  );
}
