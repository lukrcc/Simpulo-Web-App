"use client";

// "Simpulo Support" in Messages: one conversation per person, built from their own tickets (Admin › Support, lib/admin/store.ts) – never
// stored as a thread of its own. Each request or idea is the person's message (a small line before it says what it was about), each answer
// from the team Simpulo's, follow-ups the person's again. Answering in Admin › Support makes it appear here; writing here adds a follow-up
// to the latest ticket. TODO(backend): the same from the server.
import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { useAdminData } from "@/lib/admin/store";
import { SIMPULO_THREAD_ID, useStore } from "@/lib/store";
import type { Message, SupportTicket, Thread } from "@/lib/types";

/** /messages?id=support – the one support conversation of the signed-in person. */
export const SUPPORT_THREAD_ID = "support";
/** Simpulo's side of the conversation (no person behind it in the data). */
export const SUPPORT_SENDER = "simpulo-support";

/** The person's tickets that belong in the conversation, oldest first (merged duplicates live on in the other ticket). */
export function supportTicketsOf(tickets: readonly SupportTicket[], userId: string): SupportTicket[] {
  return tickets.filter((t) => t.userId === userId && !t.mergedInto).toSorted((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/** The conversation as a thread for the message list; null without any ticket. `label`: the small line before each request. */
export function supportThreadOf(tickets: readonly SupportTicket[], userId: string, label: (ticket: SupportTicket) => string): Thread | null {
  const mine = supportTicketsOf(tickets, userId);
  if (mine.length === 0) return null;
  const messages: Message[] = mine.flatMap((ticket): Message[] => [
    // A conversation the team opened (Admin › Houses): no request of the person before Simpulo's message.
    ...(ticket.fromTeam
      ? []
      : [
          { id: `${ticket.id}-about`, threadId: SUPPORT_THREAD_ID, senderId: "system", text: label(ticket), createdAt: ticket.createdAt },
          { id: ticket.id, threadId: SUPPORT_THREAD_ID, senderId: userId, text: ticket.message, createdAt: ticket.createdAt },
        ]),
    ...ticket.replies.map((reply): Message => ({ id: reply.id, threadId: SUPPORT_THREAD_ID, senderId: reply.from === "admin" ? SUPPORT_SENDER : userId, text: reply.text, createdAt: reply.createdAt })),
  ]);
  return { id: SUPPORT_THREAD_ID, type: "support", participantIds: [userId, SUPPORT_SENDER], messages: messages.toSorted((a, b) => a.createdAt.localeCompare(b.createdAt)) };
}

/**
 * The signed-in person's ONE Simpulo chat (CLAUDE.md "Messages – Seitenleiste klappt auf"): the support conversation and Simpulo's notices
 * (the stored `simpulo-{me}` thread – "Join request", plan matches) merged in time order, under the id "support". Plus the ticket a new message
 * follows up on (the latest). Null without either.
 */
export function useSupportThread(): { thread: Thread | null; latestTicketId: string | null; noticesThreadId: string | null } {
  const { tickets } = useAdminData();
  const { currentUserId, threads } = useStore();
  const t = useTranslations("help.conversation");
  const tc = useTranslations("contact");
  const notices = currentUserId ? threads.find((th) => th.id === `${SIMPULO_THREAD_ID}-${currentUserId}`) : undefined;
  return useMemo(() => {
    if (!currentUserId) return { thread: null, latestTicketId: null, noticesThreadId: null };
    const mine = supportTicketsOf(tickets, currentUserId);
    const support = supportThreadOf(tickets, currentUserId, (ticket) => (ticket.inquiry ? tc(`topics.${ticket.inquiry.role}.${ticket.inquiry.topic}` as "topics.crew.booking") : t(`about.${ticket.category}`)));
    const noticeMessages = (notices?.messages ?? []).map((m) => ({ ...m, threadId: SUPPORT_THREAD_ID }));
    const thread: Thread | null =
      !support && noticeMessages.length === 0
        ? null
        : { id: SUPPORT_THREAD_ID, type: "support", participantIds: [currentUserId, SUPPORT_SENDER], messages: [...(support?.messages ?? []), ...noticeMessages].toSorted((a, b) => a.createdAt.localeCompare(b.createdAt)) };
    return { thread, latestTicketId: mine.at(-1)?.id ?? null, noticesThreadId: notices?.id ?? null };
  }, [tickets, currentUserId, notices, t, tc]);
}
