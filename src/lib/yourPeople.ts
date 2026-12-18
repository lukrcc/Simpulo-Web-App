// "Your people": everyone you lived with in a House that ended, once both of you confirmed it ("Lived with", both ways). Removing someone
// is silent – nobody is told. One place for the network's signals: the Explore shelf, the hints on cards and House pages, the line on a
// host's requests and who can be invited in Open a House. Same rules on the server once there is one.
import { isUnlisted } from "@/lib/launch";
import { getCrew, isCrewMember, livedWithFor, settingsOf, type StoreData } from "./store";
import type { LivedWith, Stay, User } from "./types";

type PeopleData = StoreData & { livedWith: LivedWith[] };

export interface PersonOfYours {
  user: User;
  /** The most recent House you shared */
  house: Stay;
}

const confirmed = (data: PeopleData, from: string, to: string) => data.livedWith.some((l) => l.userId === from && l.otherUserId === to && l.confirmedAt);

/** Both confirmed: the pair counts as having lived together. */
export const livedTogether = (data: PeopleData, a: string, b: string) => confirmed(data, a, b) && confirmed(data, b, a);

/** Blocked in either direction (CLAUDE.md "Netzwerk-Seite"): I blocked them, or they blocked me – then neither shows in the other's lists. */
export function blockedEitherWay(data: Pick<StoreData, "users">, a: string, b: string): boolean {
  const ua = data.users.find((u) => u.id === a);
  const ub = data.users.find((u) => u.id === b);
  return settingsOf(ua).blockedUserIds.includes(b) || settingsOf(ub).blockedUserIds.includes(a);
}

/** `userId`'s people, most recent House first: both confirmed, not removed, not blocked (either way). */
export function yourPeople(data: PeopleData, userId: string): PersonOfYours[] {
  const me = data.users.find((u) => u.id === userId);
  const settings = settingsOf(me);
  const left = new Set([...settings.blockedUserIds, ...(settings.removedPeopleIds ?? []), ...data.users.filter((u) => settingsOf(u).blockedUserIds.includes(userId)).map((u) => u.id)]);
  return livedWithFor(data, userId)
    .filter((entry) => !left.has(entry.user.id) && livedTogether(data, userId, entry.user.id))
    .map((entry) => ({ user: entry.user, house: entry.house }));
}

const isOpen = (stay: Stay, today: string) => (stay.status === "published" || stay.status === "booked") && !isUnlisted(stay) && stay.endDate >= today;

export interface PeopleSignal {
  /** The first person of yours in it – the host before a crew member */
  user: User;
  role: "host" | "member";
  /** How many of your people are in it */
  count: number;
}

/** Who of the viewer's people is in this House ("Anna is in" / "Hosted by Tom from your people"); null without anyone. */
export function peopleSignal(data: PeopleData, stay: Stay, people: readonly PersonOfYours[]): PeopleSignal | null {
  if (people.length === 0) return null;
  const ids = new Set(people.map((p) => p.user.id));
  const crew = getCrew(data, stay).filter((u) => ids.has(u.id));
  if (crew.length === 0) return null;
  const host = crew.find((u) => u.id === stay.hostId);
  return { user: host ?? crew[0], role: host ? "host" : "member", count: crew.length };
}

/** "Your people are going": open, listed Houses one of your people hosts or is in – not your own and not ones you're in. Soonest first. */
export function housesOfYourPeople(data: PeopleData, viewerId: string, people: readonly PersonOfYours[], today: string): Stay[] {
  if (people.length === 0) return [];
  return data.stays
    .filter((s) => isOpen(s, today) && s.hostId !== viewerId && !isCrewMember(data, s, viewerId) && peopleSignal(data, s, people) !== null)
    .toSorted((a, b) => a.startDate.localeCompare(b.startDate));
}

/**
 * A request to the host's House: people the host lived with (both confirmed) whom the guest lived with too – "Lived with Anna, who you
 * know". The host's people only, so it never shows anyone the host doesn't know.
 */
export function knownThrough(data: PeopleData, hostId: string, guestId: string): User[] {
  return yourPeople(data, hostId)
    .map((p) => p.user)
    .filter((u) => u.id !== guestId && livedTogether(data, guestId, u.id));
}

/**
 * Internal only (Regel: no public "would live again" anywhere – profiles, cards, admin lists): a signal for matching.
 * "Would live again": how many housemates said after the House they'd live with this person again (the rating after a stay, data point
 * after.again – collecting). TODO(backend): count the ratings. Mock: a fixed share of the confirmed housemates, by id.
 */
export function liveAgainCount(userId: string, housemateIds: readonly string[]): number {
  const seed = (s: string) => [...s].reduce((sum, c) => sum + c.charCodeAt(0), 0);
  return housemateIds.filter((id) => seed(userId + id) % 4 !== 0).length;
}

/** `userId`'s friends (CLAUDE.md "Profil als Netzwerk-Seite"): connected by hand through an invite, both ways – not blocked either way. */
export function friendsOf(data: PeopleData, userId: string): User[] {
  const me = data.users.find((u) => u.id === userId);
  return (me?.friendIds ?? []).flatMap((id) => {
    const friend = data.users.find((u) => u.id === id);
    return friend && !blockedEitherWay(data, userId, id) ? [friend] : [];
  });
}

/** Everyone `userId` lived with in a House (from shared Houses, automatic – confirmed or not), the most recent first, each once. */
export function livedWithPeople(data: PeopleData, userId: string): User[] {
  const seen = new Set<string>();
  return livedWithFor(data, userId).flatMap((entry) => (seen.has(entry.user.id) || blockedEitherWay(data, userId, entry.user.id) ? [] : (seen.add(entry.user.id), [entry.user])));
}

/**
 * The numbers of the Your people page's filters (CLAUDE.md "Profile: Rollen klar trennen") – Lived with and Friends, without the ones you
 * removed and deleted accounts. The profile's card shows exactly these, so both places always agree.
 */
/** "Your people" as one number (CLAUDE.md "Your people statt Friends"): lived together + met in person, each person once. */
export function yourPeopleCount(data: PeopleData, userId: string): number {
  const me = data.users.find((u) => u.id === userId);
  const removed = new Set(me ? (settingsOf(me).removedPeopleIds ?? []) : []);
  return new Set([...livedWithPeople(data, userId), ...friendsOf(data, userId)].filter((u) => !removed.has(u.id) && !u.deletedAt).map((u) => u.id)).size;
}

export function peopleCounts(data: PeopleData, userId: string): { lived: number; friends: number } {
  const me = data.users.find((u) => u.id === userId);
  const removed = new Set(me ? (settingsOf(me).removedPeopleIds ?? []) : []);
  const keep = (u: User) => !removed.has(u.id) && !u.deletedAt;
  return { lived: livedWithPeople(data, userId).filter(keep).length, friends: friendsOf(data, userId).filter(keep).length };
}
