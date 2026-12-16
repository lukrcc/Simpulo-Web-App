"use client";

// The You tab's first two zones (CLAUDE.md "You-Tab – drei Zonen"): nothing twice.
//   Zone 1 "Now" – left "Needs you" (at most 5, the most urgent first: payments, join requests, unread chats, ID check; "All messages →"),
//   right ONE card "Now" + "Next up" (the House you're in or the next one, the next 3 dates as a timeline, "See all N →").
//   Zone 2 "Your Houses" – Going · Hosting · Searching · Drafts as capsules with their number, one row of Explore-sized cards running to the
//   right edge, a last "+ New" card; "€ Money →" with a short line beside the tabs. Payments stand only under Needs you, never on a card.
import { IDEA_HOST_THRESHOLD, interestedOf } from "@/lib/ideas";
import { startHref } from "@/lib/startSuggested";
import { Lightbulb } from "lucide-react";
import { CalendarDays, ChevronRight, Compass, CreditCard, House, MessageCircle, Plus, ShieldCheck, UserPlus, Users, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { GetAppBanner } from "@/components/GetAppBanner";
import { CardStatusAction, CardStatusChip, HouseCard } from "@/components/HouseCard";
import { useMonthName } from "@/components/explore/SearchFields";
import { useOpenHouseEntry } from "@/components/platform/useOpenHouseEntry";
import { ComingRow, type UpLine } from "@/components/yourhouses/ComingUp";
import { useStatusText, useTaskLabel } from "@/components/yourhouses/houseStatus";
import { NextStepCard } from "@/components/yourhouses/NextStepCard";
import { Img } from "@/components/ui/Img";
import { Sheet } from "@/components/ui/Sheet";
import { Shelf } from "@/components/ui/Shelf";
import { PanelCapsule } from "@/components/ui/PanelCapsule";
import { useFormat } from "@/i18n/format";
import { getPlaceImage } from "@/lib/data/placeImage";
import { type FindSearch, type SearchStatus } from "@/lib/findSearches";
import { useSearchStates } from "@/lib/searchLifecycle";
import { areaHref, focusOfTask, hostManageHref } from "@/lib/houseTasks";
import { useCardTask } from "@/lib/needsYou";
import { shortNameOf } from "@/lib/shortName";
import { crewInOf, crewThreadId, findUser, getCrew, getCrewThread, isBlocked, isThreadUnread, settingsOf, useStore } from "@/lib/store";
import type { JoinRequest, Stay, Thread } from "@/lib/types";
import { cn, housePhotos } from "@/lib/utils";

/** How many lines "Needs you" shows (the rest lives in Messages and the Houses). */
const NEEDS_MAX = 5;
/** How many dates the "Next up" timeline shows before "See all N →". */
const NEXT_MAX = 3;
/** "Due soon" for the orange: within two days. */
const SOON_MS = 2 * 86_400_000;

export interface YouHouseItem {
  key: string;
  stay: Stay;
  request?: JoinRequest;
}

export interface YouMoney {
  /** The next payout of a House you host (EUR) */
  next: { amount: number; date: string } | null;
  /** What's still to pay (EUR) */
  toPay: number;
}

type HousesTab = "going" | "hosting" | "searching" | "drafts";

/** The chats with messages from others you haven't read – one line each (a House's crew chat, a crew in the making, a person). */
function useUnreadChats(): { thread: Thread; count: number; title: string; photo?: string; at: string }[] {
  const store = useStore();
  const me = store.currentUserId;
  if (!me) return [];
  const muted = settingsOf(store.users.find((u) => u.id === me)).mutedThreads ?? [];
  return store.threads
    .filter((t) => (t.type === "house" || t.type === "crew" || t.type === "direct") && t.participantIds.includes(me) && !muted.includes(t.id) && isThreadUnread(store, t))
    .filter((t) => !(t.type === "direct" && t.participantIds.some((id) => id !== me && isBlocked(store, id))))
    .map((thread) => {
      const readAt = [thread.lastReadAt?.[me], store.lastReadAt[thread.id]].filter((m): m is string => Boolean(m)).sort().at(-1);
      const count = Math.max(1, thread.messages.filter((m) => m.senderId !== me && (!readAt || m.createdAt > readAt)).length);
      const stay = thread.houseId ? store.stays.find((s) => s.id === thread.houseId) : undefined;
      const other = thread.type === "direct" ? findUser(store, thread.participantIds.find((id) => id !== me) ?? "") : undefined;
      const title = thread.type === "direct" && other ? other.name.split(" ")[0] : thread.type === "crew" && thread.title ? thread.title : stay ? shortNameOf(stay) : (thread.title ?? "");
      const photo = thread.type === "direct" ? other?.photos[0] : stay ? housePhotos(stay, findUser(store, stay.hostId))[0] : undefined;
      return { thread, count, title, photo, at: thread.messages.at(-1)?.createdAt ?? "" };
    })
    .toSorted((a, b) => b.at.localeCompare(a.at));
}

/** A House's crew chat and how many of its messages you haven't read (0 without a chat). */
export function useChatOf() {
  const store = useStore();
  const me = store.currentUserId;
  return (stay: Stay): { href: string; unread: number } | null => {
    const thread = getCrewThread(store, stay.id);
    if (!thread || !me) return null;
    const readAt = [thread.lastReadAt?.[me], store.lastReadAt[thread.id]].filter((m): m is string => Boolean(m)).sort().at(-1);
    const unread = isThreadUnread(store, thread) ? Math.max(1, thread.messages.filter((m) => m.senderId !== me && (!readAt || m.createdAt > readAt)).length) : 0;
    return { href: `/messages/${crewThreadId(stay.id)}`, unread };
  };
}

/** The round chat button on a card and on a person (with the number of unread messages) – its own click, never the card's. */
export function ChatButton({ label, unread = 0, onClick, href, tone = "image" }: { label: string; unread?: number; onClick?: () => void; href?: string; tone?: "image" | "plain" }) {
  const router = useRouter();
  return (
    <button
      type="button"
      aria-label={label}
      data-tooltip={label}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (onClick) onClick();
        else if (href) router.push(href);
      }}
      className={cn(
        "relative z-10 grid size-9 shrink-0 place-items-center rounded-full transition-colors duration-150",
        tone === "image" ? "bg-(--image-badge) text-white backdrop-blur-md hover:brightness-125" : "text-ink hover:bg-ink/8",
      )}
    >
      <MessageCircle aria-hidden className="size-[18px]" strokeWidth={1.9} />
      {unread > 0 && (
        <span aria-hidden className="absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-(--accent) px-1 text-badge font-semibold tabular-nums text-white">
          {unread > 9 ? "9+" : unread}
        </span>
      )}
    </button>
  );
}

// ─── Zone 1 ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

type NeedLine = { key: string; title: string; house?: string; due?: string; href?: string; onClick?: () => void; icon: LucideIcon; photo?: string; badge?: number };

/** Payments, join requests, unread chats, the ID check – at most five, the most urgent first. Overdue / due today red, due soon orange, else grey. */
function NeedsYou({ lines, now }: { lines: NeedLine[]; now: string }) {
  const t = useTranslations("you.zones");
  const f = useFormat();
  const today = now.slice(0, 10);
  const dueOf = (due?: string): { label: string; tone: "red" | "orange" | "grey" } | null => {
    if (!due) return null;
    const left = Date.parse(due) - Date.parse(now);
    if (due.slice(0, 10) < today) return { label: t("overdue"), tone: "red" };
    if (due.slice(0, 10) === today) return { label: t("dueToday"), tone: "red" };
    return { label: t("dueOn", { date: f.day(due) }), tone: left < SOON_MS ? "orange" : "grey" };
  };
  return (
    <section aria-labelledby="needs-you-title" data-needs-you className="flex min-w-0 flex-col gap-3">
      <h2 id="needs-you-title" className="text-row text-ink">
        {t("needsYou")}
      </h2>
      <div className="flex flex-1 flex-col rounded-(--card-radius) bg-(--surface) p-3 shadow-(--shadow-card)">
        {lines.length === 0 ? (
          <p data-needs-empty className="px-2 py-4 text-body text-muted">
            {t("needsEmpty")}
          </p>
        ) : (
          <ul className="flex flex-col">
            {lines.map((l) => {
              const due = dueOf(l.due);
              const body = (
                <>
                  <span className="relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-full bg-(--fill) text-muted">
                    {l.photo ? <Img src={l.photo} alt="" fill sizes="40px" className="object-cover" /> : <l.icon aria-hidden className="size-[18px]" strokeWidth={1.9} />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-body font-medium text-ink">{l.title}</span>
                    {l.house && <span className="block truncate text-small text-muted">{l.house}</span>}
                  </span>
                  {l.badge ? (
                    <span className="grid h-5 min-w-5 shrink-0 place-items-center rounded-full bg-(--fill) px-1.5 text-small font-semibold tabular-nums text-ink">{l.badge > 9 ? "9+" : l.badge}</span>
                  ) : (
                    due && (
                      <span data-due-tone={due.tone} className={cn("shrink-0 text-small font-semibold", due.tone === "red" ? "text-(--danger)" : due.tone === "orange" ? "text-(--brand-action)" : "text-muted")}>
                        {due.label}
                      </span>
                    )
                  )}
                  <ChevronRight aria-hidden className="size-4 shrink-0 text-muted" />
                </>
              );
              const cls = "flex min-h-14 w-full items-center gap-3 rounded-2xl px-2 py-2 text-left transition-colors duration-150 hover:bg-ink/5";
              return (
                <li key={l.key} data-need={l.key}>
                  {l.href ? (
                    <Link href={l.href} className={cls}>
                      {body}
                    </Link>
                  ) : (
                    <button type="button" onClick={l.onClick} className={cls}>
                      {body}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        <Link href="/messages" className="mt-auto inline-flex items-center gap-1 self-start px-2 pt-3 text-body font-semibold text-ink hover:underline">
          {t("allMessages")}
          <ChevronRight aria-hidden className="size-4" />
        </Link>
      </div>
    </section>
  );
}

/** ONE card: the House you're in (or the next one) – picture, title, dates, "Open chat" – and under it the next 3 dates as a timeline. */
function NowNext({ stay, isNow, lines, now }: { stay?: Stay; isNow: boolean; lines: UpLine[]; now: string }) {
  const t = useTranslations("you.zones");
  const f = useFormat();
  const store = useStore();
  const chatOf = useChatOf();
  const [all, setAll] = useState(false);
  const shown = lines.slice(0, NEXT_MAX);
  const chat = stay ? chatOf(stay) : null;
  const cover = stay ? housePhotos(stay, findUser(store, stay.hostId))[0] : undefined;
  return (
    <section aria-labelledby="now-next-title" data-now-next className="flex min-w-0 flex-col gap-3">
      <h2 id="now-next-title" className="text-row text-ink">
        {stay ? (isNow ? t("now") : t("next")) : t("nextUp")}
      </h2>
      <div className="flex flex-1 flex-col gap-4 rounded-(--card-radius) bg-(--surface) p-4 shadow-(--shadow-card)">
        {stay && (
          <div data-now-house className="relative flex items-center gap-4">
            <Link href={`/houses/${stay.id}`} aria-label={stay.title} className="absolute inset-0 rounded-2xl" />
            <span className="relative size-20 shrink-0 overflow-hidden rounded-2xl bg-(--fill)">{cover && <Img src={cover} alt="" fill sizes="80px" className="object-cover" />}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-body-lg font-semibold text-ink">{stay.title}</span>
              <span className="block truncate text-small text-muted">{f.stayDates(stay)}</span>
            </span>
            <Link href={chat?.href ?? areaHref(stay, "chat")} className="press relative inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-(--chip-bg) px-4 text-nav font-medium text-ink transition-colors duration-150 hover:bg-(--chip-bg-hover)">
              <MessageCircle aria-hidden className="size-4" strokeWidth={1.9} />
              {t("openChat")}
              {chat && chat.unread > 0 && <span className="tabular-nums text-muted">{chat.unread}</span>}
            </Link>
          </div>
        )}
        <div className="flex min-w-0 flex-col gap-2">
          {stay && <h3 className="text-small font-semibold uppercase tracking-[0.08em] text-muted">{t("nextUp")}</h3>}
          {shown.length === 0 ? (
            <p data-next-empty className="text-body text-muted">
              {t("nextEmpty")}{" "}
              <Link href="/go" className="font-semibold text-ink hover:underline">
                {t("nextEmptyAction")}
              </Link>
            </p>
          ) : (
            // The timeline: a dot per date on a thin line, the date small, what and where.
            <ol data-next-timeline className="relative flex flex-col gap-3 pl-5 before:absolute before:bottom-2 before:left-[5px] before:top-2 before:w-px before:bg-(--line)">
              {shown.map((l) => {
                const inner = (
                  <>
                    <span aria-hidden className="absolute -left-5 top-1.5 size-[11px] rounded-full border-2 border-(--surface) bg-ink/30" />
                    <span className="block text-small text-muted">{l.date ? f.day(l.date) : t("anytime")}</span>
                    <span className="block truncate text-body text-ink">
                      {l.text}
                      {l.house && <span className="text-muted"> · {l.house}</span>}
                    </span>
                  </>
                );
                return (
                  <li key={l.key} className="relative">
                    {l.href ? (
                      <Link href={l.href} className="block rounded-lg hover:opacity-80">
                        {inner}
                      </Link>
                    ) : l.onClick ? (
                      <button type="button" onClick={l.onClick} className="block w-full text-left hover:opacity-80">
                        {inner}
                      </button>
                    ) : (
                      inner
                    )}
                  </li>
                );
              })}
            </ol>
          )}
          {lines.length > NEXT_MAX && (
            <button type="button" onClick={() => setAll(true)} className="mt-1 inline-flex items-center gap-1 self-start text-body font-semibold text-ink hover:underline">
              {t("seeAll", { count: lines.length })}
              <ChevronRight aria-hidden className="size-4" />
            </button>
          )}
        </div>
      </div>
      <Sheet open={all} onClose={() => setAll(false)} title={t("nextUp")}>
        <ul className="flex flex-col gap-1">
          {lines.map((l) => (
            <li key={l.key}>
              <ComingRow line={l} now={now} dense />
            </li>
          ))}
        </ul>
      </Sheet>
    </section>
  );
}

// ─── Zone 2 ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** One of your Houses (Going · Hosting) as Explore's card: its status (never a payment), a chat button with the unread number. */
function YouHouseCard({ item, now }: { item: YouHouseItem; now: string }) {
  const t = useTranslations("you.zones");
  const th = useTranslations("houses.home");
  const store = useStore();
  const router = useRouter();
  const f = useFormat();
  const statusText = useStatusText();
  const taskLabel = useTaskLabel();
  const taskOf = useCardTask();
  const chatOf = useChatOf();
  const { stay, request } = item;
  const today = now.slice(0, 10);
  const hosting = stay.hostId === store.currentUserId;
  const going = request?.status === "accepted";
  // Money is only in Needs you (CLAUDE.md "You-Tab – drei Zonen"): a pay task never shows on a card.
  const raw = taskOf(stay, now);
  const task = raw && raw.kind !== "pay" && raw.kind !== "offer" ? raw : null;
  const status = task
    ? null
    : hosting
      ? th("tileCrewIn", { filled: crewInOf(store, stay), total: stay.spotsTotal })
      : going && stay.startDate > today
        ? t("checkIn", { date: f.day(stay.startDate) })
        : statusText(stay, now, request);
  const href = hosting ? hostManageHref(stay, task ? focusOfTask(task.kind) : undefined) : going ? areaHref(stay, task ? undefined : "chat", task ? focusOfTask(task.kind) : undefined) : `/house/${stay.slug}`;
  const chat = chatOf(stay);
  return (
    <HouseCard
      variant="shelf"
      footer="status"
      stay={stay}
      host={findUser(store, stay.hostId)}
      crew={getCrew(store, stay)}
      notch={hosting ? "you" : "host"}
      href={href}
      status={task ? <CardStatusAction onClick={() => router.push(href)}>{taskLabel(task, now)}</CardStatusAction> : <CardStatusChip>{status}</CardStatusChip>}
      menu={chat ? <ChatButton label={t("chatWith", { house: shortNameOf(stay) })} unread={chat.unread} href={chat.href} /> : undefined}
    />
  );
}

/** A saved search as a card of the same size: the place's photo (or calm), "Bali · Lisbon", "Mar · 1 month", "3 new". */
function SearchCard({ search, status, fresh }: { search: FindSearch; status: SearchStatus; fresh: number }) {
  const t = useTranslations("you.zones");
  const tStatus = useTranslations("explore.go.find.status");
  const tc = useTranslations("common.durationSteps");
  const monthName = useMonthName();
  const store = useStore();
  const photo = search.location.placeIds[0] ? getPlaceImage(search.location.placeIds[0], store.stays) : null;
  const where = search.location.labels.length ? search.location.labels.map((l) => l.split(",")[0]).join(" · ") : t("anywhere");
  const when = [search.months.length ? search.months.slice(0, 2).map((m) => monthName(m, "bare")).join(", ") : t("flexible"), search.durationStep ? tc(search.durationStep) : null].filter(Boolean).join(" · ");
  return (
    <Link href={`/go?search=${encodeURIComponent(search.id)}`} data-search-card={search.id} data-search-status={status} className="card-hover relative block aspect-4/5 w-full overflow-hidden rounded-(--card-radius) bg-(--fill)">
      {photo ? <Img src={photo} alt="" fill sizes="(min-width: 744px) 28vw, 85vw" className="object-cover" /> : <Compass aria-hidden className="absolute left-1/2 top-[40%] size-12 -translate-x-1/2 -translate-y-1/2 text-muted" strokeWidth={1.25} />}
      <span aria-hidden className={cn("absolute inset-0", photo && "bg-linear-to-t from-shade/75 via-shade/10 to-transparent")} />
      {fresh > 0 && <span className="absolute right-4 top-4 rounded-full bg-(--image-badge) px-3 py-1.5 text-small font-semibold text-white backdrop-blur-md">{t("fresh", { count: fresh })}</span>}
      <span className={cn("absolute inset-x-5 bottom-5 flex flex-col gap-0.5", photo ? "text-white" : "text-ink")}>
        <span className="text-small font-semibold uppercase tracking-[0.08em] opacity-80">{tStatus(status)}</span>
        <span className="text-card-title">{where}</span>
        <span className="text-small opacity-85">{when}</span>
      </span>
    </Link>
  );
}

/** Searches with the same places, months, length and themes are one (the newest kept). */
function mergeSearches(list: FindSearch[]): FindSearch[] {
  const seen = new Map<string, FindSearch>();
  for (const s of list) {
    const key = JSON.stringify([[...s.location.placeIds].sort(), [...s.months].sort(), s.durationStep, [...s.themes].sort()]);
    const had = seen.get(key);
    if (!had || s.updatedAt > had.updatedAt) seen.set(key, s);
  }
  return [...seen.values()].toSorted((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

function YourHousesZone({ going, hosting, drafts, money, now }: { going: YouHouseItem[]; hosting: YouHouseItem[]; drafts: { key: string; node: ReactNode }[]; money: YouMoney; now: string }) {
  const t = useTranslations("you.zones");
  const f = useFormat();
  const openEntry = useOpenHouseEntry();
  // The same searches as Find my people (lib/searchLifecycle.ts) – status and "N new" included, no copy of them.
  const all = useSearchStates(now.slice(0, 10));
  // Searches with the same places, months, length and themes are one card (the newest kept).
  const kept = new Set(mergeSearches(all.map((x) => x.search)).map((x) => x.id));
  const searches = all.filter((x) => kept.has(x.search.id));
  const counts: Record<HousesTab, number> = { going: going.length, hosting: hosting.length, searching: searches.length, drafts: drafts.length };
  const order: HousesTab[] = ["going", "hosting", "searching", "drafts"];
  const [picked, setPicked] = useState<HousesTab | null>(null);
  const tab = picked ?? order.find((k) => counts[k] > 0) ?? "going";
  const startHref = openEntry.href;
  // The last card: Hosting and Drafts start a House, Searching and Going find people.
  const newCard =
    tab === "hosting" || tab === "drafts" ? (
      <NextStepCard row={`you-${tab}`} href={startHref} icon={Plus} title={t("newHouse")} line={t("newHouseLine")} />
    ) : (
      <NextStepCard row={`you-${tab}`} href="/go" icon={Users} title={t("newSearch")} line={t("newSearchLine")} />
    );
  const cards: { key: string; node: ReactNode }[] =
    tab === "going"
      ? going.map((item) => ({ key: item.key, node: <YouHouseCard item={item} now={now} /> }))
      : tab === "hosting"
        ? hosting.map((item) => ({ key: item.key, node: <YouHouseCard item={item} now={now} /> }))
        : tab === "searching"
          ? searches.map(({ search: s, status, fresh }) => ({ key: s.id, node: <SearchCard search={s} status={status} fresh={fresh.length} /> }))
          : drafts;
  // A short line for Money: the next payout, else what's still to pay.
  const moneyLine = money.next ? t("moneyPayout", { amount: f.price(Math.round(money.next.amount), "EUR"), date: f.day(money.next.date) }) : money.toPay > 0 ? t("moneyToPay", { amount: f.price(Math.round(money.toPay), "EUR") }) : null;
  const empty: Record<HousesTab, { text: string; action: string; href: string }> = {
    going: { text: t("empty.going"), action: t("empty.goingAction"), href: "/" },
    hosting: { text: t("empty.hosting"), action: openEntry.allowed ? t("empty.hostingAction") : openEntry.label, href: startHref },
    searching: { text: t("empty.searching"), action: t("empty.searchingAction"), href: "/go" },
    drafts: { text: t("empty.drafts"), action: openEntry.allowed ? t("empty.hostingAction") : openEntry.label, href: startHref },
  };
  return (
    <section aria-labelledby="your-houses-title" data-you-houses className="flex flex-col gap-4">
      <div className="page-grid flex flex-col gap-3">
        <h2 id="your-houses-title" className="text-row text-ink">
          {t("yourHouses")}
        </h2>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <div role="tablist" aria-label={t("yourHouses")} className="flex flex-wrap gap-2">
            {order.map((k) => (
              <PanelCapsule key={k} on={tab === k} onClick={() => setPicked(k)} role="tab" aria-selected={tab === k} data-houses-tab={k}>
                {t(`tabs.${k}`)}
                <span className={cn("ml-1.5 tabular-nums", tab === k ? "opacity-70" : "text-muted")}>{counts[k]}</span>
              </PanelCapsule>
            ))}
          </div>
          <Link href="/money" data-you-money className="group inline-flex items-center gap-2 text-body font-semibold text-ink">
            <span>{t("money")}</span>
            {moneyLine && <span className="font-normal text-muted">{moneyLine}</span>}
            <ChevronRight aria-hidden className="size-4 transition-transform duration-150 group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>
      {cards.length === 0 ? (
        <div className="page-grid">
          <p data-houses-empty={tab} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-(--card-radius) bg-(--surface) p-5 text-body text-muted shadow-(--shadow-card)">
            {empty[tab].text}
            <Link href={empty[tab].href} className="inline-flex h-9 items-center rounded-full bg-(--chip-bg) px-4 text-nav font-medium text-ink hover:bg-(--chip-bg-hover)">
              {empty[tab].action}
            </Link>
          </p>
        </div>
      ) : (
        <Shelf variant="flat" hoverArrows top="mt-0">
          {[
            ...cards.map((c) => (
              <div key={c.key} className="explore-slide shrink-0">
                {c.node}
              </div>
            )),
            <div key="new" className="explore-slide shrink-0">
              {newCard}
            </div>,
          ]}
        </Shelf>
      )}
    </section>
  );
}

// ─── The two zones ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

export function YouZones({
  now,
  stay,
  isNow,
  lines,
  needKeys,
  going,
  hosting,
  drafts,
  money,
  before,
}: {
  now: string;
  /** The House you're in, else the next one */
  stay?: Stay;
  isNow: boolean;
  /** Every task and date (lib/upcoming.ts), sorted by date */
  lines: UpLine[];
  /** Which of the lines are Needs you (payments, join requests, the ID check) */
  needKeys: ReadonlySet<string>;
  going: YouHouseItem[];
  hosting: YouHouseItem[];
  drafts: { key: string; node: ReactNode }[];
  money: YouMoney;
  /** Above zone 1 (asked along on a group request) */
  before?: ReactNode;
}) {
  const t = useTranslations("you.zones");
  const unread = useUnreadChats();
  const icons: Record<string, LucideIcon> = { money: CreditCard, decide: UserPlus, setup: ShieldCheck, date: CalendarDays };
  // Needs you: the tasks with a deadline first (overdue, today, soon), then the unread chats, then the rest – five at most.
  const tasks: NeedLine[] = lines.filter((l) => needKeys.has(l.key)).map((l) => ({ key: l.key, title: l.text, house: l.house, due: l.dueAt ?? l.date, href: l.href, onClick: l.onClick, icon: icons[l.kind] ?? House }));
  const chats: NeedLine[] = unread.map((c) => ({ key: `chat-${c.thread.id}`, title: t("newMessages", { count: c.count }), house: c.title, href: `/messages/${c.thread.id}`, icon: MessageCircle, photo: c.photo, badge: c.count }));
  // An idea of yours with enough people in (CLAUDE.md "Explore – Ideas for you", mock): "Your idea has 4 people – who hosts?" → host it.
  const store = useStore();
  const tIdeas = useTranslations("houseIdeas");
  const ideaLines: NeedLine[] = store.currentUserId
    ? store.stays
        .filter((s) => s.isExample && interestedOf(s).includes(store.currentUserId!) && interestedOf(s).length >= IDEA_HOST_THRESHOLD)
        .map((s) => ({ key: `idea-${s.id}`, title: tIdeas("needsYou", { count: interestedOf(s).length }), house: s.title, href: startHref(s), icon: Lightbulb, photo: s.photos?.[0] }))
    : [];
  // New Houses for a search since it was last opened (mock): "2 new Houses for Bali · Feb" → that search's result.
  const searchStates = useSearchStates(now.slice(0, 10));
  const monthName = useMonthName();
  const searchLines: NeedLine[] = searchStates
    .filter((x) => x.fresh.length > 0)
    .map(({ search: s, fresh }) => ({
      key: `search-${s.id}`,
      title: t("newHousesFor", { count: fresh.length, summary: [s.location.labels.length ? s.location.labels.map((l) => l.split(",")[0]).join(", ") : t("anywhere"), s.months.length ? monthName([...s.months].sort()[0], "bare") : null].filter(Boolean).join(" · ") }),
      href: `/go?search=${encodeURIComponent(s.id)}`,
      icon: Compass,
      photo: fresh[0].photos?.[0],
    }));
  const soon = (l: NeedLine) => Boolean(l.due) && Date.parse(l.due!) - Date.parse(now) < SOON_MS;
  const byDue = (a: NeedLine, b: NeedLine) => (a.due ?? "9999").localeCompare(b.due ?? "9999");
  const needs = [...tasks.filter(soon).toSorted(byDue), ...chats, ...searchLines, ...ideaLines, ...tasks.filter((l) => !soon(l)).toSorted(byDue)].slice(0, NEEDS_MAX);
  // Next up: everything else, by date – nothing twice.
  const nextUp = lines.filter((l) => !needKeys.has(l.key));
  return (
    <div data-you-zones className="flex flex-col gap-(--section-gap)">
      {before}
      <div data-zone="now" className="page-grid grid gap-(--section-gap) md:grid-cols-2 md:gap-(--card-gap) split:gap-6">
        <NeedsYou lines={needs} now={now} />
        <NowNext stay={stay} isNow={isNow} lines={nextUp} now={now} />
      </div>
      {/* Once, dismissable: "Get the app" (never in the installed app) – above Your Houses. */}
      <GetAppBanner className="page-grid" />
      <YourHousesZone going={going} hosting={hosting} drafts={drafts} money={money} now={now} />
    </div>
  );
}
