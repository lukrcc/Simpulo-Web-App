// Suggested Houses have no page of their own (CLAUDE.md "Suggested Houses haben keine eigene Seite"): the card leads straight into Start a House
// at its review (/start?template=<id>&step=review – everything from the proposal filled in), "Find people" into Find people (/find?template=).
import { placeByName } from "./data/places";
import type { Stay } from "./types";

const addMonths = (iso: string, n: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 10);
};

/** The proposal's dates – or, if they've begun already, the same length from the next month on that still lies ahead (month by month). */
export function datesFromTemplate(template: Pick<Stay, "startDate" | "endDate">, today: string): { start: string; end: string } {
  let start = template.startDate.slice(0, 10);
  let end = template.endDate.slice(0, 10);
  for (let i = 0; i < 36 && today && start < today; i++) {
    start = addMonths(start, 1);
    end = addMonths(end, 1);
  }
  return { start, end };
}

/** The spots a started House can have. */
export const START_SPOTS = { min: 2, max: 8 } as const;

/** "Start this House": Start a House at its review, everything from the proposal taken over. */
export const startHref = (template: Pick<Stay, "id">) => `/start?template=${encodeURIComponent(template.id)}&step=review`;

/** "Find people": Find people with the proposal's place, month and vibe as answers. */
export function findHref(template: Stay): string {
  const q = new URLSearchParams({ template: template.id });
  const place = placeByName(template.location?.city ?? template.city ?? "");
  if (place) q.set("place", place.id);
  q.set("month", template.startDate.slice(0, 7));
  q.set("vibe", template.vibe);
  return `/find?${q}`;
}
