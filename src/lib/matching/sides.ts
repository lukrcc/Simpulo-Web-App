// Adapters onto the one matching shape (CLAUDE.md "Matching-Logik zentral"): a Find people search, a House and a seeker become a MatchSide,
// which matchScore compares. Pure – only data in, data out.
import { placeById } from "@/lib/data/places";
import type { Seeker } from "@/lib/data/seekers";
import { interestsOf, taxonomyOf } from "@/lib/data/taxonomy";
import type { FindSearch } from "@/lib/findSearches";
import type { Stay } from "@/lib/mock";
import { stayInPlace } from "@/lib/savedSearches";
import { lengthLevelOfNights, lengthLevelOfStep, type MatchSide } from "./score";

/** What a search brings (older searches: only place, months, themes). */
export type SearchPart = Pick<FindSearch, "location" | "months" | "themes"> &
  Partial<Pick<FindSearch, "creator" | "filming" | "people" | "activities" | "vibe" | "crewMix" | "durationStep" | "budget" | "languages" | "womenOnly" | "workHours" | "sports" | "interests">>;

const DAY = 86_400_000;
const nightsOf = (from: string, to: string) => Math.max(0, Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY));

/** Every "YYYY-MM" a stay touches. */
function monthsOf(from: string, to: string): string[] {
  const out: string[] = [];
  let [y, m] = from.slice(0, 7).split("-").map(Number);
  const end = to.slice(0, 7);
  for (let i = 0; i < 36; i++) {
    const key = `${y}-${String(m).padStart(2, "0")}`;
    out.push(key);
    if (key >= end) break;
    m += 1;
    if (m > 12) { m = 1; y += 1; }
  }
  return out;
}

/** A Find people search; `gender` is the searcher's (for Women only). */
export function searchSide(s: SearchPart, gender: MatchSide["gender"] = null): MatchSide {
  const t = taxonomyOf({ people: s.people, activities: s.activities, themes: s.themes, houseVibe: s.vibe ?? null });
  return {
    kind: "search",
    placeIds: s.location.placeIds,
    placeLabels: s.location.labels,
    months: s.months,
    lengthLevel: lengthLevelOfStep(s.durationStep ?? null),
    budget: s.budget ?? null,
    languages: s.languages ?? [],
    womenOnly: s.womenOnly ?? false,
    gender,
    people: t.people,
    activities: t.activities,
    sports: s.sports ?? [],
    // The tags – older searches' sports count as tags too.
    interests: interestsOf([...(s.interests ?? []), ...(s.sports ?? [])]),
    vibe: t.vibe ?? s.vibe ?? null,
    creator: s.creator ? { formats: s.creator.formats, size: s.creator.size } : null,
    workHours: s.workHours ?? [],
  };
}

/** A House, seen from a search: its place ids are the search's places it lies in (so "Both in Canggu" names the search's word). */
export function houseSide(st: Stay, against?: Pick<SearchPart, "location">): MatchSide {
  const t = taxonomyOf(st);
  const ids = against?.location.placeIds ?? [];
  const inside = ids.filter((id) => {
    const p = placeById(id);
    return p ? stayInPlace(st, p) : false;
  });
  // A search with places: the House is in one of them, or (to fail the filter) it stands for its own city.
  const placeIds = ids.length === 0 ? [] : inside.length > 0 ? inside : [`city:${st.location.city}`];
  const labels = placeIds.map((id) => against?.location.labels[ids.indexOf(id)] ?? st.location.city);
  return {
    kind: "house",
    placeIds,
    placeLabels: labels,
    months: monthsOf(st.startDate, st.endDate),
    lengthLevel: lengthLevelOfNights(nightsOf(st.startDate, st.endDate)),
    budget: st.crewBudget ?? null,
    languages: [st.language, ...(st.languages ?? [])].filter(Boolean),
    womenOnly: st.who === "women" || st.audience === "women",
    people: t.people,
    activities: t.activities,
    // The House's tags ("What's the House into?") and its older free interest words, mapped onto the same tags.
    interests: interestsOf([...(st.into ?? []), ...(st.interests ?? [])]),
    vibe: t.vibe ?? null,
    creator: st.creator ? { formats: st.creator.formats, size: st.creator.size } : null,
  };
}

/** A seeker (mock people who want the same); `labels` names their places, `gender` comes from their profile. */
export function seekerSide(k: Seeker, labels: string[] = [], gender: MatchSide["gender"] = null): MatchSide {
  const t = taxonomyOf({ themes: k.themes, houseVibe: k.houseVibe });
  return {
    kind: "search",
    placeIds: k.placeIds,
    placeLabels: labels,
    months: k.months,
    lengthLevel: lengthLevelOfStep(k.durationStep),
    gender,
    people: t.people,
    activities: t.activities,
    vibe: t.vibe ?? k.houseVibe,
    creator: k.creator ? { formats: k.creator.formats, size: k.creator.size } : null,
  };
}
