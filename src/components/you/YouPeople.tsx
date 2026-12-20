"use client";

// Houses tab › "Your people" (CLAUDE.md "You-Tab → Houses"): tabs Heading your way · Do it again; everyone else behind "See all N →" on
// /houses/people (with a search). On the tab at most 8 people. Each person: how you know them ("Lived with · Bali '26" or "Via Aisha"),
// the next trip (orange), a chat button → the direct chat. Do it again: one card per past crew (faces, the House's name) with "Invite all to a
// new House" → Start a House filled in with the crew. The one banner stays: "2 people go to Koh Phangan in Dec – start together?".
import { ChevronRight, Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { againHref } from "@/components/create/model";
import { useMonthName } from "@/components/explore/SearchFields";
import { livedInOf } from "@/components/profile/LivedIn";
import { ProfileTrigger } from "@/components/profile/ProfileModal";
import { ChatButton } from "@/components/you/YouZones";
import { CAPSULE, CAPSULE_OFF, CAPSULE_ON } from "@/components/you/capsule";
import { Img } from "@/components/ui/Img";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { useYourPeopleList } from "@/components/views/PeopleHub";
import { placeById } from "@/lib/data/places";
import { activeInForOf } from "@/lib/inFor";
import { placeShortOf } from "@/lib/shortName";
import { findUser, getCrew, isCrewMember, useStore } from "@/lib/store";
import { suggestionsFor } from "@/lib/suggestions";
import type { Stay, User } from "@/lib/types";
import { cn, housePhotos } from "@/lib/utils";
import { friendsOf } from "@/lib/yourPeople";

type PeopleTab = "heading" | "again";
/** On the Houses tab at most this many people; the rest on /houses/people. */
const ON_TAB = 8;

/** One person: how you know them, and where they go next (place · month). */
type Row = { user: User; relation: string; trip?: { placeId: string; place: string; month: string } };


/** Everyone in your network as rows – your people and the people for you, each once – plus the ones heading your way. */
function usePeopleRows(me: string, today: string) {
  const t = useTranslations("you.people");
  const store = useStore();
  const yours = useYourPeopleList();
  const friends = new Set(friendsOf(store, me).map((u) => u.id));
  const suggestions = suggestionsFor(store, me, today);
  const placeName = (id: string, fallback = id) => placeById(id)?.name.split(",")[0] ?? fallback;
  const past = livedInOf(store, me, today);
  // How you know them: the newest House you shared ("Lived with · Bali '26"), else who you share ("Via Aisha"), else met in person (a real level: Connect by QR or link, User.friendIds – CLAUDE.md "Your people statt Friends").
  const relationOf = (user: User): string => {
    const shared = past.find((s) => s.hostId === user.id || isCrewMember(store, s, user.id));
    if (shared) return t("livedTogether", { place: placeShortOf(shared) || shared.city, year: shared.startDate.slice(2, 4) });
    const through = suggestions.find((s) => s.user.id === user.id)?.reasons.find((r) => r.kind === "through");
    if (through && through.kind === "through") return t("via", { name: through.via.name.split(" ")[0] });
    return friends.has(user.id) ? t("metInPerson") : t("livedWithYou");
  };
  const tripOf = (user: User) => {
    const plan = activeInForOf(store.inFor, user.id, today)[0];
    if (plan) return { placeId: plan.placeId, place: placeName(plan.placeId), month: plan.monthFrom.slice(0, 7) };
    const r = suggestions.find((s) => s.user.id === user.id)?.reasons.find((x) => x.kind === "plans");
    return r && r.kind === "plans" ? { placeId: r.placeId, place: r.place, month: r.month.slice(0, 7) } : undefined;
  };
  const all = new Map<string, Row>();
  for (const user of yours) all.set(user.id, { user, relation: relationOf(user), trip: tripOf(user) });
  for (const s of suggestions) if (!all.has(s.user.id)) all.set(s.user.id, { user: s.user, relation: relationOf(s.user), trip: tripOf(s.user) });
  const allRows = [...all.values()];
  const headingRows = allRows.filter((r) => r.trip).toSorted((a, b) => (a.trip?.month ?? "").localeCompare(b.trip?.month ?? ""));
  return { allRows, headingRows, past };
}

/** One person: the face, the first name, the relation (grey) and the next trip (orange), the chat button. */
function PersonRow({ row }: { row: Row }) {
  const t = useTranslations("you.people");
  const monthName = useMonthName();
  const store = useStore();
  const router = useRouter();
  const first = row.user.name.split(" ")[0];
  const chat = () => {
    const id = store.openPersonThread(row.user.id);
    if (id) router.push(`/messages/${id}`);
  };
  return (
    <li data-person={row.user.id} className="relative flex min-w-0 items-center gap-3 rounded-2xl p-2 transition-colors duration-150 hover:bg-ink/5">
      <ProfileTrigger userId={row.user.id} aria-label={first} className="absolute inset-0 rounded-2xl" />
      <PersonPhoto src={row.user.photos[0]} alt="" name={row.user.name} size={56} className="size-14 shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-body font-semibold text-ink">{first}</span>
        <span data-person-relation className="block truncate text-small text-muted">{row.relation}</span>
        {row.trip && <span className="block truncate text-small font-medium text-muted">✈ {t("trip", { place: row.trip.place, month: monthName(row.trip.month, "bare") })}</span>}
      </span>
      <ChatButton label={t("chatWith", { name: first })} onClick={chat} tone="plain" />
    </li>
  );
}

const GRID = "grid grid-cols-[repeat(auto-fill,minmax(min(300px,100%),1fr))] gap-x-(--card-gap) gap-y-2";

export function YouPeople({ me, today }: { me: string; today: string }) {
  const t = useTranslations("you.people");
  const monthName = useMonthName();
  const { allRows, headingRows, past } = usePeopleRows(me, today);
  const [picked, setPicked] = useState<PeopleTab | null>(null);
  const tab = picked ?? (headingRows.length > 0 ? "heading" : "again");

  // The one banner: the place and month the most people share (at least two).
  const groups = new Map<string, { placeId: string; place: string; month: string; users: User[] }>();
  for (const row of headingRows) {
    if (!row.trip) continue;
    const key = `${row.trip.placeId}|${row.trip.month}`;
    const g = groups.get(key) ?? { placeId: row.trip.placeId, place: row.trip.place, month: row.trip.month, users: [] };
    g.users.push(row.user);
    groups.set(key, g);
  }
  const together = [...groups.values()].filter((g) => g.users.length >= 2).toSorted((a, b) => b.users.length - a.users.length)[0];
  const empty = tab === "heading" ? headingRows.length === 0 : past.length === 0;

  return (
    <section aria-labelledby="your-people-title" data-you-people className="flex flex-col gap-4">
      <div className="page-grid flex flex-col gap-3">
        <h2 id="your-people-title" className="text-row text-ink">
          {t("title")}
        </h2>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <div role="tablist" aria-label={t("title")} className="flex flex-wrap gap-2">
            {(["heading", "again"] as const).map((k) => (
              <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setPicked(k)} data-people-tab={k} className={cn(CAPSULE, tab === k ? CAPSULE_ON : CAPSULE_OFF)}>
                {t(`tabs.${k}`)}
              </button>
            ))}
          </div>
          {allRows.length > 0 && (
            <Link href="/houses/people" data-people-all className="group inline-flex items-center gap-1 text-body font-semibold text-ink">
              {t("seeAll", { count: allRows.length })}
              <ChevronRight aria-hidden className="size-4 transition-transform duration-150 group-hover:translate-x-0.5" />
            </Link>
          )}
        </div>
        {tab === "heading" && together && (
          <Link
            data-together-banner
            href={`/create?${new URLSearchParams({ place: together.placeId, month: together.month, invite: together.users.map((u) => u.id).join(","), entry: "planWith" }).toString()}`}
            className="flex items-center gap-4 rounded-(--card-radius) bg-(--surface) p-4 shadow-(--shadow-card) transition-[scale] duration-150 hover:scale-[0.99]"
          >
            <span className="flex shrink-0 -space-x-2">
              {together.users.slice(0, 3).map((u) => (
                <PersonPhoto key={u.id} src={u.photos[0]} alt="" name={u.name} size={36} className="size-9 rounded-full ring-2 ring-(--surface)" />
              ))}
            </span>
            <span className="min-w-0 flex-1 text-body text-ink">{t("together", { count: together.users.length, place: together.place, month: monthName(together.month, "bare") })}</span>
            <span className="shrink-0 text-body font-semibold text-ink">{t("startTogether")} →</span>
          </Link>
        )}
      </div>
      {empty ? (
        <div className="page-grid">
          <p data-people-empty={tab} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-(--card-radius) bg-(--surface) p-5 text-body text-muted shadow-(--shadow-card)">
            {tab === "heading" ? t("empty.heading") : t("empty.again")}
            <Link href={tab === "heading" ? "/go" : "/"} className={cn(CAPSULE, CAPSULE_OFF)}>
              {tab === "heading" ? t("empty.headingAction") : t("empty.againAction")}
            </Link>
          </p>
        </div>
      ) : tab === "again" ? (
        <div className="page-grid">
          <ul data-crews className="grid grid-cols-[repeat(auto-fill,minmax(min(320px,100%),1fr))] gap-(--card-gap)">
            {past.slice(0, ON_TAB).map((stay) => (
              <CrewCard key={stay.id} stay={stay} me={me} />
            ))}
          </ul>
        </div>
      ) : (
        <div className="page-grid">
          <ul data-people-list="heading" className={GRID}>
            {headingRows.slice(0, ON_TAB).map((r) => (
              <PersonRow key={r.user.id} row={r} />
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/** Do it again: one past crew – the House's picture and name, the faces, "Invite all to a new House" (Start a House with the crew). */
function CrewCard({ stay, me }: { stay: Stay; me: string }) {
  const t = useTranslations("you.people");
  const store = useStore();
  const crew = getCrew(store, stay).filter((u) => u.id !== me);
  const cover = housePhotos(stay, findUser(store, stay.hostId))[0];
  return (
    <li data-crew-card={stay.id} className="flex flex-col gap-3 rounded-(--card-radius) bg-(--surface) p-4 shadow-(--shadow-card)">
      <div className="flex items-center gap-3">
        <span className="relative size-12 shrink-0 overflow-hidden rounded-xl bg-(--fill)">{cover && <Img src={cover} alt="" fill sizes="48px" className="object-cover" />}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-body font-semibold text-ink">{stay.title}</span>
          <span className="block truncate text-small text-muted">{[placeShortOf(stay), stay.startDate.slice(0, 4)].filter(Boolean).join(" · ")}</span>
        </span>
      </div>
      <span className="flex -space-x-2">
        {crew.slice(0, 6).map((u) => (
          <PersonPhoto key={u.id} src={u.photos[0]} alt={u.name.split(" ")[0]} name={u.name} size={32} className="size-8 rounded-full ring-2 ring-(--surface)" />
        ))}
      </span>
      <Link href={`${againHref(stay.id, crew.map((u) => u.id))}&entry=doItAgain`} data-invite-crew className={cn(CAPSULE, CAPSULE_ON, "w-fit")}>
        {t("inviteAll")}
      </Link>
    </li>
  );
}

/** /houses/people: everyone in your network, with a search (by name or where they go). */
export function YouPeopleAll({ me, today }: { me: string; today: string }) {
  const t = useTranslations("you.people");
  const { allRows } = usePeopleRows(me, today);
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const rows = allRows.filter((r) => !q || r.user.name.toLowerCase().includes(q) || (r.trip?.place.toLowerCase().includes(q) ?? false) || r.relation.toLowerCase().includes(q));
  return (
    <div className="flex flex-col gap-4">
      <label className="relative flex h-10 w-full items-center md:w-[min(360px,100%)]">
        <Search aria-hidden className="pointer-events-none absolute left-3.5 size-4 text-muted" />
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("search")} aria-label={t("search")} className="h-10 w-full rounded-full border border-(--line) bg-transparent pl-10 pr-4 text-body text-ink outline-none placeholder:text-muted focus-visible:border-ink/40" />
      </label>
      {rows.length === 0 ? (
        <p className="text-body text-muted">{q ? t("noMatch", { query }) : t("empty.all")}</p>
      ) : (
        <ul data-people-list="all" className={GRID}>
          {rows.map((r) => (
            <PersonRow key={r.user.id} row={r} />
          ))}
        </ul>
      )}
    </div>
  );
}
