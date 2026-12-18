// Your people's four circles and the suggestions beyond Circle 1 (CLAUDE.md "Your people: vier Kreise, Vorschläge"). No friend requests:
// every action points at a House (invite, "I'm going too"), a message to someone new is a message request. Mock – the backend computes the
// same list server-side, with the same opt-ins.
//
// Circles: your_people (lived_together | met_in_person) · crossed_paths (the same House chat or a request, but under LIVED_WITH_MIN_DAYS
// together) · through_your_people (lived with one of yours) · same_plans (the same Next place, the months overlap). Sources of a suggestion
// and their points: through 5 · same place now 4 · same plans 3 · crossed paths 2 · each shared interest 1 – summed over all reasons.
import { activeInForOf, inForPlaceName } from "./inFor";
import { currentHouseOf } from "./metrics/profile";
import { placeShortOf, shortNameOf } from "./shortName";
import { LIVED_WITH_MIN_DAYS } from "@/config/policies";
import { daysTogether, getCrew, isCrewMember, settingsOf } from "./store";
import type { InFor } from "./inFor";
import type { Thread, User } from "./types";
import { isVerified } from "./verification";
import { blockedEitherWay, friendsOf, livedWithPeople } from "./yourPeople";

export type SuggestionKind = "through" | "placeNow" | "plans" | "crossed" | "interest";
export type SuggestionReason =
  | { kind: "through"; via: User }
  | { kind: "placeNow"; hub: string }
  | { kind: "plans"; placeId: string; place: string; month: string }
  | { kind: "crossed"; house: string; place: string; year: string }
  | { kind: "interest"; what: string };

export interface Suggestion {
  user: User;
  score: number;
  /** Strongest first */
  reasons: SuggestionReason[];
}

/** Points per reason (CLAUDE.md "Vorschlags-Quellen"). */
export const SUGGESTION_POINTS: Record<SuggestionKind, number> = { through: 5, placeNow: 4, plans: 3, crossed: 2, interest: 1 };
/** An interest alone suggests someone only from this many shared ones (else every stranger with "surfing" would show up). */
const INTEREST_ALONE_MIN = 2;
/** At most this many invites and message requests to Circles 2–4 a day (CLAUDE.md "Your people: vier Kreise", 7). */
export const NEW_PEOPLE_PER_DAY = 5;

/** "Open to new crews" (Settings › Privacy): through your people – default on; same plans – default off. */
export function openToNewCrews(user: Pick<User, "privacy">): { through: boolean; plans: boolean } {
  // Unset follows "People with the same plans can find me" (Settings › Privacy & safety, default on – lib/privacySettings.ts).
  const found = user.privacy?.showPlans !== false;
  return { through: user.privacy?.openToNewCrews?.through ?? found, plans: user.privacy?.openToNewCrews?.plans ?? found };
}

type Data = Parameters<typeof livedWithPeople>[0] & { inFor: readonly InFor[]; threads: readonly Thread[] };

const overlaps = (a: InFor, b: InFor) => a.monthFrom <= b.monthTo && b.monthFrom <= a.monthTo;

/** Circle 1 – Your people (lived together ∪ met in person), each once. */
export function yourPeopleIds(data: Data, me: string): Set<string> {
  return new Set([...livedWithPeople(data, me), ...friendsOf(data, me)].map((u) => u.id));
}

/** Everyone suggested to `me` beyond Circle 1, by points (highest first). Opt-ins per source; Circles 3/4 only verified people. */
export function suggestionsFor(data: Data, me: string, today: string): Suggestion[] {
  const meUser = data.users.find((u) => u.id === me);
  if (!meUser) return [];
  const mine = yourPeopleIds(data, me);
  const removed = new Set([...(settingsOf(meUser).removedPeopleIds ?? []), ...(settingsOf(meUser).noInvitesFrom ?? [])]);
  const byId = new Map<string, Suggestion>();
  const eligible = (u: User | undefined): u is User => Boolean(u) && u!.id !== me && !mine.has(u!.id) && !removed.has(u!.id) && !u!.deletedAt && !u!.privacy?.paused && !blockedEitherWay(data, me, u!.id);
  const add = (u: User, reason: SuggestionReason) => {
    const s = byId.get(u.id) ?? { user: u, score: 0, reasons: [] };
    // One reason of a kind per person (the strongest stays): "through" and "plans" once each.
    if (reason.kind !== "interest" && s.reasons.some((r) => r.kind === reason.kind)) return;
    s.reasons.push(reason);
    s.score += SUGGESTION_POINTS[reason.kind];
    byId.set(u.id, s);
  };
  const userOf = (id: string) => data.users.find((u) => u.id === id);

  // Crossed paths: the same House chat, or a request to a House the other hosts – but not (yet) Your people (under 7 days together).
  for (const thread of data.threads) {
    if (thread.type !== "house" || !thread.participantIds.includes(me)) continue;
    const house = data.stays.find((s) => s.id === thread.houseId);
    for (const id of thread.participantIds) {
      const u = userOf(id);
      if (eligible(u) && house) add(u, { kind: "crossed", house: shortNameOf(house), place: placeShortOf(house), year: house.startDate.slice(2, 4) });
    }
  }
  for (const r of data.joinRequests) {
    const stay = data.stays.find((s) => s.id === r.stayId);
    if (!stay || stay.isExample) continue;
    const other = stay.hostId === me ? r.userId : r.userId === me ? stay.hostId : null;
    const u = other ? userOf(other) : undefined;
    if (eligible(u)) add(u, { kind: "crossed", house: shortNameOf(stay), place: placeShortOf(stay), year: stay.startDate.slice(2, 4) });
  }

  // Through your people: lived with one of yours (a past House, at least LIVED_WITH_MIN_DAYS together) – only verified people open to it.
  // From the Houses, not from the Lived-with entries: those exist only for the signed-in person (each keeps their own list).
  const past = data.stays.filter((s) => !s.isExample && s.endDate !== "" && s.endDate < today);
  for (const id of mine) {
    const via = userOf(id);
    if (!via) continue;
    for (const stay of past) {
      if (!isCrewMember(data, stay, id) || isCrewMember(data, stay, me)) continue;
      for (const u of getCrew(data, stay)) if (u.id !== id && eligible(u) && isVerified(u) && openToNewCrews(u).through && daysTogether(stay, id, u.id) >= LIVED_WITH_MIN_DAYS) add(u, { kind: "through", via });
    }
  }

  // The same place now: both in a running House in the same hub – only people who show their city.
  const myNow = currentHouseOf(data, me, today);
  if (myNow) {
    const hub = placeShortOf(myNow);
    for (const u of data.users) {
      if (!eligible(u) || !isVerified(u) || u.privacy?.showWhere !== "city" || !openToNewCrews(u).through) continue;
      const theirs = currentHouseOf(data, u.id, today);
      if (theirs && placeShortOf(theirs) === hub && !isCrewMember(data, theirs, me)) add(u, { kind: "placeNow", hub });
    }
  }

  // The same plans: the same Next place, overlapping months – only verified people who opened it (default off).
  const myPlans = activeInForOf(data.inFor, me, today);
  for (const plan of myPlans) {
    for (const theirs of data.inFor) {
      if (theirs.placeId !== plan.placeId || !overlaps(plan, theirs) || theirs.monthTo < today.slice(0, 7)) continue;
      const u = userOf(theirs.userId);
      if (eligible(u) && isVerified(u) && openToNewCrews(u).plans) add(u, { kind: "plans", placeId: plan.placeId, place: inForPlaceName(plan), month: theirs.monthFrom > plan.monthFrom ? theirs.monthFrom : plan.monthFrom });
    }
  }

  // Shared interests (interests, Looking for): 1 point each; alone only from INTEREST_ALONE_MIN – verified and open to new crews.
  const myInterests = new Set([...(meUser.interests ?? []), ...(meUser.lookingFor ?? [])].map((x) => x.toLowerCase()));
  for (const u of data.users) {
    if (!eligible(u) || !isVerified(u) || !openToNewCrews(u).through) continue;
    const shared = [...(u.interests ?? []), ...(u.lookingFor ?? [])].filter((x) => myInterests.has(x.toLowerCase()));
    if (shared.length === 0 || (!byId.has(u.id) && shared.length < INTEREST_ALONE_MIN)) continue;
    for (const what of [...new Set(shared)]) add(u, { kind: "interest", what });
  }

  return [...byId.values()]
    .map((s) => ({ ...s, reasons: s.reasons.toSorted((a, b) => SUGGESTION_POINTS[b.kind] - SUGGESTION_POINTS[a.kind]) }))
    .toSorted((a, b) => b.score - a.score || a.user.name.localeCompare(b.user.name));
}

/** The section a suggestion stands in: its strongest reason (each person once on the page). */
export const sectionOf = (s: Suggestion): SuggestionReason => s.reasons[0];
