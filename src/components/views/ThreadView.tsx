"use client";

import { CrewPlaceCard } from "@/components/chat/CrewPlaceCard";
import { isSimpuloThread } from "@/lib/store";
import { messageRequestOf, requestsSentToday, wouldBeRequest } from "@/lib/messageRequest";
import { DIRECT_MESSAGE_POLICY } from "@/config/policies";
import { PanelCapsule } from "@/components/ui/PanelCapsule";
import { cn } from "@/lib/utils";
import { SearchX } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, use, useEffect, useLayoutEffect, useRef, useState } from "react";
import { RequireLogin } from "@/components/auth/RequireLogin";
import { DoItAgainCard } from "@/components/chat/ChatCards";
import { Composer, type ReplyDraft } from "@/components/chat/Composer";
import { MessageList, NewestFirstContext } from "@/components/chat/MessageList";
import { DEFAULT_CHAT_COLOR, OwnChatColorContext, useChatColor, type ChatColor } from "@/lib/chatColors";
import { ChatTitleBar, CrewChatMenu } from "@/components/chat/ThreadHeader";
import { SafetyMenu } from "@/components/safety/SafetyMenu";
import { useRouter } from "next/navigation";
import { useOfferInstall } from "@/components/installPromptContext";
import { Container } from "@/components/layout/Container";
import { Button } from "@/components/ui/ActionButton";
import { EmptyState } from "@/components/ui/EmptyState";
import { crewThreadId, findUser, isBlocked, isCrewMember, useStore } from "@/lib/store";
import Link from "next/link";
import type { Stay, Thread } from "@/lib/types";
import { CrewVotes } from "@/components/stay/CrewVotes";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { InboxList } from "@/components/views/InboxList";
import { MEDIA } from "@/config/breakpoints";
import { addTicketFollowUp } from "@/lib/admin/store";
import { SUPPORT_THREAD_ID, useSupportThread } from "@/lib/support/conversation";
import { useVisualViewport } from "@/lib/useVisualViewport";
import { useTabBarGeometry } from "@/lib/useTabBarGeometry";
import { MESSENGER } from "@/config/messenger";
import { ChatInfoPanel } from "@/components/chat/ChatInfoPanel";
import { setChatInfoOpen, useChatInfoOpen } from "@/lib/messengerLayout";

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
  if (threadId === SUPPORT_THREAD_ID) return <SupportContent embedded={embedded} />;
  return <ChatGate threadId={threadId} embedded={embedded} inline={inline} />;
}

/**
 * "Simpulo Support": the person's requests and ideas (each after a small line saying what it was about) and Simpulo's answers, built from
 * their tickets (lib/support/conversation.ts). Writing here follows up on the latest one. No House, no crew.
 */
function SupportContent({ embedded }: { embedded: boolean }) {
  const t = useTranslations("help.conversation");
  const { markThreadRead } = useStore();
  const { thread, latestTicketId } = useSupportThread();
  const [replyTo, setReplyTo] = useState<ReplyDraft | null>(null);
  const last = thread?.messages.at(-1)?.createdAt;
  useEffect(() => {
    if (last) markThreadRead(SUPPORT_THREAD_ID, last);
  }, [last, markThreadRead]);
  if (!thread) return <ThreadNotFound embedded={embedded} />;
  return (
    <ThreadFrame
      embedded={embedded}
      head={<ChatTitleBar embedded={embedded} />}
      composer={
        <Composer
          threadId={SUPPORT_THREAD_ID}
          placeholder={t("composer")}
          replyTo={replyTo}
          onCancelReply={() => setReplyTo(null)}
          onSend={(text) => latestTicketId && addTicketFollowUp(latestTicketId, text)}
          capsule={embedded}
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
    <ThreadFrame embedded={embedded} head={embedded ? undefined : <p className="glass-float pointer-events-auto flex h-10 items-center rounded-full px-4 text-body font-semibold text-ink shadow-(--shadow-float)">{t("inbox.updates")}</p>}>
      <MessageList thread={thread} emptyText={t("thread.notFound")} onReply={() => {}} />
    </ThreadFrame>
  );
}

/**
 * The chat: messages over the whole height, the glass head and the floating glass composer over them. Both can grow (a pinned vote, a reply
 * being written), so their heights are measured and the messages keep clear of them (--chat-top, --chat-bottom).
 */
function ThreadFrame({ embedded, head, tabs, composer, children, color, aside }: { embedded: boolean; /** The info panel over the chat (ChatInfoPanel) */ aside?: ReactNode; /** The chat colour (lib/chatColors.ts) – own bubbles, send, a faint glow */ color?: ChatColor; head?: ReactNode; /** Later: Chat · Crew · Plan · Moments · Me – a row under the head, inside the glass (not built yet) */ tabs?: ReactNode; composer?: ReactNode; children: ReactNode }) {
  // ONE calm background (CLAUDE.md "Messenger ruhig"): the "cream" tokens – light, and their dark variant in dark mode; no backgrounds to pick.
  const theme = "cream";
  // From 744px (list and chat side by side) the variant of config/messenger.ts: 'top' – the input line at the top, the newest message right
  // under it; 'bottom' – the input line at the bottom, the newest last. The chat page on phones keeps it at the bottom.
  const top = embedded && MESSENGER.composerPosition === "top";
  // The mobile chat page follows the visual viewport (the keyboard); embedded (desktop column) it doesn't need to.
  useVisualViewport(!embedded);
  const stageRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLDivElement>(null);
  const lastComposerH = useRef(0);
  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const measure = () => {
      stage.style.setProperty("--chat-top", top ? "0px" : `${headRef.current?.offsetHeight ?? 0}px`);
      // From 744px the composer floats over the tab bar's room: the messages keep clear of both (CLAUDE.md "Messages – schwebende Glas-Elemente").
      const h = composerRef.current?.offsetHeight ?? 0;
      // The input's glass reaches the window's bottom (its padding holds the tab bar's room): its height is all the messages keep clear of.
      stage.style.setProperty("--chat-bottom", top ? "0px" : `${h}px`);
      // From 744px the soft 16px step over the solid surface: the last message rests 16px above it (CLAUDE.md "Messages – feste Fläche unten").
      stage.style.setProperty("--chat-edge-step", "0px");
      // The composer grew (more lines): the room under the messages grows with it – go to the end.
      const pane = stage.querySelector<HTMLElement>(".scroll-pane");
      if (embedded && pane && h > lastComposerH.current && lastComposerH.current > 0) requestAnimationFrame(() => pane.scrollTo({ top: pane.scrollHeight }));
      lastComposerH.current = h;
    };
    measure();
    const observer = new ResizeObserver(measure);
    if (headRef.current) observer.observe(headRef.current);
    if (composerRef.current) observer.observe(composerRef.current);
    // The top fade shows only once the messages aren't at their very top (scroll events don't bubble – listen in the capture phase).
    const onScroll = (e: Event) => {
      const pane = e.target as HTMLElement;
      if (!pane.classList?.contains("scroll-pane")) return;
      if (pane.scrollTop > 0) stage.dataset.scrolled = "";
      else delete stage.dataset.scrolled;
    };
    stage.addEventListener("scroll", onScroll, true);
    return () => {
      observer.disconnect();
      stage.removeEventListener("scroll", onScroll, true);
    };
  }, [top, embedded]);
  const stage = top ? (
    // 'top': the input line first (a fine line under it), then what's pinned (an open vote), then the messages – the newest first.
    <div ref={stageRef} className="relative flex h-full min-h-0 flex-col overflow-hidden">
      {composer && (
        <div ref={composerRef} className="shrink-0 border-b border-ink/8 bg-(--chat-bg) px-4">
          <div className="mx-auto max-w-[920px]">{composer}</div>
        </div>
      )}
      {(head || tabs) && (
        <div ref={headRef} className="shrink-0">
          {head}
          {tabs && <div data-chat-tabs>{tabs}</div>}
        </div>
      )}
      <NewestFirstContext.Provider value>{children}</NewestFirstContext.Provider>
    </div>
  ) : (
    <div ref={stageRef} className="relative flex h-full min-h-0 flex-col overflow-hidden">
      {/* The head (phones: back, the House or person, "…"; from 744px only what's pinned) – solid, the messages scroll under it. */}
      {(head || tabs) && (
        // No head bar (CLAUDE.md "Messages – Titel-Kapsel"): the title capsule floats at the top centre, the messages scroll visibly behind it.
        <div ref={headRef} className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-col items-center gap-2 pt-3 pr-[calc(2*var(--axis-shift,0px))] max-md:pt-[calc(var(--safe-top)+8px)]">
          {head}
          {tabs && <div data-chat-tabs>{tabs}</div>}
        </div>
      )}
      {children}
      {/* From 744px (CLAUDE.md "Messages – ruhiger Rand"): the messages fade out calmly – at the top under the chat strip (40px) and at the
          foot from 140px above the composer to the window's edge (to the page's tinted colour, ~90 % at the bottom, a blur rising to 12px). */}
      {/* CLAUDE.md "Messages – Glas": no surface or fade under the input any more – head and input are glass, the messages show behind. */}
      {composer &&
        (embedded ? (
          <ComposerCapsule ref={composerRef}>{composer}</ComposerCapsule>
        ) : (
          // Phones: the input line at the bottom on the chat's ground.
          <div ref={composerRef} data-composer-bar className="absolute inset-x-0 bottom-0 z-20 bg-(--chat-bg) px-4 pb-[max(12px,var(--safe-bottom))] pt-1">
            <div className="mx-auto max-w-[760px]">{composer}</div>
          </div>
        ))}
    </div>
  );
  // From 744px: the right column on the page's ground, the same as the list's (one background, a fine vertical line between them).
  if (embedded)
    return (
      <div data-chat-theme={theme} data-chat-color={color ?? DEFAULT_CHAT_COLOR} className="chat-dark flex h-full min-h-0 bg-(--chat-bg)">
        <div className="relative h-full min-h-0 min-w-0 flex-1">
          {stage}
          {aside}
        </div>
      </div>
    );

  // Mobile page (< 744px): its own screen over the whole window – no tab bar, no header; fixed to the visual viewport (--vv-top/--vv-h,
  // useVisualViewport), so with the keyboard open the field sits right on it; under the status bar's strip (--safe-top). md+: below the top
  // header. data-app-pane="always" drops the footer and main's bottom padding – the page itself never scrolls.
  return (
    <div
      data-app-pane="always"
      data-chat-theme={theme}
      className="chat-dark relative z-41 overflow-hidden bg-(--chat-bg) max-md:fixed max-md:inset-x-0 max-md:top-(--vv-top,0px) max-md:h-(--vv-h,100dvh) md:h-[calc(100dvh-var(--header-total)-var(--tabbar-safe))]"
    >
      <div className="relative mx-auto h-full min-h-0 w-full max-w-3xl">
        {stage}
        {aside}
      </div>
    </div>
  );
}

function ThreadContent({ thread, stay, embedded, inline }: { thread: Thread; /** Unset: a direct chat about no House */ stay?: Stay; embedded: boolean; inline: boolean }) {
  const t = useTranslations("messages.thread");
  const store = useStore();
  const { markThreadRead } = store;
  const messageCount = thread.messages.length;
  const [replyTo, setReplyTo] = useState<ReplyDraft | null>(null);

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

  // The info (CLAUDE.md "Messages – Titel-Kapsel"): the title capsule opens it as a panel over the chat – the chat keeps its width. Closed
  // again when the chat changes.
  const infoOpen = useChatInfoOpen();
  const showInfo = !inline && infoOpen;
  useEffect(() => () => setChatInfoOpen(false), [thread.id]);
  const onInfo = inline ? undefined : () => setChatInfoOpen(!infoOpen);
  const router = useRouter();
  // The chat colour of this person for this chat (lib/chatColors.ts, CLAUDE.md "Chat-Farben pro Chat").
  const [color] = useChatColor(store.currentUserId, thread.id);
  // A direct message without a tie is a request (lib/messageRequest.ts): the person it's to decides first; the sender waits.
  const request = messageRequestOf(store, thread);
  const me = store.currentUserId;
  const fromName = request ? (findUser(store, request.fromId)?.name.split(" ")[0] ?? "") : "";
  const toName = request ? (findUser(store, request.toId)?.name.split(" ")[0] ?? "") : "";
  const requestBar =
    request && request.toId === me && request.state === "pending" ? (
      <div data-message-request className="glass-float pointer-events-auto mx-4 flex flex-wrap items-center justify-center gap-3 rounded-[24px] px-4 py-2.5 shadow-(--shadow-float)">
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
      aside={showInfo ? <ChatInfoPanel thread={thread} stay={stay} other={other} /> : undefined}
      // From 744px the House or person, the crew, settings and "…" are the info bar under list and chat (ChatInfoBar); phones keep the head.
      head={
        <>
          {/* The title capsule (CLAUDE.md "Messages – Titel-Kapsel"): picture, name, for a House "· 3/5", a chevron – it opens the info. */}
          <ChatTitleBar
            thread={thread}
            stay={stay}
            other={other}
            embedded={embedded}
            onInfo={onInfo}
            infoOpen={showInfo}
            menu={
              thread.type === "house" && stay ? (
                <CrewChatMenu stay={stay} threadId={thread.id} />
              ) : other ? (
                <SafetyMenu target={{ kind: "user", id: other.id }} user={other} onBlocked={() => router.push("/messages")} />
              ) : undefined
            }
          />
          {thread.type === "house" && stay && <div className="pointer-events-auto w-full">{<CrewVotes stay={stay} pinned />}</div>}
          {/* A crew in the making: "Next step: pick a place" (CLAUDE.md "I'm in → Crew in the making"). */}
          {thread.type === "crew" && thread.groupId && <div className="pointer-events-auto w-full"><CrewPlaceCard groupId={thread.groupId} /></div>}
          {requestBar}
        </>
      }
      // Your Simpulo chat is read-only (notices only).
      composer={isSimpuloThread(thread) ? undefined : lockedLine !== null ? (lockedLine ? <p data-request-locked className={cn("mx-auto w-fit rounded-full px-5 py-3 text-center text-body text-muted", !embedded && "glass-float")}>{lockedLine}</p> : undefined) : <Composer threadId={thread.id} placeholder={thread.type === "house" || thread.type === "owner" || thread.type === "crew" ? t("composerCrew") : t("composerDirect", { name: otherName ?? "" })} replyTo={replyTo} onCancelReply={() => setReplyTo(null)} capsule={embedded} />}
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

/**
 * The composer from 744px (CLAUDE.md "Messages – Eingabe-Kapsel wie Tab-Bar"): ONE capsule exactly as wide, high, round and glassy as the tab
 * bar, 12px above it on the same axis (the window's middle) – measured from the tab bar (useTabBarGeometry). It grows upwards; the room under
 * it is the chat's ground, the messages fade out softly (80px) above it. Its wrapper's height is what the messages keep clear of.
 */
function ComposerCapsule({ ref, children }: { ref: React.Ref<HTMLDivElement>; children: ReactNode }) {
  const geo = useTabBarGeometry();
  const capRef = useRef<HTMLDivElement>(null);
  const [capH, setCapH] = useState(44);
  useLayoutEffect(() => {
    const el = capRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setCapH(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const bottom = (geo?.bottom ?? 4) + 12;
  // No fade and no ground under it any more (CLAUDE.md "Messages – Chat scrollt hinter die Kapseln"): the messages run on to the window's foot,
  // blurred behind the composer and the tab bar (both glass). The wrapper is only a measure – its height is what the last message keeps clear
  // of (tab bar + composer + the gaps). The capsule fully round on one line, 24px corners once it grows.
  return (
    <div ref={ref} data-composer-bar aria-hidden={false} className="pointer-events-none absolute inset-x-0 bottom-0 z-20" style={{ height: bottom + capH + 12 }}>
      <div
        ref={capRef}
        data-composer-capsule
        className="pointer-events-auto fixed z-30"
        style={{ borderRadius: capH > 48 ? 24 : 22, ...(geo ? { left: geo.left, width: geo.width, bottom } : { left: "50%", width: "min(560px, calc(100% - 32px))", bottom, translate: "-50% 0" }) }}
      >
        {children}
      </div>
    </div>
  );
}
