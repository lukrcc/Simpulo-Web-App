"use client";

import { CrewPlaceCard } from "@/components/chat/CrewPlaceCard";
import { isSimpuloThread, SIMPULO_THREAD_ID } from "@/lib/store";
import { messageRequestOf, requestsSentToday, wouldBeRequest } from "@/lib/messageRequest";
import { DIRECT_MESSAGE_POLICY } from "@/config/policies";
import { PanelCapsule } from "@/components/ui/PanelCapsule";
import { cn } from "@/lib/utils";
import { SearchX } from "lucide-react";
import { useTranslations } from "next-intl";
import { type CSSProperties, type ReactNode, use, useEffect, useRef, useState } from "react";
import { RequireLogin } from "@/components/auth/RequireLogin";
import { DoItAgainCard } from "@/components/chat/ChatCards";
import { Composer, type ReplyDraft } from "@/components/chat/Composer";
import { MessageList } from "@/components/chat/MessageList";
import { DEFAULT_CHAT_COLOR, OwnChatColorContext, useChatColor, type ChatColor } from "@/lib/chatColors";
import { ChatHead, ChatTitleBar, CrewChatMenu } from "@/components/chat/ThreadHeader";
import { ChatInfoPanel } from "@/components/chat/ChatInfoPanel";
import { ChatPattern, chatPatternOf, type ChatPatternKind } from "@/components/chat/ChatPattern";
import { setChatInfoOpen, useChatInfoOpen } from "@/lib/messengerLayout";
import { SafetyMenu } from "@/components/safety/SafetyMenu";
import { useRouter } from "next/navigation";
import { useOfferInstall } from "@/components/installPromptContext";
import { Container } from "@/components/layout/Container";
import { Button } from "@/components/ui/ActionButton";
import { EmptyState } from "@/components/ui/EmptyState";
import { crewThreadId, findUser, getCurrentUser, isBlocked, isCrewMember, useStore } from "@/lib/store";
import Link from "next/link";
import type { Stay, Thread } from "@/lib/types";
import { CrewVotes } from "@/components/stay/CrewVotes";
import { HouseRoomsPinned } from "@/components/chat/Lottery";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { InboxList } from "@/components/views/InboxList";
import { MEDIA } from "@/config/breakpoints";
import { addSupportTicket, addTicketFollowUp } from "@/lib/admin/store";
import { usePlatformPhase } from "@/config/platform";
import { ticketContext } from "@/lib/support/feedback";
import { SUPPORT_THREAD_ID, useSupportThread } from "@/lib/support/conversation";
import { useVisualViewport } from "@/lib/useVisualViewport";

/** /messages/[threadId] – every open chat has its own URL (CLAUDE.md "Zurück-Navigation einheitlich"): phones the chat as its own page;
 *  from 744px the list and this chat side by side (the same InboxList as /messages). */
export function ThreadView({ params }: { params: Promise<{ threadId: string }> }) {
  const { threadId } = use(params);
  const isDesktop = useMediaQuery(MEDIA.tabletUp);
  const t = useTranslations("messages.thread");
  if (isDesktop) return <InboxList selected={threadId} />;
  return (
    <RequireLogin title={t("loginTitle")}>
      <ThreadGate threadId={threadId} embedded={false} />
    </RequireLogin>
  );
}

/**
 * The right column of /messages on desktop. `inline`: inside another page (the past House view), which has its own
 * "Do it again" – so the chat doesn't end with one.
 */
export function ThreadPanel({ threadId, inline = false }: { threadId: string; inline?: boolean }) {
  return <ThreadGate threadId={threadId} embedded inline={inline} />;
}

function ThreadGate({ threadId, embedded, inline = false }: { threadId: string; embedded: boolean; inline?: boolean }) {
  // The one Simpulo chat: support and the notices (an old link to /messages/simpulo-… lands there too).
  if (threadId === SUPPORT_THREAD_ID || threadId.startsWith(`${SIMPULO_THREAD_ID}-`)) return <SupportContent embedded={embedded} />;
  return <ChatGate threadId={threadId} embedded={embedded} inline={inline} />;
}

/**
 * "Simpulo Support": the person's requests and ideas (each after a small line saying what it was about) and Simpulo's answers, built from
 * their tickets (lib/support/conversation.ts). Writing here follows up on the latest one. No House, no crew.
 */
function SupportContent({ embedded }: { embedded: boolean }) {
  const t = useTranslations("help.conversation");
  const { markThreadRead } = useStore();
  const { thread, latestTicketId, noticesThreadId } = useSupportThread();
  const me = getCurrentUser(useStore());
  const phase = usePlatformPhase();
  const [replyTo, setReplyTo] = useState<ReplyDraft | null>(null);
  const last = thread?.messages.at(-1)?.createdAt;
  // Read both: the conversation and the notices inside it (their badge on Houses and Manage goes with it).
  useEffect(() => {
    if (!last) return;
    markThreadRead(SUPPORT_THREAD_ID, last);
    if (noticesThreadId) markThreadRead(noticesThreadId, last);
  }, [last, noticesThreadId, markThreadRead]);
  if (!thread) return <ThreadNotFound embedded={embedded} />;
  return (
    <ThreadFrame
      embedded={embedded}
      head={embedded ? <ChatHead /> : <ChatTitleBar embedded={embedded} />}
      composer={
        <Composer
          threadId={SUPPORT_THREAD_ID}
          placeholder={t("composer")}
          replyTo={replyTo}
          onCancelReply={() => setReplyTo(null)}
          // A follow-up on the latest request – with only notices so far, the message opens a new one.
          onSend={(text) => (latestTicketId ? addTicketFollowUp(latestTicketId, text) : me && addSupportTicket({ userId: me.id, email: me.email ?? "", category: "question", message: text, context: ticketContext(phase), attachments: [] }))}
        />
      }
    >
      <MessageList thread={thread} emptyText="" onReply={() => {}} />
    </ThreadFrame>
  );
}

function ChatGate({ threadId, embedded, inline = false }: { threadId: string; embedded: boolean; inline?: boolean }) {
  const t = useTranslations("messages.thread");
  const store = useStore();
  const thread = store.threads.find((t) => t.id === threadId);
  const stay = thread && store.stays.find((s) => s.id === thread.houseId);
  // A direct chat with someone you blocked is gone – same "not found" as a missing one.
  const blockedDirect =
    thread?.type === "direct" && thread.participantIds.some((id) => id !== store.currentUserId && isBlocked(store, id));

  if (blockedDirect) return <ThreadNotFound embedded={embedded} />;
  if (thread?.type === "updates" && store.currentUserId && thread.participantIds.includes(store.currentUserId)) return <UpdatesContent key={thread.id} thread={thread} embedded={embedded} />;

  // Crew threads open up only after acceptance (participants), direct threads only to the two people in them.
  // A direct chat between two people needs no House (CLAUDE.md "Direktnachrichten": Lived with, Friends, a message request).
  if (!thread || (!stay && thread.type !== "direct" && thread.type !== "owner" && thread.type !== "crew" && !isSimpuloThread(thread)) || !store.currentUserId || !thread.participantIds.includes(store.currentUserId)) {
    const empty = (
      <EmptyState
        icon={SearchX}
        title={thread ? t("crewOnly") : t("notFound")}
        description={thread ? t("crewOnlyDescription") : undefined}
        action={
          <Button href={stay ? `/house/${stay.slug}` : "/messages"}>
            {stay ? t("viewHouse") : t("backToMessages")}
          </Button>
        }
      />
    );
    return <NotFoundFrame embedded={embedded}>{empty}</NotFoundFrame>;
  }

  return <ThreadContent key={thread.id} thread={thread} stay={stay} embedded={embedded} inline={inline} />;
}

function NotFoundFrame({ embedded, children }: { embedded: boolean; children: ReactNode }) {
  return embedded ? (
    children
  ) : (
    <Container page width="narrow">
      {children}
    </Container>
  );
}

function ThreadNotFound({ embedded }: { embedded: boolean }) {
  const t = useTranslations("messages.thread");
  return (
    <NotFoundFrame embedded={embedded}>
      <EmptyState
        icon={SearchX}
        title={t("notFound")}
        action={
          <Button href="/messages">
            {t("backToMessages")}
          </Button>
        }
      />
    </NotFoundFrame>
  );
}

/** Simpulo's lines about someone's saved searches: nothing to answer, no House. */
function UpdatesContent({ thread, embedded }: { thread: Thread; embedded: boolean }) {
  const t = useTranslations("messages");
  const { markThreadRead } = useStore();
  const messageCount = thread.messages.length;
  useEffect(() => {
    markThreadRead(thread.id);
  }, [messageCount, thread.id, markThreadRead]);
  return (
    <ThreadFrame embedded={embedded} head={<p className="flex h-16 items-center border-b border-line px-6 text-body font-semibold text-ink">{t("inbox.updates")}</p>}>
      <MessageList thread={thread} emptyText={t("thread.notFound")} onReply={() => {}} />
    </ThreadFrame>
  );
}

/**
 * The chat (CLAUDE.md "Messages neu – ruhig wie ein Messenger"): one column – the head fixed on top (a fine line under it), what's pinned (an
 * open vote, a crew's place card, a message request), the messages filling the rest (they scroll on their own, new ones scroll to the end),
 * the input fixed at the foot with the messages' 24px edge. From 744px the right column under the top bar; phones its own full screen.
 */
function ThreadFrame({ embedded, head, tabs, composer, children, color, aside, pattern = "neutral" }: { embedded: boolean; /** The House theme's faint pattern behind the messages */ pattern?: ChatPatternKind; /** Over the chat (unused for now) */ aside?: ReactNode; /** The chat colour (lib/chatColors.ts) – own bubbles, send */ color?: ChatColor; head?: ReactNode; /** Later: a row under the head */ tabs?: ReactNode; composer?: ReactNode; children: ReactNode }) {
  // ONE calm background (CLAUDE.md "Messenger ruhig"): the "cream" tokens – light, and their dark variant in dark mode.
  const theme = "cream";
  // The mobile chat page follows the visual viewport (the keyboard); embedded (desktop column) it doesn't need to.
  useVisualViewport(!embedded);
  // From 744px the head floats over the messages (CLAUDE.md "Messages – House-Kopfzeile als schwebende Kapsel"): no bar, the messages run
  // underneath; its measured height is --chat-top, so the first message and the "↑ new" arrow start below the capsule (nothing cut off).
  const headRef = useRef<HTMLDivElement>(null);
  const [headH, setHeadH] = useState(0);
  useEffect(() => {
    const el = headRef.current;
    if (!embedded || !el) return;
    const ro = new ResizeObserver(() => setHeadH(Math.round(el.getBoundingClientRect().height)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [embedded]);
  const stage = (
    <div className="relative isolate flex h-full min-h-0 flex-col overflow-hidden" style={embedded ? ({ "--chat-top": `${headH}px` } as CSSProperties) : undefined}>
      <ChatPattern kind={pattern} />
      {(head || tabs) && (
        <div ref={headRef} data-chat-head className={cn("z-20", embedded ? "pointer-events-none absolute inset-x-0 top-0" : "relative shrink-0")}>
          {head}
          {tabs && <div data-chat-tabs>{tabs}</div>}
        </div>
      )}
      {children}
      {composer && (
        <div data-composer-bar className={cn("shrink-0 bg-(--chat-bg) pt-2", embedded ? "px-6 pb-[calc(var(--tabbar-safe)+8px)] lg:pb-4" : "px-3 pb-[max(12px,var(--safe-bottom))]")}>
          {composer}
        </div>
      )}
    </div>
  );
  if (embedded)
    return (
      <div data-chat-theme={theme} data-chat-color={color ?? DEFAULT_CHAT_COLOR} className="chat-dark flex h-full min-h-0 bg-(--chat-bg)">
        <div className="relative h-full min-h-0 min-w-0 flex-1">{stage}</div>
        {aside}
      </div>
    );

  // Phones (< 744px): its own screen over the whole window – no tab bar, no header; fixed to the visual viewport (--vv-top/--vv-h), so with the
  // keyboard open the field sits right on it. data-app-pane="always" drops the footer and main's bottom padding – the page never scrolls.
  return (
    <div
      data-app-pane="always"
      data-chat-theme={theme}
      data-chat-color={color ?? DEFAULT_CHAT_COLOR}
      className="chat-dark relative z-41 overflow-hidden bg-(--chat-bg) max-md:fixed max-md:inset-x-0 max-md:top-(--vv-top,0px) max-md:h-(--vv-h,100dvh) max-md:pt-(--safe-top) md:h-[calc(100dvh-var(--header-total)-var(--tabbar-safe))]"
    >
      {stage}
      {aside}
    </div>
  );
}

function ThreadContent({ thread, stay, embedded, inline }: { thread: Thread; /** Unset: a direct chat about no House */ stay?: Stay; embedded: boolean; inline: boolean }) {
  const t = useTranslations("messages.thread");
  const store = useStore();
  const { markThreadRead } = store;
  const messageCount = thread.messages.length;
  const [replyTo, setReplyTo] = useState<ReplyDraft | null>(null);

  // The chat capsule's panel (lib/messengerLayout.ts): closed again whenever another chat opens.
  const infoOpen = useChatInfoOpen();
  useEffect(() => () => setChatInfoOpen(false), [thread.id]);

  // Open = read; new messages while it's open too. (MessageList captured the old mark for its divider first.)
  useEffect(() => {
    markThreadRead(thread.id);
  }, [messageCount, thread.id, markThreadRead]);

  // Opening the House's group chat is one of the three moments to offer the app (the rules decide: weekly at most, can be off).
  const offerInstall = useOfferInstall();
  const houseChat = thread.type === "house" && !inline;
  useEffect(() => {
    if (houseChat) offerInstall("chat");
  }, [houseChat, thread.id, offerInstall]);

  const isHost = stay?.hostId === store.currentUserId;
  const other =
    thread.type === "direct"
      ? findUser(store, thread.participantIds.find((id) => id !== store.currentUserId) ?? "")
      : undefined;
  const otherName = other?.name.split(" ")[0];
  // Over (or completed): the crew chat ends with "Do it again?". Read on the client only – this view never prerenders.
  const ended = Boolean(stay) && !inline && thread.type === "house" && stay?.status !== "closed" && (stay?.status === "completed" || (stay?.endDate !== "" && (stay?.endDate ?? "") < new Date().toISOString().slice(0, 10)));
  // A direct chat whose guest is in the House now: it points to the House chat and stays readable (DIRECT_MESSAGE_POLICY).
  const guestId = thread.type === "direct" && stay ? thread.participantIds.find((id) => id !== stay.hostId) : undefined;
  const guestIn = guestId !== undefined && stay !== undefined && isCrewMember(store, stay, guestId);
  const guestName = guestId ? findUser(store, guestId)?.name.split(" ")[0] : undefined;

  const router = useRouter();
  // The chat colour of this person for this chat (lib/chatColors.ts, CLAUDE.md "Chat-Farben pro Chat").
  const [color] = useChatColor(store.currentUserId, thread.id);
  // A direct message without a tie is a request (lib/messageRequest.ts): the person it's to decides first; the sender waits.
  const request = messageRequestOf(store, thread);
  const me = store.currentUserId;
  const fromName = request ? (findUser(store, request.fromId)?.name.split(" ")[0] ?? "") : "";
  const toName = request ? (findUser(store, request.toId)?.name.split(" ")[0] ?? "") : "";
  const menu =
    thread.type === "house" && stay ? (
      <CrewChatMenu stay={stay} threadId={thread.id} />
    ) : other ? (
      <SafetyMenu target={{ kind: "user", id: other.id }} user={other} onBlocked={() => router.push("/messages")} />
    ) : undefined;
  const requestBar =
    request && request.toId === me && request.state === "pending" ? (
      <div data-message-request className="chat-card pointer-events-auto mx-4 mt-2 flex flex-wrap items-center justify-center gap-3 px-4 py-2.5">
        <p className="text-body text-ink">{t("requestFrom", { name: fromName })}</p>
        <span className="flex gap-2">
          <PanelCapsule on onClick={() => store.answerMessageRequest(thread.id, true)}>
            {t("requestAccept")}
          </PanelCapsule>
          <PanelCapsule onClick={() => store.answerMessageRequest(thread.id, false)}>{t("requestDecline")}</PanelCapsule>
        </span>
      </div>
    ) : null;
  // A new message request to a stranger: at most DIRECT_MESSAGE_POLICY.requestsPerDay a day (lib/messageRequest.ts).
  const overLimit = Boolean(me && other && thread.type === "direct" && thread.messages.length === 0 && wouldBeRequest(store, thread, me, other.id) && requestsSentToday(store, me, new Date().toISOString().slice(0, 10)) >= DIRECT_MESSAGE_POLICY.requestsPerDay);
  // No composer while a request is open for me, or once I (the sender) have written and wait – or it was declined.
  const lockedLine = overLimit
    ? t("requestLimit", { count: DIRECT_MESSAGE_POLICY.requestsPerDay })
    : !request
    ? null
    : request.toId === me
      ? request.state === "declined"
        ? t("requestDeclinedMe")
        : ""
      : request.state === "declined"
        ? t("requestDeclinedSender", { name: toName })
        : t("requestWaiting", { name: toName });
  return (
    <OwnChatColorContext.Provider value={color}>
    <ThreadFrame
      embedded={embedded}
      color={color}
      pattern={chatPatternOf(thread.type === "house" || thread.type === "crew" ? stay : undefined)}
      aside={embedded && infoOpen && !inline ? <ChatInfoPanel thread={thread} stay={stay} other={other} /> : undefined}
      // From 744px the House or person, the crew, settings and "…" are the info bar under list and chat (ChatInfoBar); phones keep the head.
      head={
        <>
          {/* From 744px no head row: the floating capsule (ChatHead), the "…" top right. Phones keep their head row. */}
          {embedded ? (
            <>
              <ChatHead thread={thread} stay={stay} other={other} />
              {menu && <div data-chat-menu className="pointer-events-auto absolute right-4 top-3 z-30">{menu}</div>}
            </>
          ) : (
            <ChatTitleBar thread={thread} stay={stay} other={other} embedded={embedded} menu={menu} />
          )}
          {thread.type === "house" && stay && <div className={cn("pointer-events-auto w-full px-4 pt-2 empty:hidden", embedded && "pr-16")}>{<CrewVotes stay={stay} pinned />}</div>}
          {thread.type === "house" && stay && <div className={cn("pointer-events-auto w-full px-4 pt-2 empty:hidden", embedded && "pr-16")}><HouseRoomsPinned stay={stay} /></div>}
          {/* A crew in the making: "Next step: pick a place" (CLAUDE.md "I'm in → Crew in the making"). */}
          {thread.type === "crew" && thread.groupId && <div className={cn("pointer-events-auto w-full px-4 pt-2", embedded && "pr-16")}><CrewPlaceCard groupId={thread.groupId} /></div>}
          {requestBar}
        </>
      }
      // Your Simpulo chat is read-only (notices only).
      composer={isSimpuloThread(thread) ? undefined : lockedLine !== null ? (lockedLine ? <p data-request-locked className={cn("mx-auto w-fit rounded-full px-5 py-3 text-center text-body text-muted", !embedded && "glass-float")}>{lockedLine}</p> : undefined) : <Composer threadId={thread.id} placeholder={thread.type === "house" || thread.type === "owner" || thread.type === "crew" ? t("composerCrew") : t("composerDirect", { name: otherName ?? "" })} replyTo={replyTo} onCancelReply={() => setReplyTo(null)} />}
    >
      <MessageList
        thread={thread}
        emptyText={thread.type === "house" || thread.type === "owner" || thread.type === "crew" ? t("sayHiCrew") : otherName ? t("sayHiDirect", { name: otherName }) : t("sayHiDirectUnknown")}
        onReply={setReplyTo}
        footer={
          ended && stay ? (
            <DoItAgainCard stay={stay} isHost={isHost} />
          ) : guestIn && stay ? (
            <div className="mx-auto mt-6 flex max-w-[480px] flex-col items-center gap-3 rounded-[20px] bg-(--bubble-other) px-5 py-4 text-center">
              <p className="text-body text-ink">{isHost ? t("theyreIn", { name: guestName ?? "" }) : t("youreIn")}</p>
              <Link href={`/messages?id=${crewThreadId(stay.id)}`} className="press inline-flex h-9 items-center rounded-full bg-ink px-4 text-nav-main font-semibold text-inverse transition-opacity hover:opacity-90">
                {t("openHouseChat")}
              </Link>
            </div>
          ) : undefined
        }
      />
    </ThreadFrame>
    </OwnChatColorContext.Provider>
  );
}
