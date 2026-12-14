// A request to join together = one group request (CLAUDE.md "Gemeinsam beitreten = Gruppen-Anfrage"): every traveller has their own account
// and pays their own share – nobody books spots for others. Pure helpers, no clock (the caller passes `now`).
//
// The model (the spec's names → the stored JoinRequest): houseId = stayId · requesterId = userId · members · note = message · createdAt ·
// expiresAt (= createdAt + 48 h) · status pending | accepted | declined – "withdrawn" removes the request (withdrawRequest), as a single
// request always did. The requester is the first member and always "confirmed".
import { DEADLINE_HOURS } from "@/config/policies";
import type { GroupMember, JoinRequest } from "./types";

/** How long the people asked along have to confirm – the request's own 48 hours. */
export const GROUP_CONFIRM_HOURS = DEADLINE_HOURS.payment;

export const groupExpiry = (createdAt: string) => new Date(new Date(createdAt).getTime() + GROUP_CONFIRM_HOURS * 3_600_000).toISOString();

/** A link invite's token. */
export const makeInviteToken = () => `j${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;

export const isGroup = (r: Pick<JoinRequest, "members">) => (r.members?.length ?? 0) > 1;

/** Everyone in the group, the requester first (a single request: just the requester). */
export function membersOf(r: Pick<JoinRequest, "members" | "userId">): GroupMember[] {
  return r.members?.length ? r.members : [{ userId: r.userId, status: "confirmed" }];
}

/** A member who said no – or still hadn't confirmed when the 48 hours ran out. */
export function missed(member: GroupMember, r: Pick<JoinRequest, "expiresAt">, now: number): boolean {
  if (member.status === "declined") return true;
  return member.status === "pending" && Boolean(r.expiresAt) && now > new Date(r.expiresAt!).getTime();
}

/** The spots the group asks for: everyone not out (declined or ran out). */
export function groupSpots(r: Pick<JoinRequest, "members" | "userId" | "expiresAt">, now: number): number {
  return membersOf(r).filter((m) => !missed(m, r, now)).length;
}

export const confirmedCount = (r: Pick<JoinRequest, "members" | "userId">) => membersOf(r).filter((m) => m.status === "confirmed").length;

/** The member a person is (by account) or a token stands for. */
export function memberIndex(r: Pick<JoinRequest, "members">, key: { userId?: string | null; token?: string | null }): number {
  return (r.members ?? []).findIndex((m) => (key.token && m.inviteToken === key.token) || (key.userId && m.userId === key.userId));
}

/** The request a /join/[token] link stands for: a link's token, or the request's own id (an invite by name). */
export function requestOfToken(requests: JoinRequest[], token: string): JoinRequest | undefined {
  return requests.find((r) => r.id === token && isGroup(r)) ?? requests.find((r) => r.members?.some((m) => m.inviteToken === token));
}

export const joinHref = (token: string) => `/join/${token}`;
