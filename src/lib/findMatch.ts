// Find my people's result (CLAUDE.md "Find my people – Ablauf und Ergebnis"): pure – which Houses and which seekers fit a search. A Houses
// fit (open, not started, a free spot, in a place, a month, a theme of the search) · B no House, but people want the same · C nobody.
import { placeById } from "@/lib/data/places";
import type { Seeker } from "@/lib/data/seekers";
import type { FindSearch } from "@/lib/findSearches";
import type { Stay } from "@/lib/mock";
import { stayInPlace } from "@/lib/savedSearches";
import { openSpots } from "@/lib/utils";
import { creatorFit } from "@/lib/creator";
import { taxonomyOf, taxonomyScore } from "@/lib/data/taxonomy";

export type FindResult = "a" | "b" | "c";

type SearchPart = Pick<FindSearch, "location" | "months" | "themes"> & Partial<Pick<FindSearch, "creator" | "filming" | "people" | "activities" | "vibe">>;

/** The search's three layers (older searches: from their themes). */
const taxOfSearch = (s: SearchPart) => taxonomyOf({ people: s.people, activities: s.activities, themes: s.themes, houseVibe: s.vibe ?? null });
/** People weigh most, then the vibe, then activities (CLAUDE.md "Themes in drei Ebenen"); a search that says nothing of who/what fits all. */
function fitOf(s: SearchPart, other: Parameters<typeof taxonomyOf>[0]): number {
  const a = taxOfSearch(s);
  if (a.people.length === 0 && a.activities.length === 0) return 1;
  return taxonomyScore(a, taxonomyOf(other));
}

const overlaps = <T,>(a: readonly T[], b: readonly T[]) => a.length === 0 || b.length === 0 || a.some((x) => b.includes(x));

/** Whether a House fits a search at all – its place, months and who/what (open or not): "found" uses it for the Houses one is in. */
export function fitsSearch(st: Stay, s: SearchPart): boolean {
  const places = s.location.placeIds.flatMap((id) => placeById(id) ?? []);
  if (places.length > 0 && !places.some((p) => stayInPlace(st, p))) return false;
  if (s.months.length > 0 && !s.months.some((m) => st.startDate.slice(0, 7) <= m && st.endDate.slice(0, 7) >= m)) return false;
  return fitOf(s, st) > 0;
}

/** The open Houses that fit, soonest first. */
export function matchingHouses(stays: readonly Stay[], s: SearchPart, today: string): Stay[] {
  const places = s.location.placeIds.flatMap((id) => placeById(id) ?? []);
  return stays
    .filter((st) => !st.isExample && st.status === "published" && st.startDate > today && openSpots(st) > 0)
    .filter((st) => places.length === 0 || places.some((p) => stayInPlace(st, p)))
    .filter((st) => s.months.length === 0 || s.months.some((m) => st.startDate.slice(0, 7) <= m && st.endDate.slice(0, 7) >= m))
    // Who · how · what: something shared (people weigh most); the place only filters when one is given (above).
    .filter((st) => fitOf(s, st) > 0)
    // Creators (CLAUDE.md "Creator-Unterschritte"): "no filming" never meets a Stream House; a closer size and shared formats come first.
    .filter((st) => creatorFit(s, st) > 0)
    .sort((a, b) => fitOf(s, b) - fitOf(s, a) || creatorFit(s, b) - creatorFit(s, a) || a.startDate.localeCompare(b.startDate));
}

/** The seekers who want the same (one each, never oneself): a shared place (or anywhere), month and theme. */
export function matchingSeekers(seekers: readonly Seeker[], s: SearchPart, me: string | null): Seeker[] {
  return seekers
    .filter((k) => k.userId !== me && overlaps(k.placeIds, s.location.placeIds) && overlaps(k.months, s.months) && fitOf(s, { themes: k.themes, houseVibe: k.houseVibe }) > 0 && creatorFit(s, k) > 0)
    .toSorted((a, b) => fitOf(s, { themes: b.themes, houseVibe: b.houseVibe }) - fitOf(s, { themes: a.themes, houseVibe: a.houseVibe }) || creatorFit(s, b) - creatorFit(s, a));
}

/** Which result: A with Houses, else B with seekers, else C. */
export function resultOf(houses: number, seekers: number): FindResult {
  return houses > 0 ? "a" : seekers > 0 ? "b" : "c";
}
