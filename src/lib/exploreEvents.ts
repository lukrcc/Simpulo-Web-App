// Measuring Explore's cards (CLAUDE.md "Explore-Kuration"): seen (once per card and page load), clicked, and a plan saved from a card – each
// with the House's id, the row ("spotlight" or a curated row's id) and the position (1-based). Signals only (lib/analytics.ts: the console,
// and PostHog EU when switched on). The click is remembered for this page load, so a plan saved later is tied to the card it came from.
import { track } from "./analytics";

export interface CardPlace {
  houseId: string;
  row: string;
  position: number;
}

const seen = new Set<string>();
let lastClick: CardPlace | null = null;

export function cardSeen(place: CardPlace) {
  const key = `${place.row}:${place.houseId}`;
  if (seen.has(key)) return;
  seen.add(key);
  track("explore_card_seen", { ...place });
}

export function cardClicked(place: CardPlace) {
  lastClick = place;
  track("explore_card_click", { ...place });
}

/** A plan saved for this House (e.g. "Find my people for this" on a Suggested House) – with the card it came from, if any. */
export function planSaved(houseId: string) {
  const from = lastClick?.houseId === houseId ? lastClick : null;
  track("explore_plan_saved", { houseId, row: from?.row ?? null, position: from?.position ?? null });
}
