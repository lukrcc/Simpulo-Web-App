"use client";

import { SUPPORT_SENDER } from "@/lib/support/conversation";

import { ChatActionCard } from "./ChatActionCard";
import { ArrowDown, ArrowUp } from "lucide-react";
import { useTranslations } from "next-intl";
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ReportSheet } from "@/components/safety/ReportSheet";
import { PhotoLightbox } from "@/components/stay/PhotoLightbox";
import { Avatar } from "@/components/ui/Avatar";
import { useMessageText } from "@/i18n/events";
import { findUser, isBlocked, useStore } from "@/lib/store";
import type { Message, Thread } from "@/lib/types";
import { arcCardMessages, useArc } from "@/lib/arc";
import { useChosenReveal } from "@/components/stay/ArcGoodbye";
import { ArcChatCard } from "./ArcChatCard";
import { DayDivider, SystemLine } from "./ChatCards";
import { BOTTOM_THRESHOLD, buildRows, offsetIn } from "./chatUtils";
import type { ReplyDraft } from "./Composer";
import { BlockedMessageRow, MessageBubble, quoteText } from "./MessageBubble";
import { cn } from "@/lib/utils";

/** The scroll arrows: 40px round glass. */
const ARROW = "flex h-10 items-center justify-center rounded-full bg-(--glass-float-bg) text-ink shadow-(--glass-float-shadow) backdrop-blur-[20px] transition-transform duration-150 hover:scale-105";

/** The chat's order (config/messenger.ts composerPosition 'top'): the newest message first, right under the input line. Set by ThreadFrame. */
export const NewestFirstContext = createContext(false);

interface MessageListProps {
  thread: Thread;
  /** Shown when the chat has no messages yet */
  emptyText: string;
  onReply: (draft: ReplyDraft) => void;
  /** App card after the last message (e.g. "Do it again?" once the House is over) */
  footer?: ReactNode;
}

/**
 * The scrolling message pane: day dividers, same-sender groups, the "New messages" divider (opens scrolled there),
 * auto-scroll at the bottom, a "↓ New messages" pill when scrolled up, and the typing indicator.
 */
export function MessageList({ thread, emptyText, onReply, footer }: MessageListProps) {
  const t = useTranslations("messages.thread");
  const messageText = useMessageText();
  const store = useStore();
  const newestFirst = useContext(NewestFirstContext);
  const { toggleReaction } = store;
  const me = store.currentUserId;
  const paneRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const unreadRef = useRef<HTMLDivElement>(null);
  const atBottomRef = useRef(true);
  const countRef = useRef(thread.messages.length);
  const [showPill, setShowPill] = useState(false);
  // "↓ n new" (CLAUDE.md "Messages Desktop als App-Layout"): others' unread messages not seen yet – the ones unread at opening and the ones
  // arriving while you're scrolled up; each leaves the list once it's been in view. A click jumps to the first.
  const [readMark] = useState(() => store.lastReadAt[thread.id] ?? null);
  /** The newest message's time when you were last at the end – what came after it is new to you. */
  const [endMark, setEndMark] = useState<string | null>(null);
  const [seen, setSeen] = useState<ReadonlySet<string>>(() => new Set());
  /** Unseen messages above the view (scrolled past upwards) – the rest are below. */
  const [above, setAbove] = useState<ReadonlySet<string>>(() => new Set());
  /** Not at the newest message: the ↓ button shows (CLAUDE.md "Messages – Scroll-Pfeile"). */
  const [awayFromEnd, setAwayFromEnd] = useState(false);
  // Unread when it opened (after your read mark) – or arrived later, after you were last at the end.
  const [openedAt] = useState(() => thread.messages.at(-1)?.createdAt ?? "");
  const later = [openedAt, endMark ?? ""].sort().at(-1) ?? "";
  const isNew = (at: string) => (readMark !== null && at > readMark && at <= openedAt) || at > later;
  const unseen = newestFirst ? [] : thread.messages.filter((m) => isNew(m.createdAt) && m.senderId !== me && m.senderId !== "system" && !seen.has(m.id)).map((m) => m.id);
  const unseenKey = unseen.join(",");
  const unseenAbove = unseen.filter((id) => above.has(id));
  const unseenBelow = unseen.length - unseenAbove.length;
  const [activeId, setActiveId] = useState<string | null>(null);
  const [pickerId, setPickerId] = useState<string | null>(null);
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const [lightbox, setLightbox] = useState<{ photos: string[]; index: number } | null>(null);
  const [reporting, setReporting] = useState<Message | null>(null);
  /** Blocked users' messages the viewer tapped open */
  const [shownIds, setShownIds] = useState<ReadonlySet<string>>(() => new Set());

  // Captured once, before the thread gets marked read: the first message from someone else after the read mark.
  const [firstUnreadId] = useState(() => {
    // Newest first: no "New messages" divider – what's new is at the top anyway.
    if (newestFirst) return null;
    const readAt = store.lastReadAt[thread.id];
    if (!readAt) return null;
    return thread.messages.find((m) => m.createdAt > readAt && m.senderId !== me)?.id ?? null;
  });

  // The House chat: the arc's Simpulo cards that are due (lib/arc.ts – never stored), merged in by time.
  const house = thread.type === "house" ? (store.stays.find((s) => s.id === thread.houseId) ?? null) : null;
  const arc = useArc(house);
  // Mutual "with you again" become Your people at the reveal – also when only the chat is open.
  useChosenReveal(house);
  const messages = useMemo(
    () => (house && arc && arc.cards.length ? [...thread.messages, ...arcCardMessages(house, thread.id, arc.cards)].toSorted((a, b) => a.createdAt.localeCompare(b.createdAt)) : thread.messages),
    [thread.messages, thread.id, house, arc],
  );
  // Newest first: the rows built from the reversed list – a day's divider above its newest message, a group's name on its newest one.
  const rows = useMemo(() => buildRows(newestFirst ? messages.toReversed() : messages, firstUnreadId), [messages, firstUnreadId, newestFirst]);
  const byId = useMemo(() => new Map(thread.messages.map((m) => [m.id, m])), [thread.messages]);
  const typingId = store.typing[thread.id];
  const typingUser = typingId && !isBlocked(store, typingId) ? findUser(store, typingId) : undefined;

  // "The end": where the newest message is – the bottom as usual, the top when the newest comes first.
  const scrollToBottom = useCallback((smooth: boolean) => {
    const pane = paneRef.current;
    if (pane) pane.scrollTo({ top: newestFirst ? 0 : pane.scrollHeight, behavior: smooth ? "smooth" : "auto" });
    setShowPill(false);
  }, [newestFirst]);

  // Opens at the "New messages" divider, otherwise at the bottom. Phones: always at the newest message (the divider stays in the list).
  useLayoutEffect(() => {
    const pane = paneRef.current;
    if (!pane) return;
    if (newestFirst) {
      pane.scrollTop = 0;
      atBottomRef.current = true;
      return;
    }
    // Opens at the newest message, at the bottom (CLAUDE.md "Messages: Kopf oben, Schreibleiste unten"); the divider stays in the list.
    {
      pane.scrollTop = pane.scrollHeight;
      // The room for the head and the field (--chat-top/--chat-bottom) is measured right after this, and the first scroll event would then
      // find the pane "not at the end": settle at the end over the next two frames (not cancelled – React's dev double effect would lose it).
      const settle = () => {
        pane.scrollTop = pane.scrollHeight;
        atBottomRef.current = true;
      };
      requestAnimationFrame(() => {
        settle();
        requestAnimationFrame(settle);
      });
    }
    atBottomRef.current = pane.scrollHeight - pane.scrollTop - pane.clientHeight < BOTTOM_THRESHOLD;
  }, [newestFirst]);

  // New messages: follow them when at the bottom (or when they're ours), otherwise offer the pill.
  const count = thread.messages.length;
  const lastFromMe = thread.messages.at(-1)?.senderId === me;
  useLayoutEffect(() => {
    if (count <= countRef.current) {
      countRef.current = count;
      return;
    }
    countRef.current = count;
    if (lastFromMe || atBottomRef.current) scrollToBottom(true);
    else setShowPill(true);
  }, [count, lastFromMe, scrollToBottom]);

  // Each unseen message leaves the list once it has been in view (above the floating composer).
  useEffect(() => {
    const pane = paneRef.current;
    if (!pane || !unseenKey) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const inView = entries.filter((e) => e.isIntersecting).map((e) => e.target.id.slice(4));
        if (inView.length) setSeen((ids) => new Set([...ids, ...inView]));
        // Out of view: above (scrolled past) or below the visible part.
        const up = entries.filter((e) => !e.isIntersecting && e.rootBounds && e.boundingClientRect.bottom <= e.rootBounds.top).map((e) => e.target.id.slice(4));
        const down = entries.filter((e) => !e.isIntersecting && !(e.rootBounds && e.boundingClientRect.bottom <= e.rootBounds.top)).map((e) => e.target.id.slice(4));
        if (up.length || down.length) setAbove((ids) => new Set([...[...ids].filter((id) => !down.includes(id)), ...up]));
      },
      { root: pane, rootMargin: "0px 0px -140px 0px", threshold: 0.5 },
    );
    for (const id of unseenKey.split(",")) {
      const el = document.getElementById(`msg-${id}`);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [unseenKey]);

  // The composer growing, or the head's height arriving: whoever was at the end stays there.
  useEffect(() => {
    const inner = innerRef.current;
    if (!inner) return;
    const observer = new ResizeObserver(() => {
      if (atBottomRef.current) scrollToBottom(false);
    });
    observer.observe(inner);
    // The pane itself getting lower (the phone's keyboard opening) and its content box taking the room for the head and the field
    // (--chat-top/--chat-bottom arrive after the first layout): the newest message stays in view.
    const pane = paneRef.current;
    if (pane) {
      observer.observe(pane);
      for (const child of Array.from(pane.children)) observer.observe(child);
    }
    return () => observer.disconnect();
  }, [scrollToBottom]);

  // The typing line appearing at the bottom stays in view.
  const typing = typingUser !== undefined;
  useEffect(() => {
    if (typing && atBottomRef.current) scrollToBottom(true);
  }, [typing, scrollToBottom]);

  function onScroll() {
    const pane = paneRef.current;
    if (!pane) return;
    atBottomRef.current = newestFirst ? pane.scrollTop < BOTTOM_THRESHOLD : pane.scrollHeight - pane.scrollTop - pane.clientHeight < BOTTOM_THRESHOLD;
    if (awayFromEnd === atBottomRef.current) setAwayFromEnd(!atBottomRef.current);
    if (atBottomRef.current) {
      setShowPill(false);
      const newest = thread.messages.at(-1)?.createdAt ?? null;
      if (newest !== endMark) setEndMark(newest);
    }
  }

  const jumpTo = useCallback((messageId: string) => {
    const pane = paneRef.current;
    const el = document.getElementById(`msg-${messageId}`);
    if (!pane || !el) return;
    pane.scrollTo({ top: offsetIn(pane, el) - pane.clientHeight / 3, behavior: "smooth" });
    setHighlightId(messageId);
  }, []);

  useEffect(() => {
    if (!highlightId) return;
    const timer = setTimeout(() => setHighlightId(null), 1600);
    return () => clearTimeout(timer);
  }, [highlightId]);

  const closePicker = useCallback(() => setPickerId(null), []);
  // Read (✓✓): someone other than you wrote after it – the mock has no receipts of its own.
  // The read state only at your last own message.
  const lastOwnId = thread.messages.findLast((m) => m.senderId === me)?.id ?? null;
  const lastOtherAt = thread.messages.filter((m) => m.senderId !== me && m.senderId !== "system").reduce<string | null>((latest, m) => (latest === null || m.createdAt > latest ? m.createdAt : latest), null);

  function reply(message: Message) {
    const author = findUser(store, message.senderId);
    onReply({ id: message.id, name: author?.name.split(" ")[0] ?? t("unknown"), text: quoteText(message, messageText(message), t) });
    setActiveId(null);
  }

  const typingLine = typingUser && (
    <div className={cn("flex items-center gap-2", newestFirst ? "mb-3" : "mt-3")} aria-live="polite">
      <Avatar user={typingUser} size="sm" />
      <div className="flex items-center gap-2 rounded-[20px] bg-(--select-bg) px-3.5 py-2 shadow-(--shadow-xs)">
        <span className="flex gap-1" aria-hidden>
          {[0, 150, 300].map((delay) => (
            <span key={delay} className="size-1.5 animate-bounce rounded-full bg-muted" style={{ animationDelay: `${delay}ms` }} />
          ))}
        </span>
        <span className="text-small text-muted">{t("typing", { name: typingUser.name.split(" ")[0] })}</span>
      </div>
    </div>
  );

  return (
    <div className="relative min-h-0 flex-1">
      <div ref={paneRef} onScroll={onScroll} data-scroll-from-end className="scroll-pane h-full overflow-y-auto overscroll-contain">
        {/* Under the glass head and over the floating composer: the messages keep clear of them when at either end. */}
        <div ref={innerRef} data-message-list-inner className="mx-auto max-w-[760px] px-4 pb-[calc(var(--chat-bottom,0px)+var(--chat-edge-step,0px)+16px)] [&>:first-child]:mt-0 [&>:last-child]:mb-0 pt-[calc(var(--chat-top,0px)+16px)]">
        {count === 0 && !footer && <p className="py-16 text-center text-small text-muted">{emptyText}</p>}
        {newestFirst && footer}
        {newestFirst && typingLine}
        {rows.map((row) => {
          if (row.kind === "day") return <DayDivider key={row.key} day={row.day} />;
          if (row.kind === "unread")
            return (
              // A small capsule in the middle, the words in the accent colour on a light surface – no lines.
              <div key={row.key} ref={unreadRef} data-new-messages className="my-(--msg-gap-divider) flex justify-center">
                <span className="rounded-full bg-(--chat-row-on) px-3 py-1 text-small font-semibold text-ink">{t("newMessages")}</span>
              </div>
            );
          if (row.kind === "line") return <SystemLine key={row.key} message={row.message} />;
          if (row.kind === "arc")
            return house && arc ? (
              <div key={row.key} id={`msg-${row.message.id}`}>
                <ArcChatCard stay={house} stepId={row.message.arcStep!} at={Date.parse(row.message.createdAt)} now={arc.now} />
              </div>
            ) : null;

          const { message } = row;
          const original = message.replyToId ? byId.get(message.replyToId) : undefined;
          // An action card (CLAUDE.md "Chat-Karten"): its own white card; a counter-proposal sits under its original, not in the flow.
          if (message.card) {
            if (message.card.kind === "place" && message.card.parentId) return null;
            return (
              <div key={row.key} id={`msg-${message.id}`}>
                <ChatActionCard thread={thread} message={message} mine={message.senderId === me} />
              </div>
            );
          }
          const fromOther = message.senderId !== me && message.senderId !== "system";
          if (fromOther && isBlocked(store, message.senderId) && !shownIds.has(message.id))
            return <BlockedMessageRow key={row.key} first={row.first} onShow={() => setShownIds((ids) => new Set(ids).add(message.id))} />;
          return (
            <MessageBubble
              key={row.key}
              message={message}
              author={findUser(store, message.senderId)}
              simpulo={message.senderId === SUPPORT_SENDER}
              mine={message.senderId === me}
              first={row.first}
              last={row.last}
              showName={(thread.type === "house" || thread.type === "crew") && message.senderId !== me}
              read={message.senderId === me && lastOtherAt !== null && message.createdAt <= lastOtherAt}
              showRead={message.id === lastOwnId}
              replyTo={
                original && {
                  message: original,
                  author: findUser(store, original.senderId),
                  // A quote must not reveal what a blocked user wrote.
                  blocked: original.senderId !== "system" && isBlocked(store, original.senderId),
                }
              }
              active={activeId === message.id}
              picking={pickerId === message.id}
              highlighted={highlightId === message.id}
              onToggleActive={() => setActiveId((id) => (id === message.id ? null : message.id))}
              onTogglePicker={pickerId === message.id ? closePicker : () => setPickerId(message.id)}
              onReply={() => reply(message)}
              onReact={(emoji) => {
                toggleReaction(thread.id, message.id, emoji);
                setPickerId(null);
                setActiveId(null);
              }}
              onReport={
                fromOther
                  ? () => {
                      setReporting(message);
                      setActiveId(null);
                    }
                  : undefined
              }
              onJumpTo={jumpTo}
              onOpenPhotos={(photos, index) => setLightbox({ photos, index })}
            />
          );
        })}

        {!newestFirst && typingLine}
        {!newestFirst && footer}
        </div>
      </div>
      {/* The scroll arrows (CLAUDE.md "Messages – Scroll-Pfeil mittig"): horizontally centred in the chat area. ↓ 16px above the field –
          without new messages a 40px round glass button, with new ones a glass pill "↓ n new"; ↑ "n new" at the same centre, right under
          the head (only with unread messages above the view, a click jumps to the first). */}
      {!newestFirst ? (
        <>
          {unseenAbove.length > 0 && (
            <div data-scroll-arrow-up className="pointer-events-none absolute inset-x-0 z-20 flex justify-center top-[calc(var(--chat-top,0px)+16px)]">
              <button type="button" onClick={() => jumpTo(unseenAbove[0])} className={cn(ARROW, "pointer-events-auto gap-1.5 px-3.5 text-small font-semibold")}>
                <ArrowUp aria-hidden className="size-4" />
                {t("newCount", { count: unseenAbove.length })}
              </button>
            </div>
          )}
          {awayFromEnd && (
            <div data-scroll-arrow-down className="pointer-events-none absolute inset-x-0 z-20 flex justify-center bottom-[calc(var(--chat-bottom,0px)+16px)]">
              {unseenBelow > 0 ? (
                <button type="button" onClick={() => scrollToBottom(true)} className={cn(ARROW, "pointer-events-auto gap-1.5 px-3.5 text-small font-semibold tabular-nums")}>
                  <ArrowDown aria-hidden className="size-4" />
                  {t("newCount", { count: unseenBelow })}
                </button>
              ) : (
                <button type="button" onClick={() => scrollToBottom(true)} aria-label={t("toNewest")} data-no-tooltip className={cn(ARROW, "pointer-events-auto w-10")}>
                  <ArrowDown aria-hidden className="size-4" />
                </button>
              )}
            </div>
          )}
        </>
      ) : (
        showPill && (
          <button type="button" onClick={() => scrollToBottom(true)} className="absolute left-1/2 top-4 z-20 flex -translate-x-1/2 items-center gap-1.5 glass-panel rounded-full! px-4 py-2 text-small font-semibold text-ink">
            <ArrowUp className="size-3.5" />
            {t("newMessages")}
          </button>
        )
      )}

      <ReportSheet
        open={reporting !== null}
        onClose={() => setReporting(null)}
        target={{ kind: "message", id: reporting?.id ?? "" }}
        subjectId={reporting?.senderId}
        name={reporting ? findUser(store, reporting.senderId)?.name.split(" ")[0] : undefined}
      />

      <PhotoLightbox
        photos={lightbox?.photos ?? []}
        index={lightbox?.index ?? null}
        onIndexChange={(index) => setLightbox((l) => l && { ...l, index })}
        onClose={() => setLightbox(null)}
        alt={t("photoAlt")}
      />
    </div>
  );
}
