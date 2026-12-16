"use client";

import { ProfileTrigger } from "@/components/profile/ProfileModal";
import { ChevronLeft, ChevronRight, MessageCircle, Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { MEDIA } from "@/config/breakpoints";
import { useMediaQuery } from "@/lib/useMediaQuery";
import { usePlanTogether } from "@/components/people/InviteToHousePanel";
import { useInForLine } from "@/components/InFor";
import { Button } from "@/components/ui/ActionButton";
import { EmptyState } from "@/components/ui/EmptyState";
import { MoreMenu } from "@/components/ui/MoreMenu";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { useToast } from "@/components/ui/Toast";
import { activeInForOf } from "@/lib/inFor";
import { openInviteFriends } from "@/lib/inviteFriends";
import { crewThreadId } from "@/lib/links";
import { currentHouseOf } from "@/lib/metrics/profile";
import { placeShortOf, shortNameOf } from "@/lib/shortName";
import { isCrewMember, settingsOf, useStore } from "@/lib/store";
import type { Stay, User } from "@/lib/types";
import { useNow } from "@/lib/useNow";
import { cn, firstName } from "@/lib/utils";
import { friendsOf } from "@/lib/yourPeople";
import { PeopleInvites } from "@/components/people/Suggestions";

/** One person in Your people: how you're connected and what's ahead for them. */
interface Person {
  user: User;
  /** The Houses you both were in (host or crew), the most recent first – empty: met in person. */
  shared: Stay[];
  /** When you last lived together (ISO) – the sort after plans. */
  lastTogether: string;
}

/**
 * /people (CLAUDE.md "Your people kompakt"): "‹ Profile" (the installed web app has no browser back), "Your people · {n}", the search on the
 * right (name or House). Every person exactly once, no grouping by House: first the people with plans (a running "In for"), then the most
 * recently together, then the ones met in person. Compact cards, three a row from 1100px.
 */
/**
 * The People page's content, on your own profile under the Spotlight (CLAUDE.md "Eigenes Profil als scrollbare Seite") – the same components
 * in the same order: "Your people · {n}" with the search, the invites, the people's cards, the suggestions' rows. No page of its own (/people
 * leads to /profile#spotlight).
 */
export function PeopleContent({ belowTitle, compact = false, last = [] }: { /** Right under the section's heading (People's view switch) */ belowTitle?: ReactNode; /** You (CLAUDE.md "You-Tab"): "All people (n)", one row and "Show all" */ compact?: boolean; /** Shown above on the page already: at the end of the list, so the first row has nobody twice */ last?: readonly string[] } = {}) {
  const t = useTranslations("people.page");
  const store = useStore();
  // The one clock (lib/useNow.ts – in dev with the Clock's time travel).
  const now = useNow();
  const today = now === null ? null : new Date(now).toISOString().slice(0, 10);
  const showToast = useToast();
  const me = store.currentUserId;
  const settings = settingsOf(store.users.find((u) => u.id === me));
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState(false);
  const needle = query.trim().toLowerCase();

  // Blocked either way and the ones I removed – silently gone from every list.
  const gone = useMemo(
    () => new Set([...settings.blockedUserIds, ...(settings.removedPeopleIds ?? []), ...(me ? store.users.filter((u) => settingsOf(u).blockedUserIds.includes(me)).map((u) => u.id) : [])]),
    [store.users, me, settings.blockedUserIds, settings.removedPeopleIds],
  );

  // Your people, each once: lived together (automatic) + met in person (QR or link).
  const people = useMemo<Person[]>(() => {
    if (!me) return [];
    const byId = new Map<string, Person>();
    const sharedWith = (other: string) =>
      store.stays
        .filter((s) => !s.isExample && (s.hostId === me || isCrewMember(store, s, me)) && (s.hostId === other || isCrewMember(store, s, other)))
        .toSorted((a, b) => b.startDate.localeCompare(a.startDate));
    for (const entry of store.livedWith) {
      if (entry.userId !== me || gone.has(entry.otherUserId)) continue;
      const user = store.users.find((u) => u.id === entry.otherUserId);
      if (!user || user.deletedAt) continue;
      const known = byId.get(user.id);
      if (known) {
        if (entry.endedAt > known.lastTogether) known.lastTogether = entry.endedAt;
      } else byId.set(user.id, { user, shared: sharedWith(user.id), lastTogether: entry.endedAt });
    }
    for (const user of friendsOf(store, me)) {
      if (gone.has(user.id) || user.deletedAt || byId.has(user.id)) continue;
      byId.set(user.id, { user, shared: sharedWith(user.id), lastTogether: "" });
    }
    return [...byId.values()];
  }, [store, me, gone]);

  const hasPlans = (u: User) => Boolean(today && activeInForOf(store.inFor, u.id, today).length > 0);
  const later = (u: User) => Number(last.includes(u.id));
  const sorted = people.toSorted((a, b) => later(a.user) - later(b.user) || Number(hasPlans(b.user)) - Number(hasPlans(a.user)) || b.lastTogether.localeCompare(a.lastTogether));
  const shown = sorted.filter((p) => !needle || p.user.name.toLowerCase().includes(needle) || p.shared.some((s) => shortNameOf(s).toLowerCase().includes(needle) || s.title.toLowerCase().includes(needle)));

  const remove = (user: User) => {
    store.removePerson(user.id);
    showToast(t("removed", { name: firstName(user) }));
  };

  return (
    <section data-your-people aria-labelledby="your-people-title">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 id="your-people-title" className="text-row text-ink">{compact ? t("titleAll", { count: people.length }) : t("titleCount", { count: people.length })}</h2>
        {/* The search: a filled capsule field, no border – name or House name. */}
        <label className="relative w-full md:w-80">
          <Search aria-hidden className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("search")}
            aria-label={t("search")}
            className="h-11 w-full rounded-full bg-surface pl-11 pr-4 text-body text-ink placeholder:text-muted outline-none focus-visible:ring-2 focus-visible:ring-(--focus-ring)"
          />
        </label>
      </div>
      {belowTitle}
      {/* Invites from people beyond Your people (CLAUDE.md "Your people: vier Kreise", 6). */}
      <PeopleInvites />
      {people.length === 0 ? (
        <div className="mt-10">
          <EmptyState
            title={t("empty.lived.title")}
            description={t("empty.lived.text")}
            action={
              <Button onClick={openInviteFriends} variant="secondary">
                {t("connect")}
              </Button>
            }
          />
        </div>
      ) : shown.length === 0 ? (
        <p className="mt-10 text-muted">{t("noMatch")}</p>
      ) : compact && !expanded && !needle ? (
        // You: one row of people, the rest behind "Show all" (a search shows every match).
        <div className="mt-6 flex flex-col items-start gap-4">
          <ul className="grid w-full gap-x-8 gap-y-4 md:grid-cols-2 split:grid-cols-3">
            {shown.slice(0, COMPACT_ROW).map((p) => (
              <PersonCard key={p.user.id} person={p} today={today} onRemove={() => remove(p.user)} />
            ))}
          </ul>
          {shown.length > COMPACT_ROW && (
            <button type="button" data-show-all onClick={() => setExpanded(true)} className="text-small font-semibold text-ink underline-offset-4 hover:underline">
              {t("showAll", { count: shown.length })}
            </button>
          )}
        </div>
      ) : (
        <GridPager key={needle} items={shown} maxPages={MAX_PAGES} seeAll={{ href: "/profile#spotlight", count: people.length }} render={(p) => <PersonCard key={p.user.id} person={p} today={today} onRemove={() => remove(p.user)} />} />
      )}
    </section>
  );
}

/**
 * One person (CLAUDE.md "Profil unterer Bereich ruhig"): no card – avatar 64px, the name (bold), "now {place} · n Houses" (or "Met in person"),
 * the next trip in orange with ✈ only when there is one. No country. The chat symbol and "···" only on hover (always on touch), the hover a
 * soft surface with radius 16; the whole row opens the profile.
 */
function PersonCard({ person, today, onRemove }: { person: Person; today: string | null; onRemove: () => void }) {
  const t = useTranslations("people.page");
  const tEntries = useTranslations("openEntries");
  const store = useStore();
  const router = useRouter();
  const line = useInForLine();
  const { user, shared } = person;
  const name = firstName(user);
  const inFor = today ? activeInForOf(store.inFor, user.id, today)[0] : undefined;
  const current = today ? currentHouseOf(store, user.id, today) : undefined;
  // Where they are now: only while in a House, and only as their "Show where I am" allows (city · country · hidden).
  const mode = user.privacy?.showWhere ?? "country";
  const nowPlace = current && mode !== "hidden" ? (mode === "city" ? placeShortOf(current) : current.location.country) : null;
  const latest = shared[0];
  const menuRef = useRef<HTMLDivElement>(null);
  const plan = usePlanTogether(user, today, menuRef, "end");
  const message = () => router.push(latest ? `/messages/${crewThreadId(latest.id)}` : `/messages/${store.openPersonThread(user.id)}`);
  const status = shared.length === 0 ? t("metInPerson") : nowPlace ? t("nowHouses", { now: nowPlace, count: shared.length }) : t("housesCount", { count: shared.length });
  return (
    <li data-person-card={user.id} className="group relative -m-2 flex min-w-0 items-center gap-4 rounded-2xl p-2 transition-colors duration-150 hover:bg-ink/5">
      <ProfileTrigger userId={user.id} aria-label={name} className="absolute inset-0 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--focus-ring)" />
      <PersonPhoto src={user.photos[0]} alt="" name={user.name} size={64} className="size-16 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-body font-semibold text-ink">{name}</p>
        <p className="truncate text-small text-muted">{status}</p>
        {inFor && <p className="truncate text-small font-medium text-accent">✈ {line(inFor)}</p>}
      </div>
      <div className="relative z-10 flex shrink-0 items-center gap-1 opacity-0 transition-opacity duration-150 group-focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100">
        <button type="button" onClick={message} aria-label={t("messageTo", { name })} className="grid size-9 place-items-center rounded-full text-ink transition-colors duration-150 hover:bg-ink/10">
          <MessageCircle aria-hidden className="size-[18px]" strokeWidth={1.75} />
        </button>
        <div ref={menuRef}>
          <MoreMenu items={[{ label: tEntries("planWith", { name }), onSelect: plan.start }, { label: t("remove"), onSelect: onRemove, danger: true }]} label={t("options", { name })} />
        </div>
        {plan.panel}
      </div>
    </li>
  );
}

/** You's compact list: one row (three from 1100px). */
const COMPACT_ROW = 3;
/** Rows a page (CLAUDE.md "Your people als blätterbares Raster"); at most this many pages. */
const PAGE_ROWS = 4;
const MAX_PAGES = 5;

/**
 * Your people as a grid you page through: 3 columns × 4 rows a page from 1100px (below 2 × 4); swipe or scroll sideways, it snaps a page at a
 * time; arrows left and right (on the grid's middle), dots under it. At most 5 pages – with more people the last tile is "See all {n} →"
 * (for now /people). The search filters over everyone and starts on page 1 (the pager is keyed by the search).
 */
export function GridPager<T>({ items: people, maxPages, seeAll, render }: { items: T[]; maxPages: number; /** With more than fit: the last tile "See all {count} →" */ seeAll?: { href: string; count: number }; render: (item: T) => ReactNode }) {
  const t = useTranslations("people.page");
  const tShelf = useTranslations("explore.collections");
  const desktop = useMediaQuery(MEDIA.desktop);
  const cols = desktop ? 3 : 2;
  const perPage = cols * PAGE_ROWS;
  const capacity = perPage * maxPages;
  const more = Boolean(seeAll) && people.length > capacity;
  const shown = more ? people.slice(0, capacity - 1) : people.slice(0, capacity);
  const tiles: ({ kind: "person"; p: T } | { kind: "all" })[] = [...shown.map((p) => ({ kind: "person" as const, p })), ...(more ? [{ kind: "all" as const }] : [])];
  const pages = Array.from({ length: Math.ceil(tiles.length / perPage) }, (_, i) => tiles.slice(i * perPage, (i + 1) * perPage));
  const scroller = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(0);
  const onScroll = () => {
    const el = scroller.current;
    if (el) setPage(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
  };
  const go = (to: number) => {
    const el = scroller.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left: Math.max(0, Math.min(pages.length - 1, to)) * el.clientWidth, behavior: reduce ? "auto" : "smooth" });
  };
  const arrow = "absolute top-1/2 z-10 hidden size-10 -translate-y-1/2 place-items-center rounded-full bg-(--fill) text-ink transition-colors duration-150 hover:bg-ink/10 md:grid pointer-coarse:hidden";
  return (
    <div data-people-pager className="relative mt-8">
      <div ref={scroller} onScroll={onScroll} className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {pages.map((tilesOfPage, i) => (
          <ul key={i} aria-label={t("pageOf", { page: i + 1, count: pages.length })} className={cn("grid w-full shrink-0 snap-start content-start gap-x-(--card-gap) gap-y-8 p-2", desktop ? "grid-cols-3" : "grid-cols-2")}>
            {tilesOfPage.map((tile) =>
              tile.kind === "person" ? (
                render(tile.p)
              ) : (
                <li key="all" className="flex items-center">
                  <Link href={seeAll?.href ?? "/profile#spotlight"} className="inline-flex items-center gap-1 rounded-full px-3 py-2 text-body font-semibold text-ink transition-colors duration-150 hover:bg-ink/5">
                    {t("seeAll", { count: seeAll?.count ?? people.length })} →
                  </Link>
                </li>
              ),
            )}
          </ul>
        ))}
      </div>
      {pages.length > 1 && (
        <>
          {page > 0 && (
            <button type="button" onClick={() => go(page - 1)} aria-label={tShelf("scrollBack")} className={cn(arrow, "-left-5")}>
              <ChevronLeft aria-hidden className="size-5" />
            </button>
          )}
          {page < pages.length - 1 && (
            <button type="button" onClick={() => go(page + 1)} aria-label={tShelf("scrollOn")} className={cn(arrow, "-right-5")}>
              <ChevronRight aria-hidden className="size-5" />
            </button>
          )}
          <div className="mt-4 flex justify-center gap-2">
            {pages.map((_, i) => (
              <button key={i} type="button" onClick={() => go(i)} aria-label={t("pageOf", { page: i + 1, count: pages.length })} aria-current={i === page ? "page" : undefined} data-tap="none" className={cn("size-2 rounded-full transition-colors duration-150", i === page ? "bg-ink" : "bg-ink/20 hover:bg-ink/40")} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
