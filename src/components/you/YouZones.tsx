"use client";

// The You tab's first two zones (CLAUDE.md "You-Tab – drei Zonen"): nothing twice.
//   Zone 1 "Now" – left "Needs you" (at most 5, the most urgent first: payments, join requests, unread chats, ID check; "All messages →"),
//   right ONE card "Now" + "Next up" (the House you're in or the next one, the next 3 dates as a timeline, "See all N →").
//   Zone 2 "Your Houses" – Going · Hosting · Searching · Drafts as capsules with their number, one row of Explore-sized cards running to the
//   right edge, a last "+ New" card; "€ Money →" with a short line beside the tabs. Payments stand only under Needs you, never on a card.
import { CountBadge } from "@/components/ui/CountBadge";
import { ArrowRight, ChevronRight, Compass, MessageCircle, Plus, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { MAX_ACTIVE_SEARCHES } from "@/config/go";
import { NEEDS_SHOWN } from "@/config/policies";
import { useNow } from "@/lib/useNow";
import { useEffect, useState, type ReactNode } from "react";
import { CardStatusChip, HouseCard } from "@/components/HouseCard";
import { useMonthName } from "@/components/explore/SearchFields";
import { useOpenHouseEntry } from "@/components/platform/useOpenHouseEntry";
import { useStatusText } from "@/components/yourhouses/houseStatus";
import { NextStepCard } from "@/components/yourhouses/NextStepCard";
import { Img } from "@/components/ui/Img";
import { Shelf } from "@/components/ui/Shelf";
import { useFormat } from "@/i18n/format";
import { getPlaceImage } from "@/lib/data/placeImage";
import { deleteFindSearch, saveFindSearch, type FindSearch, type SearchStatus } from "@/lib/findSearches";
import { MoreMenu } from "@/components/ui/MoreMenu";
import { useToast } from "@/components/ui/Toast";
import { useSearchStates } from "@/lib/searchLifecycle";
import { useCardTask } from "@/lib/needsYou";
import { houseHref } from "@/lib/houseTasks";
import { useNeedRows, type NeedRow } from "@/components/layout/header/NeedsDropdown";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { CAPSULE, CAPSULE_OFF, CAPSULE_ON } from "@/components/you/capsule";
import { shortNameOf } from "@/lib/shortName";
import { crewThreadId, findUser, getCrew, getCrewThread, isThreadUnread, settingsOf, useStore } from "@/lib/store";
import { isNewNeed, needsSnapshot } from "@/lib/needsSeen";
import { useNeedEntries } from "@/lib/useNeedEntries";
import type { JoinRequest, Stay } from "@/lib/types";
import { cn, openSpots } from "@/lib/utils";
import { TogetherHint } from "@/components/you/YouPeople";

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

type HousesTab = "all" | "going" | "hosting" | "searching" | "drafts";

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
      <CountBadge count={unread} />
    </button>
  );
}

// ─── Zone 1 ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** Who asks to join: at most 3 faces stacked, a 2px ring in the card's colour, "+n" for more. */
function FaceStack({ people }: { people: NonNullable<NeedRow["people"]> }) {
  const shown = people.slice(0, 3);
  const more = people.length - shown.length;
  return (
    <span data-need-faces className="flex shrink-0 items-center -space-x-2">
      {shown.map((p) => (
        <PersonPhoto key={p.id} src={p.src} alt="" name={p.name} size={32} className="size-8 rounded-full ring-2 ring-(--group-bg)" />
      ))}
      {more > 0 && <span className="grid size-8 place-items-center rounded-full bg-(--fill) text-nav-group font-semibold text-ink ring-2 ring-(--group-bg)">+{more}</span>}
    </span>
  );
}

/**
 * Needs you, the full width (CLAUDE.md "Houses-Tab auf zwei Bereiche"): the SAME rows as the Houses badge and its dropdown (useNeedRows) –
 * all of them, so the badge's number is this list's length. The action right in the line: one request → Accept · Decline; more → the
 * faces + "3 want to join" → the House page's requests; pay → "Pay" opens the pay sheet here; the rest → an arrow to the House page.
 * Overdue → due today → the rest. Empty: one line "You're all caught up".
 */
function NeedsYou({ rows, now, fresh }: { rows: NeedRow[]; now: string; fresh: ReadonlySet<string> }) {
  const t = useTranslations("you.zones");
  // More than NEEDS_SHOWN: the first ones and "Show all x" (opens in place).
  const [all, setAll] = useState(false);
  const shown = all ? rows : rows.slice(0, NEEDS_SHOWN);
  const store = useStore();
  const router = useRouter();
  const f = useFormat();
  const today = now.slice(0, 10);
  const dueOf = (due?: string): { label: string; red: boolean } | null => {
    if (!due) return null;
    if (due.slice(0, 10) < today) return { label: t("overdue"), red: true };
    if (due.slice(0, 10) === today) return { label: t("dueToday"), red: false };
    return { label: t("dueOn", { date: f.day(due) }), red: false };
  };
  const pill = "h-9 shrink-0 rounded-full border border-(--line) px-4 text-nav font-semibold text-ink transition-colors hover:border-ink/40 disabled:opacity-40";
  return (
    <section aria-labelledby="needs-you-title" data-needs-you className="page-grid flex flex-col gap-3">
      <h2 id="needs-you-title" className="text-row text-ink">
        {t("needsYou")}
      </h2>
      <div className="rounded-(--card-radius) bg-(--group-bg) p-3">
        {rows.length === 0 ? (
          <p data-needs-empty className="px-2 py-3 text-body text-muted">
            {t("needsEmpty")}
          </p>
        ) : (
          <ul className="flex flex-col">
            {shown.map((r) => {
              const due = dueOf(r.due);
              const Icon = r.icon;
              const head = (
                <>
                  {/* New since the last visit: a dot left of the icon – stays while the tab is open, gone on the next visit. */}
                  <span aria-hidden data-need-new={fresh.has(r.key) || undefined} className={cn("size-2 shrink-0 rounded-full", fresh.has(r.key) ? "bg-(--status-current)" : "bg-transparent")} />
                  {fresh.has(r.key) && <span className="sr-only">{t("newNeed")}</span>}
                  {r.people && r.people.length > 0 ? (
                    <FaceStack people={r.people} />
                  ) : (
                    <span data-need-icon className="grid size-10 shrink-0 place-items-center rounded-full bg-(--need-icon-bg) text-(color:--need-icon-fg)">
                      <Icon aria-hidden className="size-[18px]" strokeWidth={1.9} />
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-body font-medium text-ink">{r.text}</span>
                    {r.stay && <span className="block truncate text-small text-muted">{shortNameOf(r.stay)}</span>}
                  </span>
                  {due && (
                    <span data-due-tone={due.red ? "red" : "grey"} className={cn("shrink-0 text-small font-semibold", due.red ? "text-(--danger)" : "text-muted")}>
                      {due.label}
                    </span>
                  )}
                </>
              );
              const row = "flex min-h-14 w-full items-center gap-3 rounded-2xl px-2 py-2 text-left";
              if (r.kind === "request" && r.requestId) {
                const id = r.requestId;
                return (
                  <li key={r.key} data-need={r.key} className={cn(row, "flex-wrap")}>
                    <span className="flex min-w-0 flex-1 items-center gap-3">{head}</span>
                    <span className="flex gap-2">
                      <button type="button" disabled={!r.stay || openSpots(r.stay) < 1} onClick={() => store.acceptRequest(id)} className={pill}>
                        {t("accept")}
                      </button>
                      <button type="button" onClick={() => store.declineRequest(id)} className={pill}>
                        {t("decline")}
                      </button>
                    </span>
                  </li>
                );
              }
              if (r.kind === "pay" && r.stay) {
                const stay = r.stay;
                return (
                  <li key={r.key} data-need={r.key} className={row}>
                    {head}
                    {/* The pay sheet opens over this page (components/checkout/MoveInHost reads ?movein=). */}
                    {/* Its own classes, not `pill`: pill's text-ink won over the light text – dark on black, the button looked empty. */}
                    <button type="button" data-need-pay onClick={() => router.push(`/you?movein=${encodeURIComponent(stay.id)}`)} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-(--action-bg) px-4 text-nav font-semibold text-(color:--action-text) transition-colors hover:bg-(--action-hover)">
                      {t("payNow")}
                      <ArrowRight aria-hidden className="size-4 text-(color:--status-current)" strokeWidth={2.25} />
                    </button>
                  </li>
                );
              }
              return (
                <li key={r.key} data-need={r.key}>
                  <Link href={r.href} className={cn(row, "transition-colors duration-150 hover:bg-ink/5")}>
                    {head}
                    <ChevronRight aria-hidden className="size-4 shrink-0 text-muted" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        {!all && rows.length > NEEDS_SHOWN && (
          <button type="button" data-needs-show-all onClick={() => setAll(true)} className="mt-1 flex h-10 w-full items-center justify-center rounded-full text-nav font-semibold text-ink transition-colors hover:bg-ink/5">
            {t("showAllNeeds", { count: rows.length })}
          </button>
        )}
      </div>
    </section>
  );
}

/**
 * Opening the Houses tab marks Needs you as seen (CLAUDE.md "Houses-Badge = neue Needs-you-Einträge"): the entries new since the last visit
 * (lib/needsSeen.ts, read with the OLD mark) keep a dot for this visit, then the mark moves to now – the badge goes to 0. What comes in while
 * the tab is open is marked seen too (and gets its dot).
 */
function useFreshNeeds(): ReadonlySet<string> {
  const store = useStore();
  const entries = useNeedEntries();
  const now = useNow();
  const me = store.currentUserId;
  const settings = settingsOf(store.users.find((u) => u.id === me));
  const ready = Boolean(me) && now !== null && store.sessionRestored;
  // The mark as it was when the tab opened – kept for this visit (set once, during render, React's "previous render" pattern).
  const [baseline, setBaseline] = useState<{ at?: string; seen?: Record<string, string> } | null>(null);
  if (ready && baseline === null) setBaseline({ at: settings.lastSeenNeedsAt, seen: settings.seenNeeds });
  const snapshot = needsSnapshot(entries);
  const signature = JSON.stringify(snapshot);
  const markNeedsSeen = store.markNeedsSeen;
  useEffect(() => {
    if (!ready || now === null) return;
    // Opening the tab: seen now (CLAUDE.md "Houses-Badge = neue Needs-you-Einträge") – once per visit, and again when an entry comes in or changes
    // while it's open, so the badge stays 0. Not on every clock tick.
    markNeedsSeen(new Date(now).toISOString(), snapshot);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, me, signature]);
  if (!baseline || now === null) return EMPTY_KEYS;
  return new Set(entries.filter((e) => isNewNeed(e, baseline.at, baseline.seen, now)).map((e) => e.key));
}

const EMPTY_KEYS: ReadonlySet<string> = new Set();

// ─── Zone 2 ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** One of your Houses (Going · Hosting) as Explore's card (CLAUDE.md "Houses-Tab auf zwei Bereiche"): when it starts – "In 12 days",
 *  "Today", "Happening now" – as its status (no Next box any more), a request still waiting says so; a click opens the House page. */
function YouHouseCard({ item, now }: { item: YouHouseItem; now: string }) {
  const t = useTranslations("you.zones");
  const store = useStore();
  const statusText = useStatusText();
  const { stay, request } = item;
  const today = now.slice(0, 10);
  const hosting = stay.hostId === store.currentUserId;
  const inside = hosting || request?.status === "accepted";
  const days = Math.round((Date.parse(stay.startDate) - Date.parse(today)) / 86_400_000);
  const status = !inside ? statusText(stay, now, request) : stay.startDate > today ? t("inDays", { count: days }) : stay.endDate >= today ? t("happeningNow") : t("ended");
  return (
    <HouseCard
      variant="shelf"
      footer="status"
      stay={stay}
      host={findUser(store, stay.hostId)}
      crew={getCrew(store, stay)}
      notch={hosting ? "you" : "host"}
      href={houseHref(stay)}
      status={<CardStatusChip>{status}</CardStatusChip>}
    />
  );
}

/** A saved search as a card of the same size: the place's photo (or calm), "Bali · Lisbon", "Mar · 1 month", "3 new". The managing lives here
 *  (CLAUDE.md "Find my people – direkter Einstieg"): a tap opens its result; "···" Edit (step 1 filled in) · Pause/Resume · Delete (Undo).
 *  `highlight`: just finished in Find people ("Done") – a ring for a moment. */
function SearchCard({ search, status, fresh, highlight }: { search: FindSearch; status: SearchStatus; fresh: number; highlight?: boolean }) {
  const t = useTranslations("you.zones");
  const tStatus = useTranslations("explore.go.find.status");
  const tf = useTranslations("explore.go.find");
  const tc = useTranslations("common.durationSteps");
  const monthName = useMonthName();
  const store = useStore();
  const router = useRouter();
  const showToast = useToast();
  const photo = search.location.placeIds[0] ? getPlaceImage(search.location.placeIds[0], store.stays) : null;
  const where = search.location.labels.length ? search.location.labels.map((l) => l.split(",")[0]).join(" · ") : t("anywhere");
  const when = [search.months.length ? search.months.slice(0, 2).map((m) => monthName(m, "bare")).join(", ") : t("flexible"), search.durationStep ? tc(search.durationStep) : null].filter(Boolean).join(" · ");
  const remove = () => {
    const gone = deleteFindSearch(search.id);
    showToast(tf("deleted"), "done", undefined, { placement: "bottom", ms: 5000, action: gone ? { label: tf("undo"), onClick: () => saveFindSearch(gone) } : undefined });
  };
  return (
    <div className={cn("relative rounded-(--card-radius)", highlight && "ring-2 ring-ink ring-offset-4 ring-offset-(--bg) motion-safe:animate-[fade-in_400ms_ease-out]")} data-search-highlight={highlight || undefined}>
      <Link href={`/go?search=${encodeURIComponent(search.id)}`} data-search-card={search.id} data-search-status={status} className={cn("card-hover relative block aspect-4/5 w-full overflow-hidden rounded-(--card-radius) bg-(--fill)", (status === "paused" || status === "expired") && "opacity-75")}>
        {photo ? <Img src={photo} alt="" fill sizes="(min-width: 744px) 28vw, 85vw" className="object-cover" /> : <Compass aria-hidden className="absolute left-1/2 top-[40%] size-12 -translate-x-1/2 -translate-y-1/2 text-muted" strokeWidth={1.25} />}
        <span aria-hidden className={cn("absolute inset-0", photo && "bg-linear-to-t from-shade/75 via-shade/10 to-transparent")} />
        {fresh > 0 && <span className="absolute left-4 top-4 rounded-full bg-(--image-badge) px-3 py-1.5 text-small font-semibold text-white backdrop-blur-md">{t("fresh", { count: fresh })}</span>}
        <span className={cn("absolute inset-x-5 bottom-5 flex flex-col gap-0.5", photo ? "text-white" : "text-ink")}>
          <span className="text-nav font-semibold opacity-80">{tStatus(status)}</span>
          <span className="text-card-title">{where}</span>
          <span className="text-small opacity-85">{when}</span>
        </span>
      </Link>
      <span className="absolute right-3 top-3 z-10">
        <MoreMenu
          label={tf("searchMenu")}
          buttonClassName="grid size-9 place-items-center rounded-full bg-(--image-badge) text-on-image backdrop-blur-md"
          items={[
            { label: tf("menu.edit"), onSelect: () => router.push(`/go?search=${encodeURIComponent(search.id)}&edit=1`) },
            ...(status === "searching" ? [{ label: tf("menu.pause"), onSelect: () => saveFindSearch({ ...search, status: "paused" }) }] : status === "paused" ? [{ label: tf("menu.resume"), onSelect: () => { if (!saveFindSearch({ ...search, status: "searching" })) showToast(tf("liveFull", { count: MAX_ACTIVE_SEARCHES })); } }] : []),
            { label: tf("menu.delete"), onSelect: remove, danger: true },
          ]}
        />
      </span>
    </div>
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
  const counts: Record<HousesTab, number> = { all: going.length + hosting.length + searches.length + drafts.length, going: going.length, hosting: hosting.length, searching: searches.length, drafts: drafts.length };
  const order: HousesTab[] = ["all", "going", "hosting", "searching", "drafts"];
  const [picked, setPicked] = useState<HousesTab | null>(null);
  // "All" first (CLAUDE.md "You-Tab → Houses").
  const tab = picked ?? "all";
  const taskOf = useCardTask();
  // From Find people (?tab=searching&search=<id>, CLAUDE.md "Find my people – direkter Einstieg"): open Searching and ring that search –
  // read after the mount (the address isn't the server's to know here).
  const [highlightId, setHighlightId] = useState<string | null>(null);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.get("tab") !== "searching") return;
    const frame = requestAnimationFrame(() => {
      setPicked("searching");
      setHighlightId(q.get("search"));
      document.querySelector("[data-you-houses]")?.scrollIntoView({ block: "start", behavior: "smooth" });
    });
    return () => cancelAnimationFrame(frame);
  }, []);
  const startHref = openEntry.href;
  // The last card: Hosting and Drafts start a House, Searching and Going find people.
  const newCard =
    tab === "hosting" || tab === "drafts" ? (
      <NextStepCard row={`you-${tab}`} href={startHref} icon={Plus} title={t("newHouse")} line={t("newHouseLine")} />
    ) : (
      <NextStepCard row={`you-${tab}`} href="/go" icon={Users} title={t("newSearch")} line={t("newSearchLine")} />
    );
  // Every card with its status badge (Hosting · Going · Searching · Draft).
  // The order (CLAUDE.md "House-Verwaltung als Kachel-Seite" › Houses-Tab): running now → the next date → later → searching → drafts.
  type Card = { key: string; node: ReactNode; kind: "hosting" | "going" | "searching" | "draft"; action: boolean; date: string; rank: number };
  const today = now.slice(0, 10);
  const houseCards = (list: YouHouseItem[], kind: "hosting" | "going"): Card[] =>
    list.map((item) => {
      const task = taskOf(item.stay, now);
      const running = item.stay.startDate <= today && item.stay.endDate >= today;
      const past = item.stay.endDate < today;
      return { key: item.key, kind, node: <YouHouseCard item={item} now={now} />, action: Boolean(task), date: item.stay.startDate, rank: running ? 0 : past ? 2 : 1 };
    });
  const searchCards: Card[] = searches
    // The one just finished first.
    .toSorted((a, b) => Number(b.search.id === highlightId) - Number(a.search.id === highlightId))
    .map(({ search: s, status, fresh }) => ({ key: s.id, kind: "searching", node: <SearchCard search={s} status={status} fresh={fresh.length} highlight={s.id === highlightId} />, action: fresh.length > 0, date: s.months.toSorted()[0] ?? "9999", rank: 3 }));
  const draftCards: Card[] = drafts.map((d) => ({ ...d, kind: "draft", action: false, date: "9999-12", rank: 4 }));
  // All: first what waits for you (an open action), then by date; drafts last.
  const cards: Card[] =
    tab === "all"
      ? [...houseCards(going, "going"), ...houseCards(hosting, "hosting"), ...searchCards, ...draftCards].toSorted((a, b) => a.rank - b.rank || (a.rank === 2 ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)))
      : tab === "going"
        ? houseCards(going, "going")
        : tab === "hosting"
          ? houseCards(hosting, "hosting")
          : tab === "searching"
            ? searchCards
            : draftCards;
  // Costs (CLAUDE.md "Costs statt Money"): only one's own open amounts – hosts earn nothing here.
  const costsLine = money.toPay > 0 ? t("costsOpen", { amount: f.price(Math.round(money.toPay), "EUR") }) : null;
  // The filter capsules only from 6 cards – then small, beside the title.
  const filters = counts.all >= 6;
  const empty: Record<HousesTab, { text: string; action: string; href: string }> = {
    all: { text: t("empty.all"), action: t("empty.goingAction"), href: "/" },
    going: { text: t("empty.going"), action: t("empty.goingAction"), href: "/" },
    hosting: { text: t("empty.hosting"), action: openEntry.allowed ? t("empty.hostingAction") : openEntry.label, href: startHref },
    searching: { text: t("empty.searching"), action: t("empty.searchingAction"), href: "/go" },
    drafts: { text: t("empty.drafts"), action: openEntry.allowed ? t("empty.hostingAction") : openEntry.label, href: startHref },
  };
  return (
    <section aria-labelledby="your-houses-title" data-you-houses className="flex flex-col gap-4">
      <div className="page-grid flex flex-wrap items-center gap-x-4 gap-y-3">
        <h2 id="your-houses-title" className="text-row text-ink">
          {t("yourHouses")}
        </h2>
        {filters && (
          <div role="tablist" aria-label={t("yourHouses")} className="flex flex-wrap gap-1.5">
            {order.map((k) => (
              <button key={k} type="button" onClick={() => setPicked(k)} role="tab" aria-selected={tab === k} data-houses-tab={k} className={cn(CAPSULE, "h-8 px-3 text-small", tab === k ? CAPSULE_ON : CAPSULE_OFF)}>
                {t(`tabs.${k}`)}
                <span className={cn("ml-1 tabular-nums", tab === k ? "opacity-70" : "text-muted")}>{counts[k]}</span>
              </button>
            ))}
          </div>
        )}
        <Link href="/houses/costs" data-you-costs className="group ml-auto inline-flex items-center gap-2 text-body font-semibold text-ink">
          <span>{t("costs")}</span>
          {costsLine && <span className="font-normal text-muted">{costsLine}</span>}
          <ChevronRight aria-hidden className="size-4 transition-transform duration-150 group-hover:translate-x-0.5" />
        </Link>
      </div>
      {cards.length === 0 ? (
        <div className="page-grid">
          <p data-houses-empty={tab} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-(--card-radius) bg-(--surface) p-5 text-body text-muted shadow-(--shadow-card)">
            {empty[tab].text}
            <Link href={empty[tab].href} className={cn(CAPSULE, CAPSULE_OFF)}>
              {empty[tab].action}
            </Link>
          </p>
        </div>
      ) : (
        <Shelf variant="flat" hoverArrows top="mt-0">
          {[
            ...cards.map((c) => (
              <div key={c.key} data-house-kind={c.kind} className="explore-slide relative shrink-0">
                {c.node}
                {/* The status – what this card is to you – as a small calm badge on the photo, top right (CLAUDE.md "Badges vereinheitlicht");
                    beside the "···" of a search or a draft. No chat button on these cards: unread is in Needs you and the notch. */}
                <span data-house-badge className={cn("pointer-events-none absolute top-3 z-20 rounded-full bg-(--image-badge) px-2.5 py-1 text-small font-semibold text-on-image backdrop-blur-md", c.kind === "searching" || c.kind === "draft" ? "right-14" : "right-3")}>
                  {t(`badge.${c.kind}`)}
                </span>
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
  going,
  hosting,
  drafts,
  money,
  before,
}: {
  now: string;
  going: YouHouseItem[];
  hosting: YouHouseItem[];
  drafts: { key: string; node: ReactNode }[];
  money: YouMoney;
  /** Above Needs you (asked along on a group request) */
  before?: ReactNode;
}) {
  // Needs you = the badge's entries (lib/useNeedEntries.ts via useNeedRows): ALL open ones, until they're done.
  const rows = useNeedRows();
  const fresh = useFreshNeeds();
  return (
    <div data-you-zones className="flex flex-col gap-(--section-gap)">
      {before}
      <NeedsYou rows={rows} now={now} fresh={fresh} />
      {/* Your people moved to Find people (CLAUDE.md "Your people im Find-people-Tab"): here only the one line, when there is one. */}
      <TogetherHint className="page-grid -mb-(--section-gap) pb-4" />
      <YourHousesZone going={going} hosting={hosting} drafts={drafts} money={money} now={now} />
    </div>
  );
}
