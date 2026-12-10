"use client";

import { messagesBase, useMessagesScope } from "@/lib/messagesScope";
import { useReloadOnReturn } from "@/lib/useReloadOnReturn";
import { ChevronRight, LifeBuoy, MessageCircle, Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { RequireLogin } from "@/components/auth/RequireLogin";
import { MasterDetail } from "@/components/layout/MasterDetail";
import { Button } from "@/components/ui/ActionButton";
import { EmptyState } from "@/components/ui/EmptyState";
import { useChatColor } from "@/lib/chatColors";
import { Img } from "@/components/ui/Img";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { ThreadPanel } from "@/components/views/ThreadView";
import { useMessageText } from "@/i18n/events";
import { useFormat } from "@/i18n/format";
import { crewInOf, findUser, isBlocked, isThreadUnread, lastMessageAtOf, useStore } from "@/lib/store";
import type { Message, Thread, User } from "@/lib/types";
import { useSupportThread } from "@/lib/support/conversation";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { MEDIA } from "@/config/breakpoints";
import { DIRECT_MESSAGE_POLICY } from "@/config/policies";
import { shortNameOf } from "@/lib/shortName";
import { messageRequestOf } from "@/lib/messageRequest";
import { cn, housePhotos } from "@/lib/utils";
import { LIST_DEFAULT_W, LIST_FOLD_W, LIST_MIN_W, clampListWidth, setListWidth, useListWidth } from "@/lib/messengerLayout";

interface ThreadRow {
  thread: Thread;
  title: string;
  /** House chats: "Dec 2–16 · 2 of 4 in"; questions: "About {shortName}" – searchable too */
  subtitle?: string;
  /** House chats: "Dec 2–16" – the strip's tooltip */
  dates?: string;
  /** Questions: the other person, in a circle */
  avatar?: User;
  /** House chats: the cover in a rounded square; questions: the House's small badge on the face */
  cover?: string;
  /** Houses: the House is over. Questions: no new message for DIRECT_MESSAGE_POLICY.archiveAfterDays, or the House is over. */
  past: boolean;
  /** Simpulo Support: its mark in a circle instead of a photo */
  support?: boolean;
}

/** /messages and, from 744px, /messages/[id] (CLAUDE.md "Zurück-Navigation einheitlich"): every open chat has its own URL, so the browser's
 *  back goes to the chat before. `selected`: the chat of /messages/[id]. */
export function InboxList({ selected }: { selected?: string } = {}) {
  const t = useTranslations("messages.inbox");
  return (
    <RequireLogin title={t("loginTitle")} description={t("loginDescription")}>
      <InboxContent selected={selected} />
    </RequireLogin>
  );
}

/** By the chat's lastMessageAt (lib/store.tsx), the newest first. */
const newestFirst = (a: ThreadRow, b: ThreadRow) => (lastMessageAtOf(b.thread) ?? "").localeCompare(lastMessageAtOf(a.thread) ?? "");

const DAY_MS = 86_400_000;
/**
 * /messages – ONE list of every chat (the crews' House chats and the questions – direct chats, each about one House, DIRECT_MESSAGE_POLICY),
 * newest message first; "Past" folded at the end. On top a capsule group "All · Unread {n}" (the count an orange circle, only there). The
 * search only with more than 15 chats, behind a magnifier.
 */
function InboxContent({ selected }: { selected?: string }) {
  // The installed app coming back to the front: read again (no pull-to-refresh there).
  useReloadOnReturn();
  const t = useTranslations("messages.inbox");
  const store = useStore();
  const me = store.currentUserId;
  // List and chat side by side from 744px (Tablet and Desktop); phones: the list, a chat opens as its own page.
  const isDesktop = useMediaQuery(MEDIA.tabletUp);
  const params = useSearchParams();
  const legacyId = params.get("id");
  const selectedId = selected ?? legacyId;
  // Old links (/messages?id=…) move to the chat's own URL.
  const router = useRouter();
  useEffect(() => {
    if (!selected && legacyId) router.replace(`/messages/${legacyId}`);
  }, [selected, legacyId, router]);
  const f = useFormat();
  const [query, setQuery] = useState("");
  const [pastOpen, setPastOpen] = useState(false);
  const [now] = useState(() => Date.now());
  const today = new Date(now).toISOString().slice(0, 10);

  // Simpulo's own "updates" chat isn't listed: what it says is under Your houses › Activity. The Owner view lists only the owner chats, the
  // travel view never them (CLAUDE.md "Owner view – Messages").
  const scope = useMessagesScope();
  const mine = store.threads.filter((t) => me !== null && t.type !== "updates" && t.participantIds.includes(me) && (scope === "owner") === (t.type === "owner"));

  const rows: ThreadRow[] = mine.flatMap((thread): ThreadRow[] => {
    // An owner chat: the House's name, the place under it, the place's photo.
    if (thread.type === "owner") {
      const request = store.placeRequests.find((r) => r.id === thread.placeRequestId);
      const place = store.places.find((p) => p.id === thread.placeId);
      if (!request || !place) return [];
      return [{ thread, title: request.houseTitle, subtitle: place.name, cover: place.photos[0], past: request.to < today }];
    }
    const stay = store.stays.find((s) => s.id === thread.houseId);
    // A direct chat between two people, about no House (CLAUDE.md "Direktnachrichten"): the person, "Lived with" or "Friend" under the name.
    if (!stay) {
      if (thread.type !== "direct") return [];
      const person = findUser(store, thread.participantIds.find((id) => id !== me) ?? "");
      if (!person || isBlocked(store, person.id)) return [];
      const req = messageRequestOf(store, thread);
      if (req?.state === "declined" && req.toId === me) return [];
      const friend = Boolean(me && findUser(store, me)?.friendIds?.includes(person.id));
      const last = thread.messages.at(-1)?.createdAt;
      const quiet = last !== undefined && now - Date.parse(last) > DIRECT_MESSAGE_POLICY.archiveAfterDays * DAY_MS;
      return [{ thread, title: person.name.split(" ")[0], subtitle: req ? t("messageRequest") : friend ? t("friend") : t("livedWithLine"), avatar: person, past: quiet }];
    }
    const over = stay.endDate !== "" && stay.endDate < today;
    const cover = housePhotos(stay, findUser(store, stay.hostId))[0];
    if (thread.type === "house") {
      return [{ thread, title: stay.title, cover, dates: f.shortRange(stay.startDate, stay.endDate), subtitle: t("houseLine", { dates: f.shortRange(stay.startDate, stay.endDate), filled: crewInOf(store, stay), total: stay.spotsTotal }), past: over }];
    }
    const other = findUser(store, thread.participantIds.find((id) => id !== me) ?? "");
    // Blocked: the chat is gone (crew chats stay – their messages collapse instead).
    if (other && isBlocked(store, other.id)) return [];
    // A message request I declined is gone from my list (lib/messageRequest.ts).
    const request = messageRequestOf(store, thread);
    if (request?.state === "declined" && request.toId === me) return [];
    const last = thread.messages.at(-1)?.createdAt;
    const quiet = last !== undefined && now - Date.parse(last) > DIRECT_MESSAGE_POLICY.archiveAfterDays * DAY_MS;
    return [{ thread, title: other?.name.split(" ")[0] ?? t("unknown"), subtitle: t("about", { name: shortNameOf(stay) }), avatar: other, cover, past: over || quiet }];
  });

  // Simpulo Support: the person's requests and ideas with the answers – one row, there once something was sent (lib/support/conversation.ts).
  const { thread: supportThread } = useSupportThread();
  const tSupport = useTranslations("help.conversation");
  if (supportThread) rows.push({ thread: supportThread, title: tSupport("title"), support: true, past: false });


  // The search lives in the window ("Search" in the bar; phones: the magnifier with many chats).
  const q = query.trim().toLowerCase();
  const matches = (row: ThreadRow) => !q || row.title.toLowerCase().includes(q) || (row.subtitle?.toLowerCase().includes(q) ?? false);
  const inTab = rows.filter(matches);
  const current = inTab.filter((r) => !r.past).toSorted(newestFirst);
  const past = inTab.filter((r) => r.past).toSorted(newestFirst);
  const ordered = [...current, ...past];

  // ?id= wins (deep links, refresh) – also a chat not in this list (a crew opening the owner chat from its House's info); otherwise the first row.
  const opens = (id: string | null) => Boolean(id) && (rows.some((r) => r.thread.id === id) || store.threads.some((t) => t.id === id && me !== null && t.participantIds.includes(me)));
  const activeId = opens(selectedId) ? selectedId : (ordered[0]?.thread.id ?? null);

  const list = (items: ThreadRow[]) => (
    <ul className="flex flex-col">
      {items.map((row) => (
        <li key={row.thread.id}>
          <ThreadRowLink row={row} active={isDesktop && row.thread.id === activeId} />
        </li>
      ))}
    </ul>
  );
  // Folded, unless searching or one of its chats is the open one.
  const showPast = pastOpen || q !== "" || past.some((r) => r.thread.id === activeId);

  const chats =
    rows.length === 0 ? (
      <EmptyState
        icon={MessageCircle}
        title={t("emptyTitle")}
        description={t("emptyDescription")}
        action={
          scope === "owner" ? undefined : (
            <Button href="/" variant="secondary">
              {t("explore")}
            </Button>
          )
        }
      />
    ) : (
      <>
        {current.length > 0 && <div className="mt-4 md:mt-0">{list(current)}</div>}
        {current.length === 0 && past.length === 0 && q === "" && <p className="mt-6 text-small text-muted">{t("housesEmpty")}</p>}
        {past.length > 0 && (
          <section className="mt-5">
            <button type="button" onClick={() => setPastOpen((open) => !open)} aria-expanded={showPast} className="flex min-h-8 items-center gap-1 px-3 text-small text-muted hover:text-ink">
              <ChevronRight className={cn("size-4 transition-transform duration-200 motion-reduce:transition-none", showPast && "rotate-90")} aria-hidden />
              {t("past")}
            </button>
            {showPast && <div className="mt-1">{list(past)}</div>}
          </section>
        )}
        {ordered.length === 0 && q !== "" && <p className="mt-8 text-center text-small text-muted">{t("noMatch", { query: query.trim() })}</p>}
      </>
    );

  // From 744px (CLAUDE.md "Messages als Seitenleiste + Chat"): left the sidebar (340px – the search on top, the list under it, scrolling on
  // its own), right the chat. With no chat chosen, the one with the newest activity opens. The header bar is the same as on every page.
  const newest = rows.filter((r) => !r.past).toSorted(newestFirst)[0] ?? ordered[0];
  const deskActive = opens(selectedId) ? selectedId : (newest?.thread.id ?? null);
  // The open chat's colour tints the chat area.
  const [chatColor] = useChatColor(me, deskActive);
  const searchRef = useRef<HTMLInputElement>(null);
  // CLAUDE.md "Messages Desktop als App-Layout": from 744px no page header (html[data-app-layout], globals.css) – list and chat reach the
  // window's top; the tab bar centres over the chat area (--msg-left, and --msg-right while the info column is open – ThreadView).
  // The list's width (CLAUDE.md "Messages – Titel-Kapsel, ziehbare Trennlinie"): dragged at the line, 0 = folded; the default in the first
  // render, the saved width after the mount. The tab bar centres over the chat area (--msg-left).
  const savedWidth = useListWidth();
  const [dragWidth, setDragWidth] = useState<number | null>(null);
  const listW = dragWidth ?? savedWidth;
  const folded = listW === 0;
  useEffect(() => {
    if (!isDesktop) return;
    const root = document.documentElement;
    root.dataset.appLayout = "messages";
    root.style.setProperty("--msg-left", `${listW}px`);
    return () => {
      delete root.dataset.appLayout;
      root.style.removeProperty("--msg-left");
    };
  }, [isDesktop, listW]);
  useEffect(() => {
    if (!isDesktop) return;
    // ⌘K / Ctrl+K: into the list's search (a folded list opens at its default width).
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (folded) setListWidth(LIST_DEFAULT_W);
        requestAnimationFrame(() => searchRef.current?.focus());
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isDesktop, folded]);
  const paneRef = useRef<HTMLDivElement>(null);
  // Dragging the line: the width follows the pointer (min 240px); narrower than 160px folds the list; stored once on release.
  const startDrag = (e: React.PointerEvent<HTMLElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const left = paneRef.current?.getBoundingClientRect().left ?? 0;
    const target = e.currentTarget;
    target.setPointerCapture(e.pointerId);
    let last = listW;
    const widthAt = (x: number) => (x - left < LIST_FOLD_W ? 0 : clampListWidth(Math.max(LIST_MIN_W, x - left)));
    const move = (ev: PointerEvent) => {
      last = widthAt(ev.clientX);
      setDragWidth(last);
    };
    const up = () => {
      target.removeEventListener("pointermove", move);
      target.removeEventListener("pointerup", up);
      target.removeEventListener("pointercancel", up);
      document.documentElement.style.removeProperty("cursor");
      setListWidth(last);
      setDragWidth(null);
    };
    document.documentElement.style.cursor = "col-resize";
    target.addEventListener("pointermove", move);
    target.addEventListener("pointerup", up);
    target.addEventListener("pointercancel", up);
  };
  const onKeyResize = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowLeft") setListWidth(listW - 24 < LIST_FOLD_W ? 0 : listW - 24);
    else if (e.key === "ArrowRight") setListWidth(folded ? LIST_MIN_W : listW + 24);
    else return;
    e.preventDefault();
  };
  const handle = (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={t("resizeList")}
      aria-valuenow={listW}
      aria-valuemin={0}
      aria-valuemax={560}
      tabIndex={0}
      data-tap="none"
      onPointerDown={startDrag}
      onDoubleClick={() => setListWidth(LIST_DEFAULT_W)}
      onKeyDown={onKeyResize}
      className={cn(
        "group/handle absolute inset-y-0 z-30 flex w-3 cursor-col-resize touch-none justify-center outline-none",
        folded ? "left-0" : "-translate-x-1/2",
      )}
      style={folded ? undefined : { left: listW }}
    >
      {/* The line itself; on hover, focus or while dragging the grip shows (a darker line and a small pill). */}
      <span aria-hidden className={cn("h-full w-px bg-line transition-colors duration-150 group-hover/handle:bg-ink/25 group-focus-visible/handle:bg-ink/40", dragWidth !== null && "bg-ink/40", folded && "bg-transparent")} />
      <span aria-hidden className={cn("absolute top-1/2 h-10 w-1.5 -translate-y-1/2 rounded-full bg-ink/30 opacity-0 transition-opacity duration-150 group-hover/handle:opacity-100 group-focus-visible/handle:opacity-100", (dragWidth !== null || folded) && "opacity-100")} />
    </div>
  );

  return (
    <>
      {/* Phones: the list alone; a chat opens as its own page, full screen with the back arrow (/messages/[id]). */}
      <div className="md:hidden">
        <MasterDetail title={t("title")} fullHeight list={<div className="[--bleed-l:var(--page-margin)] [--bleed-r:var(--page-margin)]">{chats}</div>} detail={null} />
      </div>
      <div ref={paneRef} data-messenger data-app-pane="desktop" data-chat-color={chatColor} data-list-folded={folded ? "" : undefined} className="relative hidden h-[calc(100dvh-var(--header-h)-var(--band-h))] min-h-0 md:flex">
        <aside aria-label={t("title")} data-chat-sidebar className={cn("shrink-0 flex-col", folded ? "hidden" : "flex")} style={{ width: listW }}>
          {/* The search on top of the list, as high as the chat's head (64px). */}
          <div className="flex h-16 shrink-0 items-center gap-2 px-3">
            <label className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-full bg-(--fill) px-4 transition-shadow focus-within:shadow-[0_0_0_1.5px_var(--text)]">
              <Search className="size-4 shrink-0 text-muted" aria-hidden />
              <input ref={searchRef} type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("searchPlaceholder")} aria-label={t("searchLabel")} className="min-w-0 flex-1 bg-transparent text-body outline-none placeholder:text-muted" />
            </label>
          </div>
          {/* The list scrolls on its own; it ends above the tab bar. */}
          <div className="scroll-pane min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[calc(var(--tabbar-safe)+8px)] pt-2 [--bleed-l:0px] [--bleed-r:0px]">{chats}</div>
        </aside>
        {/* The line between list and chat: drag to resize, double-click for the default, a narrow grip at the edge when folded. */}
        {handle}
        {/* Mounted from 744px only: on phones it would mark the chat as read without anyone seeing it. */}
        <div className="min-h-0 min-w-0 flex-1">{isDesktop && deskActive && <ThreadPanel threadId={deskActive} />}</div>
      </div>
    </>
  );
}

/** A row's last message as a preview line, its time (today) or day, and whether it's unread – shared by the full list and the narrow rail. */
function useRowInfo(thread: Thread) {
  const t = useTranslations("messages.inbox");
  const f = useFormat();
  const messageText = useMessageText();
  const store = useStore();

  /** Photos and files get a hint instead of an empty preview; event lines are translated. */
  function previewText(message: Message): string {
    const text = messageText(message);
    const images = message.attachments?.filter((a) => a.kind === "image").length ?? 0;
    const file = message.attachments?.find((a) => a.kind === "file");
    if (images > 0) return text ? `📷 ${text}` : t("photos", { count: images });
    if (!text && message.attachments?.length) return t("photos", { count: 1 });
    if (file) return text ? `📎 ${text}` : t("file", { name: file.name ?? t("attachment") });
    return text;
  }
  const tCards = useTranslations("messages.thread.cards");
  const last = thread.messages.at(-1);
  const unread = isThreadUnread(store, thread);
  // A card (rent, poll, shared cost …): "Simpulo: Rent", or "{name}: {title}" when a person made it – never an empty line.
  const cardTitle = (m: Message) => {
    const card = m.card!;
    return card.kind === "poll" ? card.question : card.kind === "cost" || card.kind === "place" ? card.title : tCards(`kind.${card.kind}`);
  };
  // How many came in since you last read (others' messages after lastReadAt) – at least 1 when unread.
  const me = store.currentUserId;
  const readAt = me ? thread.lastReadAt?.[me] : undefined;
  const unreadCount = !unread ? 0 : Math.max(1, thread.messages.filter((m) => m.senderId !== me && (!readAt || m.createdAt > readAt)).length);
  const author = last?.senderId === store.currentUserId ? t("you") : last?.senderId && findUser(store, last.senderId)?.name.split(" ")[0];
  const preview = !last
    ? t("noMessages")
    : last.card
      ? last.senderId === "system" || !author
        ? t("cardPreview", { title: cardTitle(last) })
        : t("cardPreviewBy", { author, title: cardTitle(last) })
    : // App lines (system, payments, lock cards) already name who did it.
      last.senderId === "system" || last.event || !author
      ? previewText(last)
      : t("preview", { author, text: previewText(last) });
  // Today (UTC calendar day, like the formatters): the time; older: the day.
  const time = last && (last.createdAt.slice(0, 10) === new Date().toISOString().slice(0, 10) ? f.time(last.createdAt) : f.day(last.createdAt));
  return { preview, time, unread, unreadCount };
}

/** The row's picture: Simpulo Support's mark, a person in a circle (with the House's badge), or the House in a rounded square – 48px. */
function RowPicture({ row, size = 48, active = false }: { row: ThreadRow; /** 48px in the lists, 40px in the chat strip, 32px in its open capsule */ size?: 32 | 40 | 48; /** The open chat: a 2px ring round the circle (dark: light) */ active?: boolean }) {
  const { avatar, cover } = row;
  const box = cn(size === 32 ? "size-8" : size === 40 ? "size-10" : "size-12", active && "rounded-full ring-2 ring-(--text) ring-offset-2 ring-offset-(--chat-bg)");
  if (row.support)
    return (
      <span className={cn("flex shrink-0 items-center justify-center rounded-full bg-ink text-inverse", box)}>
        <LifeBuoy aria-hidden className="size-5" />
      </span>
    );
  if (avatar)
    return (
      // Questions: the person in a circle 48px, the House as a rounded-square badge 20px at the bottom right (a 2px edge in the list's ground).
      <span className={cn("relative shrink-0", box)}>
        <PersonPhoto src={avatar.photos[0]} alt={avatar.name} size={size} className={cn("bg-line", box)} />
        {cover && (
          // The House's badge: 16px, radius 4, no ring (CLAUDE.md "Messages – Person und House").
          <span className="absolute -bottom-0.5 -right-0.5 block size-4 overflow-hidden rounded-[4px]">
            <Img src={cover} alt="" fill sizes="16px" className="object-cover" />
          </span>
        )}
      </span>
    );
  if (cover)
    return (
      // House chats: the House's photo in a rounded square 48px (radius 12).
      <span className={cn("relative shrink-0 overflow-hidden rounded-full bg-line", box)}>
        <Img src={cover} alt="" fill sizes={`${size}px`} className="object-cover" />
      </span>
    );
  return <span className={cn("shrink-0 rounded-full bg-surface", box)} />;
}

function ThreadRowLink({ row, active }: { row: ThreadRow; active: boolean }) {
  const t = useTranslations("messages.inbox");
  const base = messagesBase(useMessagesScope());
  const { thread, title } = row;
  const { preview, time, unread, unreadCount } = useRowInfo(thread);

  return (
    <Link
      href={`${base}/${thread.id}`}
      scroll={false}
      aria-current={active ? "page" : undefined}
      // Rows inset with radius 16; the chosen one the chat card's surface (light white, dark raised), hover half of it (globals.css
      // [data-messenger] .chat-row; CLAUDE.md "Messages: ruhige Liste").
      className="chat-row -ml-(--bleed-l) -mr-(--bleed-r) block pl-(--bleed-l) pr-(--bleed-r)"
    >
      <span className="flex items-center gap-3 px-3 py-2.5">
        <RowPicture row={row} active={active} />
        {/* Two lines: name left and the time grey right; the last message one line grey, the unread count as a badge beside it
            (CLAUDE.md "Messages als Seitenleiste + Chat": unread = name bold + count). */}
        <span className="block min-w-0 flex-1">
          <span className={cn("block truncate text-body text-ink", unread ? "font-semibold" : "font-normal")}>{title}</span>
          <span className={cn("block truncate text-small", unread ? "text-ink" : "text-muted")}>{preview}</span>
        </span>
        {/* The right column, the same in every row: the time on top, the unread badge under it (its place kept when read). */}
        <span className="flex shrink-0 flex-col items-end gap-1 self-stretch justify-center">
          <span className="text-small tabular-nums text-muted">{time ?? ""}</span>
          <span className="flex h-5 items-center">
            {unread && (
              <span role="img" aria-label={t("unreadCount", { count: unreadCount })} data-unread-badge className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-(--brand-action-fill) px-1.5 text-badge font-semibold tabular-nums text-on-signal">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </span>
        </span>
      </span>
    </Link>
  );
}
