// Auto-start (CLAUDE.md "Find people – Auto-Start"): when a saved search with "Auto-start a House when someone matches" on meets at least
// GROUP_PROPOSAL_MIN_OTHERS compatible searches that have it on too, a House is made by itself – "Forming", private (only its members see it),
// the host the earliest search, everyone a member. A member's "Open it" makes it request-to-join and puts it on Explore. Without the switch:
// only the "Start together" suggestion. Pure – checked on the event (a search saved), never by polling; later a Cloud Function on a new
// search document does the same.
import { GROUP_PROPOSAL_MIN_OTHERS } from "@/config/go";
import { placeById } from "@/lib/data/places";
import { autoStartOf, seekerSince, type Seeker } from "@/lib/data/seekers";
import { matchedSeekers, type SearchPart } from "@/lib/findMatch";
import type { FindSearch } from "@/lib/findSearches";
import type { Stay } from "@/lib/mock";
import { tEn } from "@/lib/i18n/translate";

const DAY = 86_400_000;
const NIGHTS: Record<string, number> = { weekend: 3, w1: 7, w2: 14, w3: 21, m1: 30, w6: 42, m2: 60, m3: 90, m4: 120, m6: 180 };

/** The compatible seekers who also auto-start – enough of them (≥ GROUP_PROPOSAL_MIN_OTHERS) start a House. */
export function autoStartMatches(search: SearchPart & { autoStart?: boolean }, seekers: readonly Seeker[], me: string | null): Seeker[] {
  if (search.autoStart === false) return [];
  const hits = matchedSeekers(seekers, search, me).map((m) => m.item).filter(autoStartOf);
  return hits.length >= GROUP_PROPOSAL_MIN_OTHERS ? hits : [];
}

/** The "Forming" House from a search and its matches: the host is whoever saved first; a spot for each member and two more. */
export function formingHouseOf(search: FindSearch, others: readonly Seeker[], me: string, today: string): { stay: Stay; memberIds: string[] } {
  const people = [{ userId: me, since: search.createdAt }, ...others.map((k) => ({ userId: k.userId, since: seekerSince(k) }))].sort((a, b) => a.since.localeCompare(b.since));
  const hostId = people[0].userId;
  const place = placeById(search.location.placeIds[0] ?? others.flatMap((k) => k.placeIds)[0] ?? "");
  const label = search.location.labels[0] ?? place?.name.split(",")[0] ?? tEn("explore.go.find.anywhereTitle");
  const month = [...search.months].sort()[0] ?? [...new Set(others.flatMap((k) => k.months))].sort()[0] ?? today.slice(0, 7);
  const start = `${month}-01` > today ? `${month}-01` : new Date(Date.parse(`${today}T00:00:00Z`) + 14 * DAY).toISOString().slice(0, 10);
  const end = new Date(Date.parse(`${start}T00:00:00Z`) + (NIGHTS[search.durationStep ?? "m1"] ?? 30) * DAY).toISOString().slice(0, 10);
  const id = `sf-${search.id.slice(-8)}`;
  const monthWord = new Intl.DateTimeFormat("en", { month: "short", timeZone: "UTC" }).format(new Date(`${month}-01T00:00:00Z`));
  const stay = {
    id,
    kind: "real",
    slug: `forming-${id}`,
    title: tEn("explore.go.find.formingTitle", { place: label, month: monthWord }),
    hostId,
    vibe: search.themes[0] ?? "social",
    people: search.people ?? [],
    activities: search.activities ?? [],
    houseVibe: search.vibe ?? "balanced",
    tags: [],
    language: "en",
    languages: search.languages ?? [],
    city: label,
    region: label,
    location: { city: label, country: place?.country ?? "" },
    lat: place?.lat ?? 0,
    lng: place?.lng ?? 0,
    mapPreviewUrl: "",
    startDate: start,
    endDate: end,
    spotsTotal: Math.min(8, people.length + 2),
    spotsFilled: people.length,
    budgetPerPerson: search.budget ? { min: search.budget.min, max: search.budget.max ?? search.budget.min * 2 } : { min: 500, max: 900 },
    currency: "EUR",
    accommodationStatus: "open",
    placeMode: "together",
    description: "",
    whyText: "",
    dayText: "",
    lookingForText: "",
    houseRules: [],
    interests: search.interests ?? [],
    status: "published",
    acceptingRequests: false,
    featured: false,
    photos: [],
    joinMode: "private",
    forming: true,
    formingFrom: [search.id],
    createdAt: new Date().toISOString(),
  } as unknown as Stay;
  return { stay, memberIds: people.map((p) => p.userId) };
}
