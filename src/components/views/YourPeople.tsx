"use client";

import { ChevronLeft, Search } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { RequireLogin } from "@/components/auth/RequireLogin";
import { againHref, inviteHref } from "@/components/create/model";
import { withEntry } from "@/config/open-house-entries";
import { useRouter } from "next/navigation";
import { useInForLine } from "@/components/InFor";
import { InviteSheet } from "@/components/InviteSheet";
import { Button } from "@/components/ui/ActionButton";
import { EmptyState } from "@/components/ui/EmptyState";
import { Img } from "@/components/ui/Img";
import { MoreMenu, type MoreMenuItem } from "@/components/ui/MoreMenu";
import { PanelCapsule } from "@/components/ui/PanelCapsule";
import { CapsuleGroup } from "@/components/ui/CapsuleGroup";
import { ConfirmRow } from "@/components/people/ConfirmLivedWith";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { useToast } from "@/components/ui/Toast";
import { useFormat } from "@/i18n/format";
import { activeInForOf } from "@/lib/inFor";
import { openInviteFriends } from "@/lib/inviteFriends";
import { canInvite } from "@/lib/invites";
import { crewThreadId } from "@/lib/links";
import { currentHouseOf } from "@/lib/metrics/profile";
import { profileHref } from "@/lib/privacy";
import { placeShortOf, shortNameOf } from "@/lib/shortName";
import { getCrew, isCrewMember, settingsOf, useStore } from "@/lib/store";
import type { Stay, User } from "@/lib/types";
import { useNow } from "@/lib/useNow";
import { cn, firstName, housePhotos } from "@/lib/utils";
import { blockedEitherWay, friendsOf } from "@/lib/yourPeople";

type Tab = "lived" | "friends";
const TABS: readonly Tab[] = ["lived", "friends"];
/** Within Lived with: the people, or the Houses (the crews as groups). */
type LivedView = "people" | "houses";
/** The filter in the URL (`?tab=friends`; Lived with without one – also the old `?tab=people|saved`; `?tab=crews` is Lived with › Houses). */
const tabOfParam = (value: string | null): Tab => (value === "friends" ? value : "lived");
const YEAR_MS = 365 * 86_400_000;

/** Statuses that mean the person is already in, invited to or asking for a House. */
const TAKEN = ["invited", "pending", "accepted", "waitlisted", "waitlist_requested"];

/** The cards: 3–4 a row on desktop (310px at least – four at 1440, never five up to 1600), two on tablets, one on phones. */
const GRID = "grid grid-cols-[repeat(auto-fill,minmax(min(310px,100%),1fr))] gap-(--card-gap)";

interface Group {
  house: Stay;
  endedAt: string;
  people: User[];
}

/**
 * /people (CLAUDE.md "Netzwerk im Profil", the page grid): "‹ Profile", the title, the search as a filled capsule field; the filters as capsules
 * Lived with · Friends · Saved · Crews (`?tab=`; Lived with also by country, `?country=`). People as cards in a grid – photo, name, "Now in …",
 * "In for …", "{n} Houses together · {House}", "Message" and "···" (Invite to a House · Remove). Lived with grouped by House under a small head.
 * What you're in for and Nearby live on the profile now. Every list private; Remove is silent (nobody is told).
 */
export function YourPeople() {
  const t = useTranslations("people.page");
  return (
    <RequireLogin title={t("loginTitle")} description={t("loginDescription")}>
      <PeopleContent />
    </RequireLogin>
  );
}

function PeopleContent() {
  const t = useTranslations("people.page");
  const store = useStore();
  // The one clock (lib/useNow.ts – in dev with the Clock's time travel, e.g. +1 year for the anniversary).
  const now = useNow();
  const today = now === null ? null : new Date(now).toISOString().slice(0, 10);
  const showToast = useToast();
  const me = store.currentUserId;
  const meUser = store.users.find((u) => u.id === me);
  const settings = settingsOf(meUser);

  // The filter lives in the URL, read after hydration (the first render is always Lived with, like the server).
  const [tab, setTab] = useState<Tab>("lived");
  const [livedView, setLivedView] = useState<LivedView>("people");
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the URL is only readable after hydration
    setTab(tabOfParam(params.get("tab")));
    setLivedView(params.get("tab") === "crews" || params.get("view") === "houses" ? "houses" : "people");
  }, []);
  const writeUrl = (next: Tab, view: LivedView) => {
    const url = new URL(window.location.href);
    if (next === "lived") url.searchParams.delete("tab");
    else url.searchParams.set("tab", next);
    if (next === "lived" && view === "houses") url.searchParams.set("view", "houses");
    else url.searchParams.delete("view");
    url.searchParams.delete("country");
    window.history.replaceState(window.history.state, "", url);
  };
  const chooseTab = (next: Tab) => {
    setTab(next);
    setQuery("");
    writeUrl(next, livedView);
  };
  const chooseView = (view: LivedView) => {
    setLivedView(view);
    writeUrl(tab, view);
  };

  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();

  // Blocked either way and the ones I removed – silently gone from every list.
  const gone = useMemo(
    () => new Set([...settings.blockedUserIds, ...(settings.removedPeopleIds ?? []), ...(me ? store.users.filter((u) => settingsOf(u).blockedUserIds.includes(me)).map((u) => u.id) : [])]),
    [store.users, me, settings.blockedUserIds, settings.removedPeopleIds],
  );

  // Lived with: every past crew of mine, one group per House, the most recent first.
  const lived = useMemo(() => {
    if (!me) return [] as Group[];
    const byHouse = new Map<string, Group>();
    for (const entry of store.livedWith) {
      if (entry.userId !== me || gone.has(entry.otherUserId)) continue;
      const user = store.users.find((u) => u.id === entry.otherUserId);
      const house = store.stays.find((s) => s.id === entry.houseId);
      if (!user || !house || user.deletedAt) continue;
      const group = byHouse.get(house.id) ?? { house, endedAt: entry.endedAt, people: [] };
      if (!group.people.some((p) => p.id === user.id)) group.people.push(user);
      if (entry.endedAt > group.endedAt) group.endedAt = entry.endedAt;
      byHouse.set(house.id, group);
    }
    return [...byHouse.values()].toSorted((a, b) => b.endedAt.localeCompare(a.endedAt));
  }, [store.livedWith, store.users, store.stays, me, gone]);

  const friends = useMemo(() => (me ? friendsOf(store, me).filter((u) => !gone.has(u.id) && !u.deletedAt) : []), [store, me, gone]);
  // Saved profiles (UserSettings.savedPeopleIds) stay in the data but aren't shown here any more (CLAUDE.md "Netzwerk – Navigation vereinfacht").

  // Crews: every past House of mine (host or crew), the people in it (blocked and deleted left out) – it stays as a group.
  const crews =
    me && today
      ? store.stays
          .filter((s) => s.endDate < today && !s.isExample && (s.status === "published" || s.status === "booked" || s.status === "completed") && isCrewMember(store, s, me))
          .map((house) => ({ house, people: getCrew(store, house).filter((u) => u.id !== me && !gone.has(u.id) && !blockedEitherWay(store, me, u.id) && !u.deletedAt) }))
          .toSorted((a, b) => b.house.endDate.localeCompare(a.house.endDate))
      : [];

  // My Houses with a free spot someone could be invited to (not one they're in or asking for already).
  const invitableFor = (user: User): Stay[] =>
    me && today
      ? store.stays
          .filter((s) => canInvite(store, s, me, today) && !isCrewMember(store, s, user.id) && !store.joinRequests.some((r) => r.stayId === s.id && r.userId === user.id && TAKEN.includes(r.status)))
          .toSorted((a, b) => a.startDate.localeCompare(b.startDate))
      : [];
  const [inviteTarget, setInviteTarget] = useState<User | null>(null);
  const [inviteOpen, setInviteOpen] = useState(false);

  const matches = (user: User, house?: Stay) => !needle || user.name.toLowerCase().includes(needle) || (house ? shortNameOf(house).toLowerCase().includes(needle) : false);
  const shownGroups = lived.map((g) => ({ ...g, people: g.people.filter((u) => matches(u, g.house)) })).filter((g) => g.people.length > 0);
  const shownList = friends.filter((u) => matches(u));
  const shownCrews = crews.filter((c) => !needle || shortNameOf(c.house).toLowerCase().includes(needle) || c.people.some((u) => u.name.toLowerCase().includes(needle)));
  const livedCount = new Set(lived.flatMap((g) => g.people.map((u) => u.id))).size;
  const houses = tab === "lived" && livedView === "houses";
  const count = tab === "friends" ? friends.length : houses ? crews.length : lived.length;
  const nothingShown = tab === "friends" ? shownList.length === 0 : houses ? shownCrews.length === 0 : shownGroups.length === 0;

  const remove = (user: User) => {
    store.removePerson(user.id);
    showToast(t("removed", { name: firstName(user) }));
  };
  const card = (user: User, key: string) => (
    <PersonCard
      key={key}
      user={user}
      today={today}
      canInviteTo={invitableFor(user).length > 0}
      onInvite={() => {
        setInviteTarget(user);
        setInviteOpen(true);
      }}
      onRemove={() => remove(user)}
    />
  );

  return (
    <div data-your-people className="page-grid pb-16 pt-(--section-gap)">
      <Link href="/profile" className="-ml-1.5 inline-flex min-h-11 items-center gap-0.5 text-body text-ink">
        <ChevronLeft aria-hidden className="size-5" />
        {t("backProfile")}
      </Link>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-h1 text-ink">{t("title")}</h1>
        {/* The search: a filled capsule field, no border. */}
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
      {/* Housemates waiting for your confirmation – one white line on top, no window (CLAUDE.md "Netzwerk – Navigation vereinfacht"). */}
      <ConfirmRow className="mt-6" />
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label={t("tabsLabel")} className="tab-scroll flex gap-2">
          {TABS.map((value) => (
            <PanelCapsule key={value} on={tab === value} aria-pressed={tab === value} onClick={() => chooseTab(value)} className="shrink-0">
              {t(`tabsCount.${value}`, { count: value === "lived" ? livedCount : friends.length })}
            </PanelCapsule>
          ))}
        </div>
        {/* Within Lived with: People | Houses (the crews as groups – chat, album, Do it again). */}
        {tab === "lived" && (
          <CapsuleGroup size="sm" label={t("livedViewLabel")} value={livedView} onChange={chooseView} options={[{ value: "people", content: t("livedView.people") }, { value: "houses", content: t("livedView.houses") }]} />
        )}
      </div>
      {count === 0 ? (
        <div className="mt-10">
          {/* Empty: what shows up here and when – with the way to a first House. */}
          <EmptyState
            title={t(`empty.${houses ? "crews" : tab}.title`)}
            description={t(`empty.${houses ? "crews" : tab}.text`)}
            action={
              tab === "friends" ? (
                <Button onClick={openInviteFriends} variant="secondary">
                  {t("inviteFriends")}
                </Button>
              ) : (
                <Button href="/explore" variant="secondary">
                  {t("explore")}
                </Button>
              )
            }
          />
        </div>
      ) : nothingShown ? (
        <p className="mt-10 text-muted">{t("noMatch")}</p>
      ) : houses ? (
        <ul className={cn("mt-8", GRID)}>
          {shownCrews.map((c) => (
            <CrewItem key={c.house.id} house={c.house} people={c.people} now={now ?? 0} />
          ))}
        </ul>
      ) : tab === "lived" ? (
        <div className="mt-8 flex flex-col gap-(--section-gap)">
          {shownGroups.map((g) => (
            <section key={g.house.id} aria-label={shortNameOf(g.house)}>
              <GroupHead house={g.house} />
              <ul className={cn("mt-3", GRID)}>{g.people.map((u) => card(u, `${g.house.id}-${u.id}`))}</ul>
            </section>
          ))}
        </div>
      ) : (
        <ul className={cn("mt-8", GRID)}>{shownList.map((u) => card(u, u.id))}</ul>
      )}

      {inviteTarget && (
        <InviteSheet key={inviteTarget.id} houses={invitableFor(inviteTarget)} open={inviteOpen} onClose={() => setInviteOpen(false)} preselect={[inviteTarget.id]} />
      )}
    </div>
  );
}

/** A small section head: the House photo 32px, its short name · dates – a link to the House. */
function GroupHead({ house, large = false }: { house: Stay; large?: boolean }) {
  const store = useStore();
  const format = useFormat();
  const host = store.users.find((u) => u.id === house.hostId);
  const photo = housePhotos(house, host)[0];
  return (
    <Link href={`/h/${house.id}`} className="group/head inline-flex max-w-full items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--focus-ring)">
      <span className={cn("relative block shrink-0 overflow-hidden bg-surface-2", large ? "size-12 rounded-[14px]" : "size-8 rounded-[10px]")}>
        {photo && <Img src={photo} alt="" fill sizes={large ? "48px" : "32px"} className="object-cover" />}
      </span>
      <span className="min-w-0 truncate text-body text-ink">
        <span className="font-semibold group-hover/head:underline">{shortNameOf(house)}</span>
        <span className="text-muted"> · {format.stayDates(house)}</span>
      </span>
    </Link>
  );
}

/**
 * One person as a card (the card piece: white, radius 24, no border): photo, first name, "Now in …" (from a House they're in right now),
 * "In for …", "{n} Houses together · {House}"; at the foot the capsule "Message" (the crew chat of your most recent shared House – no free
 * direct chats, DIRECT_MESSAGE_POLICY) and "···" with "Invite to a House" and "Remove" (red).
 */
function PersonCard({ user, today, canInviteTo, onInvite, onRemove }: { user: User; today: string | null; canInviteTo: boolean; onInvite: () => void; onRemove: () => void }) {
  const t = useTranslations("people.page");
  const tEntries = useTranslations("openEntries");
  const router = useRouter();
  const store = useStore();
  const line = useInForLine();
  const inFor = today ? activeInForOf(store.inFor, user.id, today)[0] : undefined;
  const current = today ? currentHouseOf(store, user.id, today) : undefined;
  const name = firstName(user);
  // The Houses you both were in (host or crew), the most recent first.
  const me = store.currentUserId;
  const shared = me
    ? store.stays
        .filter((stay) => (stay.hostId === me || isCrewMember(store, stay, me)) && (stay.hostId === user.id || isCrewMember(store, stay, user.id)))
        .toSorted((a, b) => b.startDate.localeCompare(a.startDate))
    : [];
  const latest = shared[0];
  // "Plan a House with {name}" (CLAUDE.md "Einstiege in Open a House" i): Open a House with them picked in "Fill your House" – and their
  // "In for" place and month, if they have one.
  const plan = () => {
    const href = inviteHref(user.id) + (inFor ? `&place=${encodeURIComponent(inFor.placeId)}&month=${inFor.monthFrom}` : "");
    router.push(withEntry(href, "planWith"));
  };
  const items: MoreMenuItem[] = [{ label: tEntries("planWith", { name }), onSelect: plan }, ...(canInviteTo ? [{ label: t("invite"), onSelect: onInvite }] : []), { label: t("remove"), onSelect: onRemove, danger: true }];
  return (
    <li data-person-card={user.id} className="flex min-w-0 flex-col gap-4 rounded-(--card-radius) bg-surface p-5">
      <div className="flex min-w-0 items-start gap-4">
        <Link href={profileHref(user.id)} className="shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--focus-ring)" aria-label={name}>
          <PersonPhoto src={user.photos[0]} alt={name} size={56} className="size-14" />
        </Link>
        <div className="min-w-0 flex-1">
          <Link href={profileHref(user.id)} className="block truncate text-body font-semibold text-ink hover:underline">
            {name}
          </Link>
          {current && <p className="truncate text-small text-muted">{t("nowIn", { city: placeShortOf(current) })}</p>}
          {inFor && <p className="truncate text-small text-ink">{t("inFor", { line: line(inFor) })}</p>}
          {latest && <p className="truncate text-small text-muted">{t("together", { count: shared.length, name: shortNameOf(latest) })}</p>}
        </div>
      </div>
      <div className="mt-auto flex items-center justify-between gap-2">
        {latest ? (
          <Link href={`/messages/${crewThreadId(latest.id)}`} className="panel-cap">
            {t("message")}
          </Link>
        ) : (
          <span />
        )}
        <MoreMenu items={items} label={t("options", { name })} />
      </div>
    </li>
  );
}

/** A past crew, kept as a group: the House, who was in it, its chat, its album, "Do it again"; a year on "One year since …". */
function CrewItem({ house, people, now }: { house: Stay; people: User[]; now: number }) {
  const t = useTranslations("people.page");
  const year = now >= Date.parse(`${house.endDate}T12:00:00Z`) + YEAR_MS;
  return (
    <li data-crew={house.id} className="flex min-w-0 flex-col gap-4 rounded-(--card-radius) bg-surface p-5">
      <GroupHead house={house} large />
      {year && <p className="text-small font-semibold text-ink">{t("crewYear", { title: shortNameOf(house) })}</p>}
      <ul className="flex flex-wrap gap-2" aria-label={t("crewPeople")}>
        {people.map((u) => (
          <li key={u.id}>
            <Link href={profileHref(u.id)} aria-label={firstName(u)} className="block rounded-full">
              <PersonPhoto src={u.photos[0]} alt={firstName(u)} size={40} className="size-10" />
            </Link>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button href={`/messages/${crewThreadId(house.id)}`} variant="secondary" size="sm">
          {t("crewChat")}
        </Button>
        <Button href={`/h/${house.id}?tab=moments`} variant="secondary" size="sm">
          {t("crewAlbum")}
        </Button>
        <Button href={againHref(house.id, people.map((u) => u.id))} variant="tertiary" size="sm">
          {t("crewAgain")}
        </Button>
      </div>
    </li>
  );
}
