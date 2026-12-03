"use client";

// A direct message from someone you have no tie with is a request (CLAUDE.md "Messages – Person und House, Anfragen", "Direktnachrichten"):
// no House lived in together, not friends, no crew in common – and not a guest's question to the host about their House. At most
// DIRECT_MESSAGE_POLICY.requestsPerDay new requests a day. The person it's to sees "{Name} wants to message you" with Accept · Decline; until they accept, the
// sender can't write more. Accepted or declined is kept on the chat (Thread.requestAcceptedAt / requestDeclinedAt).
// TODO(firestore): the same check in the rules / a Function on write – the browser only hides the composer.
import { isCrewMember, type StoreData } from "@/lib/store";
import type { Thread } from "@/lib/types";

export interface MessageRequest {
  fromId: string;
  toId: string;
  state: "pending" | "declined";
}

/** Whether two people have a tie: lived together (any shared House), friends, or in a crew together (host or accepted). */
export function haveTie(data: StoreData & { livedWith: Array<{ userId: string; otherUserId: string }> }, a: string, b: string): boolean {
  if (data.livedWith.some((e) => (e.userId === a && e.otherUserId === b) || (e.userId === b && e.otherUserId === a))) return true;
  const ua = data.users.find((u) => u.id === a);
  const ub = data.users.find((u) => u.id === b);
  if (ua?.friendIds?.includes(b) || ub?.friendIds?.includes(a)) return true;
  return data.stays.some((s) => isCrewMember(data, s, a) && isCrewMember(data, s, b));
}

/** The request state of a direct chat, or null when it isn't one (a House chat, a tie, accepted, no message yet). */
export function messageRequestOf(data: StoreData & { livedWith: Array<{ userId: string; otherUserId: string }> }, thread: Thread): MessageRequest | null {
  if (thread.type !== "direct" || thread.requestAcceptedAt) return null;
  const first = thread.messages.find((m) => m.senderId !== "system");
  if (!first) return null;
  const toId = thread.participantIds.find((id) => id !== first.senderId);
  if (!toId || !wouldBeRequest(data, thread, first.senderId, toId)) return null;
  return { fromId: first.senderId, toId, state: thread.requestDeclinedAt ? "declined" : "pending" };
}

/**
 * Whether a direct chat from `from` to `to` is a request (CLAUDE.md "Direktnachrichten"): allowed straight away between Lived with, Friends,
 * a crew in common – and a guest's question to the host about their House (the chat's House). Anyone else: a request.
 */
export function wouldBeRequest(data: StoreData & { livedWith: Array<{ userId: string; otherUserId: string }> }, thread: Pick<Thread, "houseId">, from: string, to: string): boolean {
  if (haveTie(data, from, to)) return false;
  const stay = thread.houseId ? data.stays.find((s) => s.id === thread.houseId) : undefined;
  return !(stay && stay.hostId === to);
}

/** How many message requests `me` started today (the first message of a request chat, sent today) – at most DIRECT_MESSAGE_POLICY.requestsPerDay. */
export function requestsSentToday(data: StoreData & { livedWith: Array<{ userId: string; otherUserId: string }>; threads: readonly Thread[] }, me: string, today: string): number {
  return data.threads.filter((t) => {
    if (t.type !== "direct") return false;
    const first = t.messages.find((m) => m.senderId !== "system");
    if (!first || first.senderId !== me || !first.createdAt.startsWith(today)) return false;
    const to = t.participantIds.find((id) => id !== me);
    return Boolean(to && wouldBeRequest(data, t, me, to));
  }).length;
}
