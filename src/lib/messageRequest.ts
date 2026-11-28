"use client";

// A direct message from someone you have no tie with is a request (CLAUDE.md "Messages – Person und House, Anfragen"): no House lived in
// together, not friends, no crew in common. The person it's to sees "{Name} wants to message you" with Accept · Decline; until they accept, the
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
  if (!toId || haveTie(data, first.senderId, toId)) return null;
  return { fromId: first.senderId, toId, state: thread.requestDeclinedAt ? "declined" : "pending" };
}
