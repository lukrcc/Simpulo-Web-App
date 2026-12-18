// Find my people's result (CLAUDE.md "Find my people – Ablauf und Ergebnis"): which Houses and which seekers fit a search. Every comparison
// goes through the ONE matching function (lib/matching/score.ts, CLAUDE.md "Matching-Logik zentral"): hard filters, points, reasons.
// A Houses fit · B no House, but people want the same · C nobody.
import { placeById } from "@/lib/data/places";
import type { Seeker } from "@/lib/data/seekers";
import type { Stay } from "@/lib/mock";
import { openSpots } from "@/lib/utils";
import { creatorFit } from "@/lib/creator";
import { matchScore, type MatchResult, type MatchSide } from "@/lib/matching/score";
import { houseSide, searchSide, seekerSide, type SearchPart } from "@/lib/matching/sides";

export type { SearchPart } from "@/lib/matching/sides";
export type FindResult = "a" | "b" | "c";
export interface Matched<T> {
  item: T;
  match: MatchResult;
}

/** A search that names who or what needs something in common (score > 0); one that says nothing fits all. */
function passes(s: MatchSide, m: MatchResult): boolean {
  return m.ok && (s.people.length + s.activities.length === 0 || m.score > 0);
}

/** A House against a search – null if it doesn't fit (the filming rule of creators stays: "no filming" never meets a Stream House). */
export function matchHouse(st: Stay, s: SearchPart, gender: MatchSide["gender"] = null): MatchResult | null {
  const side = searchSide(s, gender);
  const m = matchScore(side, houseSide(st, s));
  return passes(side, m) && creatorFit(s, st) > 0 ? m : null;
}

/** Whether a House fits a search at all – "found" uses it for the Houses one is in. */
export function fitsSearch(st: Stay, s: SearchPart): boolean {
  return matchHouse(st, s) !== null;
}

/** The open Houses that fit with their match, best first (then soonest). */
export function matchedHouses(stays: readonly Stay[], s: SearchPart, today: string, gender: MatchSide["gender"] = null): Matched<Stay>[] {
  return stays
    .filter((st) => !st.isExample && st.status === "published" && st.startDate > today && openSpots(st) > 0)
    .flatMap((st) => {
      const match = matchHouse(st, s, gender);
      return match ? [{ item: st, match }] : [];
    })
    .sort((a, b) => b.match.score - a.match.score || a.item.startDate.localeCompare(b.item.startDate));
}

export function matchingHouses(stays: readonly Stay[], s: SearchPart, today: string): Stay[] {
  return matchedHouses(stays, s, today).map((m) => m.item);
}

const labelsOf = (ids: readonly string[]) => ids.map((id) => placeById(id)?.name ?? id);

/** The seekers who want the same (one each, never oneself), with their match, best first. */
export function matchedSeekers(seekers: readonly Seeker[], s: SearchPart, me: string | null, genderOf: (userId: string) => MatchSide["gender"] = () => null, myGender: MatchSide["gender"] = null): Matched<Seeker>[] {
  const side = searchSide(s, myGender);
  return seekers
    .filter((k) => k.userId !== me && creatorFit(s, k) > 0)
    .flatMap((k) => {
      const match = matchScore(side, seekerSide(k, labelsOf(k.placeIds), genderOf(k.userId)));
      return passes(side, match) ? [{ item: k, match }] : [];
    })
    .sort((a, b) => b.match.score - a.match.score);
}

export function matchingSeekers(seekers: readonly Seeker[], s: SearchPart, me: string | null): Seeker[] {
  return matchedSeekers(seekers, s, me).map((m) => m.item);
}

/** Which result: A with Houses, else B with seekers, else C. */
export function resultOf(houses: number, seekers: number): FindResult {
  return houses > 0 ? "a" : seekers > 0 ? "b" : "c";
}
