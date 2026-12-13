"use client";

import { contactsUnlocked, maskContacts } from "@/lib/contactFilter";
import { isSimpuloThread } from "@/lib/store";
import { messagesBase, useMessagesScope } from "@/lib/messagesScope";
import { useReloadOnReturn } from "@/lib/useReloadOnReturn";
import { ChevronRight, LifeBuoy, MessageCircle, MoreHorizontal, Search } from "lucide-react";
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
import { useSupportThread } from "@/lib/support/conversation";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { MEDIA } from "@/config/breakpoints";
import { DIRECT_MESSAGE_POLICY } from "@/config/policies";
import { shortNameOf } from "@/lib/shortName";
import { messageRequestOf } from "@/lib/messageRequest";
import { cn, housePhotos } from "@/lib/utils";
import { LIST_W } from "@/lib/messengerLayout";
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
  // The list a fixed 280px (CLAUDE.md "Messages – feste schmale Chatliste"): no dragging, nothing stored. --msg-left keeps the window axis.
  const listW = LIST_W;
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
      <div data-messenger data-app-pane="desktop" data-chat-color={chatColor} className="relative hidden h-[calc(100dvh-var(--header-h)-var(--band-h))] min-h-0 md:flex">
        {/* The chat list as a rail of circles (CLAUDE.md "Chatliste als Kreis-Leiste"): 88px, a search button on top, the chats as 52px circles
            with a colour ring (House blue, person violet, Simpulo orange), "Past" (⋯) at the foot. Hover or keyboard focus opens the whole list
            as a glass panel over the chat (300px) – the chat doesn't move; it closes 200ms after the pointer leaves. */}
        <ChatRail rows={current} activeId={deskActive} panelOpen={railOpen} setPanelOpen={setRailOpen} onSearch={() => {
            setRailOpen(true);
            requestAnimationFrame(() => searchRef.current?.focus());
          }} onPast={() => {
            setPastOpen(true);
            setRailOpen(true);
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
function RowPicture({ row, size = 48, active = false }: { row: ThreadRow; /** 44px in the list, 52px in the rail, 48 / 40 / 32 elsewhere */ size?: 32 | 40 | 44 | 48 | 52; /** The open chat: a 2px ring round the circle (dark: light) */ active?: boolean }) {
  const { avatar, cover } = row;
  const box = cn(size === 32 ? "size-8" : size === 40 ? "size-10" : size === 44 ? "size-11" : size === 52 ? "size-13" : "size-12", active && "rounded-full ring-2 ring-(--text) ring-offset-2 ring-offset-(--chat-bg)");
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
  // Every chat has a picture (CLAUDE.md "Chatliste als Kreis-Leiste"): without a cover the title's initials.
  const initials = row.title.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");
  return (
    <span aria-hidden className={cn("flex shrink-0 items-center justify-center rounded-full bg-(--fill) text-small font-semibold text-ink", box)}>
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
          <RowPicture row={row} size={44} active={active} />
          {unread && (
            <span role="img" aria-label={t("unreadCount", { count: unreadCount })} data-unread-badge className="absolute -right-1 -top-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-(--brand-action-fill) px-1.5 text-badge font-semibold tabular-nums text-on-signal ring-2 ring-(--surface)">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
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

/** The rail's colour ring per kind of chat (tokens.css): a House blue, a person violet, Simpulo orange. */
const RING_OF = (row: ThreadRow) => (row.support ? "var(--ring-simpulo)" : row.thread.type === "house" || row.thread.type === "owner" || row.thread.type === "crew" ? "var(--ring-house)" : "var(--ring-person)");

function ChatRail({ rows, activeId, panelOpen, setPanelOpen, onSearch, onPast, children }: { rows: ThreadRow[]; activeId: string | null; panelOpen: boolean; setPanelOpen: (open: boolean) => void; onSearch: () => void; onPast: () => void; /** The panel's content: the search and the whole list */ children: ReactNode }) {
  const t = useTranslations("messages.inbox");
  const base = messagesBase(useMessagesScope());
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const cancel = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = null;
  };
  const closeSoon = () => {
    cancel();
    closeTimer.current = setTimeout(() => setPanelOpen(false), 200);
  };
  useEffect(() => cancel, []);
  // Esc closes; a click on a chat in the panel closes it too (the route changes).
  useEffect(() => {
    if (!panelOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setPanelOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [panelOpen, setPanelOpen]);
  return (
    <div
      ref={boxRef}
      data-chat-rail
      className="relative z-30 flex w-[88px] shrink-0 flex-col items-center border-r border-line"
      onMouseEnter={() => {
        cancel();
        setPanelOpen(true);
      }}
      onMouseLeave={closeSoon}
      onFocus={() => {
        cancel();
        setPanelOpen(true);
      }}
      onBlur={(e) => {
        if (!boxRef.current?.contains(e.relatedTarget as Node)) closeSoon();
      }}
    >
      <button type="button" onClick={onSearch} aria-label={t("searchLabel")} className="mt-4 grid size-11 shrink-0 place-items-center rounded-full bg-(--fill) text-ink transition-colors hover:bg-ink/10">
        <Search aria-hidden className="size-5" />
      </button>
      <ul className="no-scrollbar mt-4 flex min-h-0 w-full flex-1 flex-col items-center gap-3 overflow-y-auto overscroll-contain py-2">
        {rows.map((row) => (
          <li key={row.thread.id}>
            <RailCircle row={row} active={row.thread.id === activeId} href={`${base}/${row.thread.id}`} />
          </li>
        ))}
      </ul>
      <button type="button" onClick={onPast} aria-label={t("past")} className="mb-[calc(var(--tabbar-safe)+8px)] mt-2 grid size-9 shrink-0 place-items-center rounded-full bg-(--fill) text-muted transition-colors hover:text-ink">
        <MoreHorizontal aria-hidden className="size-4" />
      </button>
      {panelOpen && (
        <aside aria-label={t("title")} data-chat-sidebar data-rail-panel className="glass-float absolute bottom-3 left-full top-3 ml-2 flex w-[300px] flex-col overflow-hidden rounded-[24px] shadow-(--shadow-float)">
          {children}
        </aside>
      )}
    </div>
  );
}

/** One chat in the rail: its 52px circle with a 2px colour ring 2px off it (the open chat 3px and scaled 1.08), the unread badge top right. */
function RailCircle({ row, active, href }: { row: ThreadRow; active: boolean; href: string }) {
  const t = useTranslations("messages.inbox");
  const { unread, unreadCount } = useRowInfo(row.thread);
  return (
    <Link
      href={href}
      scroll={false}
      aria-label={row.title}
      aria-current={active ? "page" : undefined}
      data-tap="none"
      className={cn("relative block rounded-full transition-transform duration-150 motion-reduce:transition-none", active && "scale-[1.08]")}
      style={{ boxShadow: `0 0 0 2px var(--chat-bg), 0 0 0 ${active ? 5 : 4}px ${RING_OF(row)}` }}
    >
      <RowPicture row={row} size={52} />
      {unread && (
        <span role="img" aria-label={t("unreadCount", { count: unreadCount })} data-unread-badge className="absolute -right-1 -top-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-(--brand-action-fill) px-1.5 text-badge font-semibold tabular-nums text-on-signal ring-2 ring-(--surface)">
          {unreadCount > 9 ? "9+" : unreadCount}
        </span>
      )}
    </Link>
  );
}
