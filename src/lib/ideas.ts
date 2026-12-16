// Ideas ("Ideas for you" on Explore, CLAUDE.md "Explore – Ideas for you"): a Suggested House is an idea nobody hosts yet. "I'm in" saves a
// Find-my-people search filled from it and counts as one interested; from IDEA_HOST_THRESHOLD people on everyone in it sees "who hosts?"
// under Needs you (mock). Pure: no clock (the caller passes now).
import { DURATION_STEPS, nearestDurationStep } from "@/config/durations";
import { placeByName } from "@/lib/data/places";
import { taxonomyOf } from "@/lib/data/taxonomy";
import type { FindSearch } from "@/lib/findSearches";
import { placeShortOf } from "@/lib/shortName";
import type { Stay } from "@/lib/types";

/** From this many people in an idea it asks who hosts (Needs you). */
export const IDEA_HOST_THRESHOLD = 4;

/** Who said "I'm in". */
export const interestedOf = (idea: Pick<Stay, "interestedIds">) => idea.interestedIds ?? [];

/** The saved search an "I'm in" makes: the idea's place, month, length, people, activities and vibe – one per person and idea. */
export function ideaSearchOf(idea: Stay, ownerId: string | null, now: string): FindSearch {
  const name = placeShortOf(idea) || idea.city;
  const place = placeByName(name);
  const nights = Math.round((Date.parse(idea.endDate) - Date.parse(idea.startDate)) / 86_400_000);
  const t = taxonomyOf(idea);
  return {
    id: `fs-idea-${idea.id}-${ownerId ?? "anon"}`,
    ownerId,
    createdAt: now,
    updatedAt: now,
    location: place ? { placeIds: [place.id], labels: [place.name.split(",")[0]] } : { placeIds: [], labels: [] },
    datesMode: "flexible",
    months: /^\d{4}-\d{2}/.test(idea.startDate) ? [idea.startDate.slice(0, 7)] : [],
    durationStep: nights > 0 ? DURATION_STEPS[nearestDurationStep(nights)].key : null,
    themes: [idea.vibe, ...(idea.moreVibes ?? [])],
    vibe: idea.houseVibe ?? t.vibe ?? "balanced",
    people: t.people,
    activities: t.activities,
    seenCount: 0,
    notify: { email: true, push: false },
  };
}
