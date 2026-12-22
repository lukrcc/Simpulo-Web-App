// A House's life on Explore and in "Saved" (CLAUDE.md "Merken als Beobachten") – pure, no clock (the caller passes today).
// Active until it's full, its start date arrives, or the host closes it. Then it leaves Explore and "Saved"; a FULL House stays in "Saved"
// greyed out until its start date, with "See similar". Ideas without a date (Suggested Houses, "Any month") stay active.
import type { Stay } from "@/lib/types";

export type HouseLife = "active" | "full" | "ended";

type LifeStay = Pick<Stay, "status" | "startDate" | "isExample" | "spotsTotal" | "spotsFilled"> & Partial<Pick<Stay, "cancelledAt" | "takenDownAt" | "datesOpen">>;

/** Where a House stands on `today` (YYYY-MM-DD). */
export function houseLife(stay: LifeStay, today: string): HouseLife {
  // An idea: no host, no crew – it only ends when its date has passed (an idea without a date never does).
  if (stay.isExample) return stay.datesOpen || stay.startDate > today ? "active" : "ended";
  if (stay.status === "closed" || stay.status === "completed" || stay.status === "draft" || stay.status === "draft_unclaimed" || stay.cancelledAt || stay.takenDownAt) return "ended";
  if (stay.startDate <= today) return "ended";
  // Full = every spot taken by people who are in (held invites and offers can still fall free).
  if (stay.spotsFilled >= stay.spotsTotal) return "full";
  return "active";
}

/** Shown on Explore: only active Houses. */
export const onExplore = (stay: LifeStay, today: string): boolean => houseLife(stay, today) === "active";

/** Shown in "Saved": active ones, and full ones (greyed) until their start. */
export const inSaved = (stay: LifeStay, today: string): boolean => houseLife(stay, today) !== "ended";
