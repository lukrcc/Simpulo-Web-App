// Joining as a group (CLAUDE.md "House-Seite: Join als Gruppe") – pure functions, no store, no clock: the join sheet and the store use them,
// later 1:1 in a Cloud Function. One request for everyone (its id is the group's id), the host decides once; every friend confirms with their
// own account within INVITE_HOLD_H hours (lib/groupRequest.ts expiresAt) – who doesn't falls out, the rest stays valid; everyone pays their
// own share once the host says yes. The open-request limit (MAX_OPEN_REQUESTS) counts per person – a friend in a group counts too.
import type { GroupMember, JoinRequest } from "@/lib/types";

/** A friend slot in the sheet: empty, a Simpulo person, or an invite link (the friend confirms with their own account). */
export type FriendSlot = { kind: "empty" } | { kind: "person"; userId: string } | { kind: "link"; token: string };

/** How many friends may come along: the free spots minus your own. */
export const maxFriendSlots = (freeSpots: number): number => Math.max(0, freeSpots - 1);

/** The sheet's first slots: none, or one empty one when the sheet opened from an empty circle – never more than allowed. */
export const initialSlots = (withFriend: boolean, freeSpots: number): FriendSlot[] => (withFriend && maxFriendSlots(freeSpots) > 0 ? [{ kind: "empty" }] : []);

/** One more empty slot, while there's room. */
export const addSlot = (slots: readonly FriendSlot[], freeSpots: number): FriendSlot[] => (slots.length < maxFriendSlots(freeSpots) ? [...slots, { kind: "empty" }] : [...slots]);

/** Fill a slot – a person is never in two slots. */
export function fillSlot(slots: readonly FriendSlot[], index: number, slot: Exclude<FriendSlot, { kind: "empty" }>): FriendSlot[] {
  if (index < 0 || index >= slots.length) return [...slots];
  if (slot.kind === "person" && slots.some((s, i) => i !== index && s.kind === "person" && s.userId === slot.userId)) return [...slots];
  return slots.map((s, i) => (i === index ? slot : s));
}

/** Take a slot out. */
export const removeSlot = (slots: readonly FriendSlot[], index: number): FriendSlot[] => slots.filter((_, i) => i !== index);

/** The filled slots as the request's members (pending until each confirms); empty slots are left out. */
export function membersFromSlots(slots: readonly FriendSlot[]): GroupMember[] {
  return slots.flatMap((s): GroupMember[] => (s.kind === "person" ? [{ userId: s.userId, status: "pending" }] : s.kind === "link" ? [{ inviteToken: s.token, status: "pending" }] : []));
}

/** The spots the request asks for: you and every filled slot. */
export const spotsAsked = (slots: readonly FriendSlot[]): number => 1 + membersFromSlots(slots).length;

/** Is a request still open (waiting for the host, or on a waitlist)? */
const isOpen = (r: Pick<JoinRequest, "status">) => r.status === "pending" || r.status === "waitlist_requested";

/**
 * A person's open requests – their own and the groups they're in (confirmed or still asked to confirm). Counts per person: a group request
 * counts once for each of its people.
 */
export function openRequestsOf(requests: readonly Pick<JoinRequest, "status" | "userId" | "members">[], userId: string): number {
  return requests.filter((r) => isOpen(r) && (r.userId === userId || (r.members ?? []).some((m) => m.userId === userId && m.status !== "declined"))).length;
}

/** Can this person still be asked along (not already at the open-request limit)? */
export const canAskAlong = (requests: readonly Pick<JoinRequest, "status" | "userId" | "members">[], userId: string, max: number): boolean => openRequestsOf(requests, userId) < max;

/** May the sheet send: the film OK of a Content house, below the limit (no note – CLAUDE.md "Join-Sheet ohne Nachricht"). */
export function canSendJoin(input: { filmOk: boolean; contentHouse: boolean; openRequests: number; max: number }): boolean {
  if (input.contentHouse && !input.filmOk) return false;
  return input.openRequests < input.max;
}

/**
 * Who of a group is still in, at `now` (ms): the requester always; a friend who confirmed; a friend still pending only until the hold runs out
 * (expiresAt) – after that they fall out, the rest stays valid.
 */
export function activeGroupMembers(r: Pick<JoinRequest, "members" | "userId" | "expiresAt">, now: number): GroupMember[] {
  const members = r.members?.length ? r.members : [{ userId: r.userId, status: "confirmed" as const }];
  const until = r.expiresAt ? new Date(r.expiresAt).getTime() : Infinity;
  return members.filter((m, i) => i === 0 || m.status === "confirmed" || (m.status === "pending" && now < until));
}
