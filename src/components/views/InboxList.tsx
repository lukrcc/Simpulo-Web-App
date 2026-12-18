"use client";

import { CountBadge } from "@/components/ui/CountBadge";
import { SimpuloAvatar } from "@/components/chat/SimpuloAvatar";
import { RAIL_OPEN_W, setRailExpanded, useRailExpanded } from "@/lib/messengerLayout";
import { contactsUnlocked, maskContacts } from "@/lib/contactFilter";
import { isSimpuloThread } from "@/lib/store";
import { messagesBase, useMessagesScope } from "@/lib/messagesScope";
import { useReloadOnReturn } from "@/lib/useReloadOnReturn";
import { ChevronLeft, ChevronRight, House as HomeIcon, MessageCircle, Search, User as UserIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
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
import { cn } from "@/lib/utils";
import { HouseAvatar, houseAvatarSrc, houseInitials } from "@/components/chat/HouseAvatar";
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
    // Your "Simpulo" notices live inside the ONE Simpulo chat (lib/support/conversation.ts) – no row of their own.
    if (isSimpuloThread(thread)) return [];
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
    const cover = houseAvatarSrc(stay, findUser(store, stay.hostId));
    if (thread.type === "house") {
      return [{ thread, title: stay.title, cover, dates: f.shortRange(stay.startDate, stay.endDate), subtitle: t("houseLine", { dates: f.shortRange(stay.startDate, stay.endDate), filled: crewInOf(store, stay), total: stay.spotsTotal }), past: over }];
    }
    const other = findUser(store, thread.participantIds.find((id) => id !== me) ?? "");
    // A direct chat whose other person is gone (or never was): not listed – it would be an empty circle with only its badge.
    if (!other) return [];
    // Blocked: the chat is gone (crew chats stay – their messages collapse instead).
    if (other && isBlocked(store, other.id)) return [];
    // A message request I declined is gone from my list (lib/messageRequest.ts).
    const request = messageRequestOf(store, thread);
    if (request?.state === "declined" && request.toId === me) return [];
    const last = thread.messages.at(-1)?.createdAt;
    const quiet = last !== undefined && now - Date.parse(last) > DIRECT_MESSAGE_POLICY.archiveAfterDays * DAY_MS;
    return [{ thread, title: other.name.split(" ")[0], subtitle: t("about", { name: shortNameOf(stay) }), avatar: other, cover, past: over || quiet }];
  });

  // Simpulo Support: the person's requests and ideas with the answers – one row, there once something was sent (lib/support/conversation.ts).
  const { thread: supportThread } = useSupportThread();
  // The ONE Simpulo chat (CLAUDE.md "Messages – Seitenleiste klappt auf"): support and Simpulo's notices together, pinned on top.
  if (supportThread) rows.push({ thread: supportThread, title: tCrew("simpulo"), subtitle: tCrew("simpuloLine"), support: true, past: false });
  // One row per chat (CLAUDE.md "Messages – Chat-Kapsel mit House-Panel"): a thread twice in the store (a merged mock, a support thread also
  // stored) is listed once – the first wins.
  // A row without a title AND without anyone else in it (an orphaned chat – an old mock state, a person gone) isn't listed at all.
  const seenIds = new Set<string>();
  const orphan = (r: ThreadRow) => !r.support && !r.title.trim() && r.thread.participantIds.filter((id) => id !== me).length === 0;
  const uniqueRows = rows.filter((r) => !orphan(r) && (seenIds.has(r.thread.id) ? false : (seenIds.add(r.thread.id), true)));
  rows.splice(0, rows.length, ...uniqueRows);


  // The search lives in the window ("Search" in the bar; phones: the magnifier with many chats).
  const q = query.trim().toLowerCase();
  const matches = (row: ThreadRow) => !q || row.title.toLowerCase().includes(q) || (row.subtitle?.toLowerCase().includes(q) ?? false);
  const inTab = rows.filter(matches);
  // Sections (CLAUDE.md "Messages – Seitenleiste klappt auf"): pinned (Simpulo) → Houses (House, crew, owner chats) → People (direct) → Past.
  const pinned = inTab.filter((r) => r.support);
  const houses = inTab.filter((r) => !r.support && !r.past && r.thread.type !== "direct").toSorted(newestFirst);
  const peopleRows = inTab.filter((r) => !r.support && !r.past && r.thread.type === "direct").toSorted(newestFirst);
  const current = [...pinned, ...houses, ...peopleRows];
  const past = inTab.filter((r) => r.past && !r.support).toSorted(newestFirst);
  const ordered = [...current, ...past];

  // ?id= wins (deep links, refresh) – also a chat not in this list (a crew opening the owner chat from its House's info); otherwise the first row.
  const opens = (id: string | null) => Boolean(id) && (rows.some((r) => r.thread.id === id) || store.threads.some((t) => t.id === id && me !== null && t.participantIds.includes(me)));
  const activeId = opens(selectedId) ? selectedId : (ordered[0]?.thread.id ?? null);

  const list = (items: ThreadRow[]) => (
    <ul className="flex flex-col">
      {items.map((row) => (
        <li key={row.thread.id}>
          <ThreadRowLink row={row} active={isDesktop && row.thread.id === activeId} onPick={() => setRailOpen(false)} />
        </li>
      ))}
    </ul>
  );
  const sectionHead = (label: string) => <h2 className="px-3 pb-1 pt-3 text-small font-semibold text-muted">{label}</h2>;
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
        {pinned.length > 0 && <div data-chats-pinned className="mt-4 md:mt-0">{list(pinned)}</div>}
        {houses.length > 0 && (
          <section data-chats-houses>
            {sectionHead(t("sectionHouses"))}
            {list(houses)}
          </section>
        )}
        {peopleRows.length > 0 && (
          <section data-chats-people>
            {sectionHead(t("sectionPeople"))}
            {list(peopleRows)}
          </section>
        )}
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
        <ChatRail
          rows={rows.filter((r) => !r.past).toSorted((a, b) => Number(Boolean(b.support)) - Number(Boolean(a.support)) || Number(a.thread.type === "direct") - Number(b.thread.type === "direct") || newestFirst(a, b))}
          activeId={deskActive}
          open={railOpen}
          setOpen={(open) => {
            setRailOpen(open);
            if (open) requestAnimationFrame(() => searchRef.current?.focus());
            else setQuery("");
          }}
          search={
            <label className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-full bg-(--fill) px-4 transition-shadow focus-within:shadow-[0_0_0_1.5px_var(--text)]">
              <Search className="size-4 shrink-0 text-muted" aria-hidden />
              <input ref={searchRef} type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("searchPlaceholder")} aria-label={t("searchLabel")} className="min-w-0 flex-1 bg-transparent text-body outline-none placeholder:text-muted" />
            </label>
          }
        >
          <div className="scroll-pane min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-4 pt-1 [--bleed-l:0px] [--bleed-r:0px]">{chats}</div>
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
  // The one Simpulo chat: a black circle with an orange ring (CLAUDE.md "Messages – Seitenleiste klappt auf").
  // Simpulo (Support and its notices): the S avatar – a black circle with a white "S".
  if (row.support) return <SimpuloAvatar size={size} className={box} />;
  if (avatar)
    return (
      // Questions: the person in a circle 48px, the House as a rounded-square badge 20px at the bottom right (a 2px edge in the list's ground).
      <span className={cn("relative block shrink-0", box)}>
        <PersonPhoto src={avatar.photos[0]} alt={avatar.name} size={size} className={cn("bg-line", box)} />
        {cover && !plain && (
          // The House's badge: 16px, radius 4, no ring (CLAUDE.md "Messages – Person und House").
          <span className="absolute -bottom-0.5 -right-0.5 block size-4 overflow-hidden rounded-[4px]">
            <Img src={cover} alt="" fill sizes="16px" className="object-cover" />
          </span>
        )}
      </span>
    );
  if (cover) return <CoverPicture row={row} cover={cover} size={size} round={round} box={box} />;
  return <PictureFallback row={row} size={size} round={round} box={box} />;
}

/** A House's cover through the one House avatar (getHouseCover; fails → initials on a neutral tone). A block box: inline, its size was
 *  ignored in the rail and the link around it shrank to a dot with the badge on it. */
function CoverPicture({ row, cover, size, round, box }: { row: ThreadRow; cover: string; size: number; round: boolean; box: string }) {
  return <HouseAvatar src={cover} title={row.title} size={size} className={cn(round ? "rounded-full" : size >= 52 ? "rounded-[14px]" : "rounded-[10px]", box)} />;
}

/**
 * Every chat has a full picture (CLAUDE.md "Messages – Seitenleiste ohne Mini-Kreis"): without a cover, or when it fails, the title's initials
 * on a muted tone in the full size – a House-like chat without initials the House icon, a person the person icon. Never a pale or tiny circle
 * that only its unread badge makes visible.
 */
function PictureFallback({ row, size, round, box }: { row: ThreadRow; size: number; round: boolean; box: string }) {
  const initials = houseInitials(row.title);
  const house = isSquare(row) || (!row.avatar && Boolean(row.thread.houseId));
  const Icon = house ? HomeIcon : UserIcon;
  return (
    <span aria-hidden data-picture-fallback className={cn("flex shrink-0 items-center justify-center font-semibold", house ? "bg-(--fill) text-ink" : "bg-(--avatar-tone-3) text-white", isSquare(row) && !round ? (size >= 52 ? "rounded-[14px]" : "rounded-[10px]") : "rounded-full", box)} style={{ fontSize: Math.max(12, Math.round(size * 0.36)) }}>
      {initials || <Icon className="size-[45%]" strokeWidth={1.75} />}
    </span>
  );
}

/**
 * One row (CLAUDE.md "Messages – Seitenleiste klappt auf"), the same for every chat: a round 44px picture (the House's photo, the person, the
 * Simpulo mark) · the name (semibold when unread) and the preview under it (one line) · right the time and under it the unread count as an
 * orange dot with its number. No count on the picture, no tooltip (the name stands there).
 */
function ThreadRowLink({ row, active, onPick }: { row: ThreadRow; active: boolean; onPick?: () => void }) {
  const t = useTranslations("messages.inbox");
  const base = messagesBase(useMessagesScope());
  const { thread, title } = row;
  const { preview, time, unread, unreadCount } = useRowInfo(thread);

  return (
    <Link href={`${base}/${thread.id}`} scroll={false} aria-current={active ? "page" : undefined} data-no-tooltip onClick={onPick} className={cn("chat-row -ml-(--bleed-l) -mr-(--bleed-r) block rounded-2xl pl-(--bleed-l) pr-(--bleed-r)", active && "bg-(--chat-row-on)")}>
      <span className="flex items-center gap-3 px-2.5 py-2">
        <RowPicture row={row} size={44} plain round />
        <span className="block min-w-0 flex-1">
          <span className={cn("block truncate text-body text-ink", unread ? "font-semibold" : "font-normal")}>{title}</span>
          <span className={cn("block truncate text-small", unread ? "text-ink" : "text-muted")}>{preview}</span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-1 self-stretch justify-center">
          <span className="text-caption tabular-nums text-muted">{time ?? ""}</span>
          {unread ? (
            <span data-row-unread className="inline-flex">
              <CountBadge count={unreadCount} inline label={t("unreadCount", { count: unreadCount })} />
            </span>
          ) : (
            <span aria-hidden className="h-4" />
          )}
        </span>
      </span>
    </Link>
  );
}

/** The open list's width: to the right edge of the chat capsule up top (the top bar's chat pill), 280–560px; without it 340px. */
function openWidth(left: number): number {
  const pill = [...document.querySelectorAll<HTMLElement>("[data-chat-top-pill]")].map((el) => el.getBoundingClientRect()).find((r) => r.width > 0);
  return pill ? Math.round(Math.min(560, Math.max(280, pill.right - left))) : 340;
}

/**
 * The left column (CLAUDE.md "Messages – Seitenleiste klappt auf"). Closed: 88px, the magnifier, then the chats as pictures in the list's
 * order (Simpulo pinned, Houses, People) – the unread count small top right on each. Open (the magnifier or the arrow): the column itself
 * widens (a soft width animation) to the chat capsule's right edge and becomes the list – no pictures twice, a solid surface (light white with
 * a fine edge and a shadow, dark the raised grey); on top the search (autofocus) and the button to fold it back. Esc, a pick or a click outside
 * fold it.
 */
function ChatRail({ rows, activeId, open, setOpen, search, children }: { rows: ThreadRow[]; activeId: string | null; open: boolean; setOpen: (open: boolean) => void; search: ReactNode; /** The list (sections, Past) */ children: ReactNode }) {
  const t = useTranslations("messages.inbox");
  const base = messagesBase(useMessagesScope());
  const boxRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(340);
  useLayoutEffect(() => {
    if (!open) return;
    const measure = () => setWidth(openWidth(boxRef.current?.getBoundingClientRect().left ?? 0));
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onDown = (e: PointerEvent) => !boxRef.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open, setOpen]);
  // Folded (avatars only) or open (~300px: avatar, name, last message, time, badge – scrolling); remembered in this browser.
  const expanded = useRailExpanded();
  // The fold button (CLAUDE.md "Messages – Ausklapp-Knopf, Lupe, Absender-Avatare"): 28px, round, the tile token with a 1px edge, centred ON
  // the line between rail and chat at the search's height – it moves with the line.
  const toggle = (
    <button
      type="button"
      onClick={() => {
        setOpen(false);
        setRailExpanded(!expanded);
      }}
      aria-pressed={expanded}
      aria-label={t(expanded ? "railCollapse" : "railExpand")}
      data-rail-toggle
      className="absolute right-0 top-[22px] z-40 grid size-7 translate-x-1/2 place-items-center rounded-full bg-(--surface-raised) text-ink shadow-[0_0_0_1px_var(--line)] transition-colors hover:bg-(--light-surface-hover)"
    >
      {expanded ? <ChevronLeft aria-hidden className="size-4" strokeWidth={2} /> : <ChevronRight aria-hidden className="size-4" strokeWidth={2} />}
    </button>
  );
  const wide = open || expanded;
  return (
    <div data-chat-rail data-open={open || undefined} data-expanded={expanded || undefined} style={{ width: expanded ? RAIL_OPEN_W : 88 }} className="relative z-30 shrink-0 transition-[width] duration-250 ease-out motion-reduce:transition-none">
      <div
        ref={boxRef}
        data-chat-sidebar
        style={{ width: expanded ? RAIL_OPEN_W : open ? width : 88 }}
        className={cn(
          "absolute inset-y-0 left-0 flex flex-col overflow-hidden border-r border-line transition-[width,background-color,box-shadow] duration-250 ease-out motion-reduce:transition-none",
          open && !expanded ? "bg-(--surface-elevated) shadow-(--surface-elevated-shadow)" : "bg-transparent",
        )}
      >
        {wide ? (
          <>
            <div className="flex h-[72px] shrink-0 items-center gap-2 pl-3 pr-5">
              {search}
              {!expanded && (
                <button type="button" onClick={() => setOpen(false)} aria-label={t("collapse")} data-no-tooltip className="grid size-10 shrink-0 place-items-center rounded-full text-ink transition-colors hover:bg-ink/5">
                  <ChevronLeft aria-hidden className="size-5" strokeWidth={2} />
                </button>
              )}
            </div>
            {children}
          </>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col items-center">
            {/* The search centred over the avatar column (the same axis as the circles). */}
            <button type="button" onClick={() => setOpen(true)} aria-expanded={false} aria-label={t("searchLabel")} data-tooltip-side="right" className="mt-4 grid size-10 shrink-0 place-items-center rounded-full bg-(--fill) text-ink transition-colors hover:bg-ink/10">
              <Search aria-hidden className="size-[18px]" strokeWidth={1.75} />
            </button>
            <ul className="no-scrollbar mt-3 flex min-h-0 w-full flex-1 flex-col items-center gap-3 overflow-y-auto overscroll-contain px-2 pb-[calc(var(--tabbar-safe)+12px)] pt-2 lg:pb-4">
              {rows.map((row) => (
                <li key={row.thread.id}>
                  <RailCircle row={row} active={row.thread.id === activeId} href={`${base}/${row.thread.id}`} />
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      {toggle}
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
          <CountBadge count={unreadCount} side="right" />
        </>
      )}
    </Link>
  );
}

