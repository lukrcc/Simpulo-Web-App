"use client";

import { CountBadge } from "@/components/ui/CountBadge";
import { SimpuloO } from "@/components/ui/SuggestedTab";
import { contactsUnlocked, maskContacts } from "@/lib/contactFilter";
import { isSimpuloThread } from "@/lib/store";
import { messagesBase, useMessagesScope } from "@/lib/messagesScope";
import { useReloadOnReturn } from "@/lib/useReloadOnReturn";
import { ChevronRight, MessageCircle, Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode } from "react";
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
import { SUPPORT_THREAD_ID, useSupportThread } from "@/lib/support/conversation";
import { openGetHelp } from "@/lib/support/feedback";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { MEDIA } from "@/config/breakpoints";
import { DIRECT_MESSAGE_POLICY } from "@/config/policies";
import { shortNameOf } from "@/lib/shortName";
import { messageRequestOf } from "@/lib/messageRequest";
import { cn, housePhotos } from "@/lib/utils";
import { useNow } from "@/lib/useNow";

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
  const tCrew = useTranslations("messages.crewChat");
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
  const [railOpen, setRailOpen] = useState(false);
  // The shared clock (lib/useNow): null in the first render – then nothing counts as past or quiet yet (CLAUDE.md "Browser-only-Werte").
  const now = useNow() ?? 0;
  const today = now ? new Date(now).toISOString().slice(0, 10) : "";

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
    // A crew in the making (CLAUDE.md "I'm in → Crew in the making"): its title ("Bali · March crew"), "Picking a place" – the House's ring.
    if (thread.type === "crew") return [{ thread, title: thread.title ?? t("unknown"), subtitle: tCrew("subtitle"), past: false }];
    // Your "Simpulo" chat – notices about your plans (CLAUDE.md "Benachrichtigungen bei Intent-Treffern"): Simpulo's orange ring.
    if (isSimpuloThread(thread)) return [{ thread, title: tCrew("simpulo"), subtitle: tCrew("simpuloLine"), support: true, past: false }];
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
  // One row per chat (CLAUDE.md "Messages – Chat-Kapsel mit House-Panel"): a thread twice in the store (a merged mock, a support thread also
  // stored) is listed once – the first wins.
  const seenIds = new Set<string>();
  const uniqueRows = rows.filter((r) => (seenIds.has(r.thread.id) ? false : (seenIds.add(r.thread.id), true)));
  rows.splice(0, rows.length, ...uniqueRows);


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
  useEffect(() => {
    if (!isDesktop) return;
    // ⌘K / Ctrl+K: into the list's search.
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isDesktop]);

  return (
    <>
      {/* Phones: the list alone; a chat opens as its own page, full screen with the back arrow (/messages/[id]). */}
      <div className="md:hidden">
        <MasterDetail title={t("title")} fullHeight list={<div className="[--bleed-l:var(--page-margin)] [--bleed-r:var(--page-margin)]">{chats}</div>} detail={null} />
      </div>
      <div data-messenger data-app-pane="desktop" data-chat-color={chatColor} className="relative hidden h-[calc(100dvh-var(--band-h))] min-h-0 md:-mt-(--header-h) md:flex md:pt-(--header-h)">
        {/* The chat list as a rail of circles (CLAUDE.md "Chatliste als Kreis-Leiste"): 88px, a search button on top, the chats as 52px circles
            with a colour ring (House blue, person violet, Simpulo orange), "Past" (⋯) at the foot. Hover or keyboard focus opens the whole list
            as a glass panel over the chat (300px) – the chat doesn't move; it closes 200ms after the pointer leaves. */}
        <ChatRail rows={current} activeId={deskActive} panelOpen={railOpen} setPanelOpen={setRailOpen} onSearch={() => {
            setRailOpen(true);
            requestAnimationFrame(() => searchRef.current?.focus());
          }}>
          <div className="flex h-16 shrink-0 items-center gap-2 px-3">
            <label className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-full bg-(--fill) px-4 transition-shadow focus-within:shadow-[0_0_0_1.5px_var(--text)]">
              <Search className="size-4 shrink-0 text-muted" aria-hidden />
              <input ref={searchRef} type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("searchPlaceholder")} aria-label={t("searchLabel")} className="min-w-0 flex-1 bg-transparent text-body outline-none placeholder:text-muted" />
            </label>
          </div>
          <div className="scroll-pane min-h-0 flex-1 overflow-y-auto overscroll-contain pb-4 pt-1 [--bleed-l:0px] [--bleed-r:0px]">{chats}</div>
        </ChatRail>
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
  const tThread = useTranslations("messages.thread");

  /** Photos and files get a hint instead of an empty preview; event lines are translated. */
  function previewText(message: Message): string {
    // Contact details masked here too until the viewer paid in the House (lib/contactFilter).
    const raw = messageText(message);
    const text = contactsUnlocked(store, store.threads.find((th) => th.id === message.threadId), store.currentUserId) ? raw : maskContacts(raw, tThread("contactsMask")).text;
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
function RowPicture({ row, size = 48, active = false, plain = false, round = false }: { row: ThreadRow; /** The rail: every picture a circle (a House's photo too) */ round?: boolean; /** 44px in the list, 56px in the rail, 48 / 40 / 32 elsewhere */ size?: 32 | 40 | 44 | 48 | 52 | 56; /** The open chat: a 2px ring round the circle (dark: light) */ active?: boolean; /** No House badge on a person (CLAUDE.md "Messages neu") */ plain?: boolean }) {
  const { avatar, cover } = row;
  const box = cn(size === 32 ? "size-8" : size === 40 ? "size-10" : size === 44 ? "size-11" : size === 52 ? "size-13" : size === 56 ? "size-14" : "size-12", active && "rounded-full ring-[1.5px] ring-(--text)/45 ring-offset-2 ring-offset-(--chat-bg)");
  // Simpulo Support and your Simpulo chat: the Simpulo mark on a neutral circle (CLAUDE.md "Messages – linke Spalte ruhig").
  if (row.support)
    return (
      <span className={cn("flex shrink-0 items-center justify-center rounded-full bg-(--fill)", box)}>
        <SimpuloO size={size >= 52 ? 22 : 18} />
      </span>
    );
  if (avatar)
    return (
      // Questions: the person in a circle 48px, the House as a rounded-square badge 20px at the bottom right (a 2px edge in the list's ground).
      <span className={cn("relative shrink-0", box)}>
        <PersonPhoto src={avatar.photos[0]} alt={avatar.name} size={size} className={cn("bg-line", box)} />
        {cover && !plain && (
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
      <span className={cn("relative shrink-0 overflow-hidden bg-line", round ? "rounded-full" : size >= 52 ? "rounded-[14px]" : "rounded-[10px]", box)}>
        <Img src={cover} alt="" fill sizes={`${size}px`} className="object-cover" />
      </span>
    );
  // Every chat has a picture (CLAUDE.md "Chatliste als Kreis-Leiste"): without a cover the title's initials.
  const initials = row.title.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");
  return (
    <span aria-hidden className={cn("flex shrink-0 items-center justify-center bg-(--fill) text-small font-semibold text-ink", isSquare(row) && !round ? (size >= 52 ? "rounded-[14px]" : "rounded-[10px]") : "rounded-full", box)}>
      {initials}
    </span>
  );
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
      // CLAUDE.md "Messages – feste schmale Chatliste": compact – a 44px circle (the open chat a ring round it), the unread count as a badge on
      // the circle's top right (overlapping, a 2px edge in the list's ground); title 15px (semibold when unread), preview 13px, the date 12px top
      // right – each one line with an ellipsis. Hover only a light fill (globals.css .chat-row).
      className="chat-row -ml-(--bleed-l) -mr-(--bleed-r) block pl-(--bleed-l) pr-(--bleed-r)"
    >
      <span className="flex items-center gap-3 px-2.5 py-2">
        <span className="relative shrink-0">
          <RowPicture row={row} size={44} active={active} plain />
          {unread && (
            <>
              <span className="sr-only">{t("unreadCount", { count: unreadCount })}</span>
              <CountBadge count={unreadCount} />
            </>
          )}
        </span>
        <span className="block min-w-0 flex-1">
          <span className="flex items-baseline gap-2">
            <span className={cn("min-w-0 flex-1 truncate text-body text-ink", unread ? "font-semibold" : "font-normal")}>{title}</span>
            <span className="shrink-0 text-caption tabular-nums text-muted">{time ?? ""}</span>
          </span>
          <span className={cn("block truncate text-small", unread ? "text-ink" : "text-muted")}>{preview}</span>
        </span>
      </span>
    </Link>
  );
}

function ChatRail({ rows, activeId, panelOpen, setPanelOpen, onSearch, children }: { rows: ThreadRow[]; activeId: string | null; panelOpen: boolean; setPanelOpen: (open: boolean) => void; onSearch: () => void; /** The search panel's content: the field and the whole list (Past included) */ children: ReactNode }) {
  const t = useTranslations("messages.inbox");
  const base = messagesBase(useMessagesScope());
  const boxRef = useRef<HTMLDivElement>(null);
  // The search panel (the magnifier): Esc and a click outside close it; picking a chat closes it too (the route changes).
  useEffect(() => {
    if (!panelOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setPanelOpen(false);
    const onDown = (e: PointerEvent) => !boxRef.current?.contains(e.target as Node) && setPanelOpen(false);
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [panelOpen, setPanelOpen]);
  // CLAUDE.md "Messages neu – ruhig wie ein Messenger": 88px, the magnifier on top, the chats newest first – a person a 56px circle, a House a
  // 56px rounded square (radius 14); unread an orange badge with the count; nothing else. The open chat a 2px ring in the text colour 2px off;
  // hover or focus shows the name to the right. The column scrolls on its own; a 1px line on its right from the top bar to the foot.
  return (
    <div ref={boxRef} data-chat-rail className="relative z-30 flex w-[88px] shrink-0 flex-col items-center border-r border-line">
      <button type="button" onClick={onSearch} aria-expanded={panelOpen} aria-label={t("searchLabel")} data-tooltip-side="right" className="mt-4 grid size-14 shrink-0 place-items-center rounded-full bg-(--fill) text-ink transition-colors hover:bg-ink/10">
        <Search aria-hidden className="size-[22px]" strokeWidth={1.75} />
      </button>
      {/* Simpulo Support once, pinned under the magnifier (CLAUDE.md "Messages – Chat-Kapsel mit House-Panel"): a black circle with an orange
          ring. Your "Simpulo" notices and the support conversation are one entry – it opens the one with something unread (support first). */}
      <SupportPin rows={rows.filter((r) => r.support)} activeId={activeId} base={base} />
      <ul className="no-scrollbar mt-3 flex min-h-0 w-full flex-1 flex-col items-center gap-3 overflow-y-auto overscroll-contain px-2 pb-[calc(var(--tabbar-safe)+12px)] pt-2 lg:pb-4">
        {rows
          .filter((r) => !r.support)
          .map((row) => (
            <li key={row.thread.id}>
              <RailCircle row={row} active={row.thread.id === activeId} href={`${base}/${row.thread.id}`} />
            </li>
          ))}
      </ul>
      {panelOpen && (
        <aside aria-label={t("title")} data-chat-sidebar data-rail-panel className="glass-float absolute bottom-3 left-full top-3 ml-2 flex w-[300px] flex-col overflow-hidden rounded-[24px] shadow-(--shadow-float)">
          {children}
        </aside>
      )}
    </div>
  );
}

/** A House-like chat (House, crew in the making, owner) – a rounded square; a person, Simpulo, Support – a circle. */
const isSquare = (row: ThreadRow) => !row.avatar && !row.support && (row.thread.type === "house" || row.thread.type === "owner" || row.thread.type === "crew");

/** One chat in the rail: the 56px picture, the unread badge top right, the open chat a fine ring. */
function RailCircle({ row, active, href }: { row: ThreadRow; active: boolean; href: string }) {
  const t = useTranslations("messages.inbox");
  const { unread, unreadCount } = useRowInfo(row.thread);
  return (
    <Link
      href={href}
      scroll={false}
      aria-label={row.title}
      data-tooltip={row.title}
      data-tooltip-side="right"
      aria-current={active ? "page" : undefined}
      data-tap="none"
      className={cn("relative block rounded-full outline-offset-4", active && "ring-[1.5px] ring-(--text)/45 ring-offset-2 ring-offset-(--chat-bg)")}
    >
      <RowPicture row={row} size={56} plain round />
      {unread && (
        <>
          <span className="sr-only">{t("unreadCount", { count: unreadCount })}</span>
          <CountBadge count={unreadCount} />
        </>
      )}
    </Link>
  );
}

/** Unread messages of a chat for the current person – the pure count behind useRowInfo (0 when read). */
function unreadOf(store: ReturnType<typeof useStore>, thread: Thread): number {
  if (!isThreadUnread(store, thread)) return 0;
  const me = store.currentUserId;
  const readAt = me ? thread.lastReadAt?.[me] : undefined;
  return Math.max(1, thread.messages.filter((m) => m.senderId !== me && (!readAt || m.createdAt > readAt)).length);
}

/** Simpulo Support, pinned under the magnifier: a black circle with an orange ring; the badge counts both Simpulo chats. Without either chat
 *  yet it opens "Get help". */
function SupportPin({ rows, activeId, base }: { rows: ThreadRow[]; activeId: string | null; base: string }) {
  const t = useTranslations("help.conversation");
  const tInbox = useTranslations("messages.inbox");
  const store = useStore();
  const counts = rows.map((r) => ({ row: r, unread: unreadOf(store, r.thread) }));
  const total = counts.reduce((sum, c) => sum + c.unread, 0);
  const target = counts.find((c) => c.unread > 0 && c.row.thread.id === SUPPORT_THREAD_ID)?.row ?? counts.find((c) => c.unread > 0)?.row ?? rows.find((r) => r.thread.id === SUPPORT_THREAD_ID) ?? rows[0];
  const active = rows.some((r) => r.thread.id === activeId);
  const mark = (
    <span className="grid size-14 place-items-center rounded-full bg-(--surface-dark) ring-2 ring-(--accent) ring-inset">
      <SimpuloO size={22} />
    </span>
  );
  const cls = cn("relative mt-3 block shrink-0 rounded-full outline-offset-4", active && "ring-[1.5px] ring-(--text)/45 ring-offset-2 ring-offset-(--chat-bg)");
  return target ? (
    <Link href={`${base}/${target.thread.id}`} scroll={false} data-support-pin aria-label={t("title")} data-tooltip={t("title")} data-tooltip-side="right" aria-current={active ? "page" : undefined} data-tap="none" className={cls}>
      {mark}
      {total > 0 && (
        <>
          <span className="sr-only">{tInbox("unreadCount", { count: total })}</span>
          <CountBadge count={total} />
        </>
      )}
    </Link>
  ) : (
    <button type="button" data-support-pin onClick={() => openGetHelp()} aria-label={t("title")} data-tooltip={t("title")} data-tooltip-side="right" className={cls}>
      {mark}
    </button>
  );
}
