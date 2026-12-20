import { isHubPlace } from "@/config/hubs";
// Real Houses and ideas (Suggested Houses) in one list (CLAUDE.md "Ideen: Reihenfolge, active, pinned"): no mixing by share – every section
// (the carousel, "All Houses", each insert, the search's results) shows all its fitting real Houses first, then all its fitting ideas. Among the
// ideas the pinned ones come first; hidden ones (active: false) never show (getVisibleHouses already drops them – ideaVisible says so here too).
import type { Stay } from "@/lib/types";

/** An idea shows anywhere at all (`active` unset = true). */
export const ideaVisible = (s: Pick<Stay, "active">) => s.active !== false;

/** The ideas in their order: pinned first, then the rest – each group keeps its order; hidden ones left out. */
export function orderIdeas<T extends Pick<Stay, "active" | "pinned"> & Partial<Pick<Stay, "city" | "region" | "location">>>(ideas: readonly T[]): T[] {
  const shown = ideas.filter(ideaVisible);
  // Pinned first; then ideas in the hub places (config/hubs.ts HUB_LOCATIONS), so early searches overlap; then the rest – each in its order.
  const rest = shown.filter((s) => !s.pinned);
  return [...shown.filter((s) => s.pinned), ...rest.filter((s) => isHubPlace(s)), ...rest.filter((s) => !isHubPlace(s))];
}

/** A section's cards: all real Houses (in the order given), then all ideas (pinned first). No limit on the ideas. */
export function realThenIdeas<T extends Pick<Stay, "id" | "active" | "pinned">>(real: readonly T[], ideas: readonly T[]): T[] {
  const seen = new Set(real.map((s) => s.id));
  return [...real, ...orderIdeas(ideas).filter((s) => !seen.has(s.id))];
}
