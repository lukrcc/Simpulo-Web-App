// The open spots of a House page's crew list (CLAUDE.md "Open spot – einladen"): who sees what in an "Open spot" row, how many rows there
// are, which invites are still waiting, and what an accepted invite turns into. Pure – no store, no clock: the store and the page pass the
// records and the time in, the same functions run on the server later.
import { INVITE_HOLD_H } from "@/config/policies";
import type { JoinRequest, Stay } from "../types";
import { openSpots } from "../utils";

/** What a click on an open spot does: a visitor asks with a friend, the host and the crew invite someone, nobody else gets a click. */
export type SpotRole = "visitor" | "member" | "host" | "none";

export function spotRoleOf(v: { isHost: boolean; isMember: boolean; asked: boolean; open: boolean }): SpotRole {
  if (!v.open) return "none";
  if (v.isHost) return "host";
  if (v.isMember) return "member";
  // Someone who already asked waits for the host – their request can't take a friend afterwards.
  return v.asked ? "none" : "visitor";
}

/** Open to new people at all: published or booked, taking requests, not started yet. A full or closed House shows no open-spot rows. */
export function spotsOpen(stay: Pick<Stay, "status" | "startDate" | "acceptingRequests">, today: string | null): boolean {
  if (stay.status !== "published" && stay.status !== "booked") return false;
  if (stay.acceptingRequests === false) return false;
  return today === null || stay.startDate > today;
}

/** An invite still waiting for an answer – the row shows the person, "invited · waiting". */
export interface HeldInvite {
  requestId: string;
  userId: string;
  invitedBy: string | null;
  reservedUntil: string | null;
}

export function heldInvites(requests: readonly JoinRequest[], stayId: string): HeldInvite[] {
  return requests
    .filter((r) => r.stayId === stayId && r.status === "invited")
    .map((r) => ({ requestId: r.id, userId: r.userId, invitedBy: r.invitedBy ?? null, reservedUntil: r.reservedUntil ?? null }));
}

/** Requests waiting for the host (not invites): each one may take a spot. */
export function pendingRequestCount(requests: readonly JoinRequest[], stayId: string): number {
  return requests.filter((r) => r.stayId === stayId && r.status === "pending").length;
}

/** How many "Open spot" rows: the spots nobody has taken and no invite holds. */
export function openSpotRows(stay: Pick<Stay, "spotsTotal">, inCrew: number, invited: number): number {
  return Math.max(0, stay.spotsTotal - inCrew - invited);
}

/**
 * Room for one more invite: never more open invites and requests than free spots. openSpots already counts the held invites (spotsInvited),
 * so what's left minus the requests still waiting.
 */
export function inviteRoom(stay: Parameters<typeof openSpots>[0], requests: readonly JoinRequest[], stayId: string): number {
  return Math.max(0, openSpots(stay) - pendingRequestCount(requests, stayId));
}

/** Until when an invite holds its spot – INVITE_HOLD_H hours, then it's free again by itself. */
export function inviteHoldUntil(at: string): string {
  return new Date(new Date(at).getTime() + INVITE_HOLD_H * 3_600_000).toISOString();
}

/** Hours left on a hold (rounded up, never below 0) – "47h". */
export function holdHoursLeft(reservedUntil: string | null, now: number): number | null {
  if (!reservedUntil) return null;
  return Math.max(0, Math.ceil((new Date(reservedUntil).getTime() - now) / 3_600_000));
}

/** Who may take an invite back: the one who sent it, and the host. */
export function canWithdrawInvite(invite: Pick<HeldInvite, "invitedBy">, me: string | null, hostId: string): boolean {
  return me !== null && (invite.invitedBy === me || me === hostId);
}

/**
 * What accepting an invite makes: the host's invite – straight in ("accepted"); a crew member's – a request the host still says yes to
 * ("pending"). An invite without a sender counts as the host's.
 */
export function acceptedInviteStatus(invite: Pick<JoinRequest, "invitedBy">, hostId: string): "accepted" | "pending" {
  return !invite.invitedBy || invite.invitedBy === hostId ? "accepted" : "pending";
}

/** "Good fit": the best-scoring candidates, each once, at most `max` (3–5 in the sheet). */
export function topFits<T extends { id: string }>(scored: readonly { item: T; score: number }[], max = 5): T[] {
  const seen = new Set<string>();
  return [...scored]
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .filter((s) => !seen.has(s.item.id) && Boolean(seen.add(s.item.id)))
    .slice(0, max)
    .map((s) => s.item);
}
