// The profile pop-up's logic (CLAUDE.md "Profil-Popup: Aktionen nach Kontext") – pure functions over the store's data, no clock (the caller
// passes today), no UI. Which actions a viewer sees on someone's card depends on WHERE the card opened (a House page, Find people, anywhere)
// and on what they are to each other (crew mate, friend, stranger). Later 1:1 behind the backend's rules.
import type { InFor } from "@/lib/inFor";
import { canInvite } from "@/lib/invites";
import { isCrewMember, type StoreData } from "@/lib/store";
import type { LivedWith, Stay, User } from "@/lib/types";
import { friendsOf, livedWithPeople } from "@/lib/yourPeople";

export type ProfileData = StoreData & { livedWith: LivedWith[]; inFor: InFor[] };

/** Where the card opened: on a House's page (that House), in Find people (a match), or anywhere else. */
export type ProfileContext = { kind: "house"; stayId: string } | { kind: "findPeople" } | { kind: "default" };

export type ProfileAction = "requestToJoin" | "askQuestion" | "inviteToHouse" | "startTogether" | "message";

export type Relation = "crewMate" | "friend" | "stranger";

/** What the two are to each other: lived in a House together (crew mate), friends (met in person), or nothing yet. */
export function relationOf(data: ProfileData, viewerId: string | null, personId: string): Relation {
  if (!viewerId || viewerId === personId) return "stranger";
  if (livedWithPeople(data, viewerId).some((u) => u.id === personId)) return "crewMate";
  if (friendsOf(data, viewerId).some((u) => u.id === personId)) return "friend";
  return "stranger";
}

/** Is someone in a House – host, or a confirmed member? */
const inHouse = (data: ProfileData, stay: Stay, userId: string) => stay.hostId === userId || isCrewMember(data, stay, userId);
const overlaps = (a: Pick<Stay, "startDate" | "endDate">, b: Pick<Stay, "startDate" | "endDate">) => a.startDate <= b.endDate && a.endDate >= b.startDate;
const live = (s: Stay) => (s.status === "published" || s.status === "booked") && !s.isExample && !s.cancelledAt && !s.takenDownAt;

/** The person's current and coming Houses (host or member), soonest first – the head's "Host of … · Mar" / "In … · Mar". */
export function personPlans(data: ProfileData, personId: string, today: string): { stay: Stay; role: "host" | "member" }[] {
  return data.stays
    .filter((s) => live(s) && s.endDate >= today && inHouse(data, s, personId))
    .toSorted((a, b) => a.startDate.localeCompare(b.startDate))
    .map((stay) => ({ stay, role: stay.hostId === personId ? "host" : "member" }));
}

/** People both know (crew mates or friends of each), the viewer and the person left out. */
export function sharedPeople(data: ProfileData, viewerId: string | null, personId: string): User[] {
  if (!viewerId || viewerId === personId) return [];
  const known = (id: string) => [...livedWithPeople(data, id), ...friendsOf(data, id)];
  const theirs = new Set(known(personId).map((u) => u.id));
  const seen = new Set<string>([viewerId, personId]);
  return known(viewerId).filter((u) => theirs.has(u.id) && !seen.has(u.id) && (seen.add(u.id), true));
}

/** "YYYY-MM" of an ISO day. */
const monthOf = (iso: string) => iso.slice(0, 7);

/**
 * The viewer's own Houses the person can be invited to, each with its reason (city · month): free spots, not started, the person not in it,
 * no clash with a House the person is already in, and – when the person said where they're "in for" – a time that fits one of those plans.
 */
export function invitableHouses(data: ProfileData, viewerId: string | null, personId: string, today: string): { stay: Stay; city: string; month: string }[] {
  if (!viewerId || viewerId === personId) return [];
  const theirs = data.stays.filter((s) => live(s) && s.endDate >= today && inHouse(data, s, personId));
  const plans = data.inFor.filter((p) => p.userId === personId && p.monthTo >= monthOf(today));
  return data.stays
    .filter((s) => canInvite(data as Parameters<typeof canInvite>[0], s, viewerId, today) && !inHouse(data, s, personId))
    .filter((s) => !data.joinRequests.some((r) => r.stayId === s.id && r.userId === personId && (r.status === "pending" || r.status === "invited")))
    .filter((s) => !theirs.some((t) => overlaps(t, s)))
    .filter((s) => plans.length === 0 || plans.some((p) => p.monthFrom <= monthOf(s.endDate) && p.monthTo >= monthOf(s.startDate)))
    .toSorted((a, b) => a.startDate.localeCompare(b.startDate))
    .map((stay) => ({ stay, city: stay.location?.city || stay.city, month: monthOf(stay.startDate) }));
}

/**
 * The card's actions, the first the primary one:
 * - on a House's page: "Request to join" (gone when the viewer is already in that House) and "Ask a question" (about that House);
 * - in Find people: "Invite to my House" – only with a House that fits;
 * - a crew mate or a friend (anywhere): "Start a House together", "Invite" (only with a House that fits), "Message".
 * A stranger gets no "start a House with …". Never your own card.
 */
export function getProfileActions(viewerId: string | null, personId: string, context: ProfileContext, data: ProfileData, today: string): ProfileAction[] {
  if (viewerId === personId) return [];
  const out: ProfileAction[] = [];
  const add = (a: ProfileAction) => !out.includes(a) && out.push(a);
  const relation = relationOf(data, viewerId, personId);
  const canInviteHere = invitableHouses(data, viewerId, personId, today).length > 0;
  if (context.kind === "house") {
    const stay = data.stays.find((s) => s.id === context.stayId);
    // Not when already in it, nor when already asked (a pending or waitlist request).
    const asked = viewerId !== null && data.joinRequests.some((r) => r.stayId === context.stayId && r.userId === viewerId && (r.status === "pending" || r.status === "waitlist_requested"));
    if (stay && !(viewerId && inHouse(data, stay, viewerId)) && !asked && stay.acceptingRequests && live(stay) && stay.startDate > today) add("requestToJoin");
    if (stay) add("askQuestion");
  }
  if (context.kind === "findPeople" && canInviteHere) add("inviteToHouse");
  if (relation !== "stranger") {
    add("startTogether");
    if (canInviteHere) add("inviteToHouse");
    add("message");
  }
  return out;
}
