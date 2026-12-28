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
import { useMonthName } from "@/components/explore/SearchFields";
import { livedInOf } from "@/components/profile/LivedIn";
import { ProfileTrigger } from "@/components/profile/ProfileModal";
import { ChatButton } from "@/components/you/YouZones";
import { CAPSULE, CAPSULE_OFF, CAPSULE_ON } from "@/components/you/capsule";
import { Shelf } from "@/components/ui/Shelf";
import { ProfileCard } from "@/components/profile/ProfileVisitCard";
import { useNow } from "@/lib/useNow";
import { viewContextOf } from "@/lib/privacy";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { useYourPeopleList } from "@/components/views/PeopleHub";
import { placeById } from "@/lib/data/places";
import { activeInForOf } from "@/lib/inFor";
import { placeShortOf } from "@/lib/shortName";
import { findUser, getCrew, isCrewMember, useStore } from "@/lib/store";
import { suggestionsFor } from "@/lib/suggestions";
import type { User } from "@/lib/types";
import { cn } from "@/lib/utils";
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

/** The places and months several of your people head to – the most people first (at least two). */
function useTogetherGroups(me: string, today: string) {
  const { headingRows } = usePeopleRows(me, today);
  const groups = new Map<string, { placeId: string; place: string; month: string; users: User[] }>();
  for (const row of headingRows) {
    if (!row.trip) continue;
    const key = `${row.trip.placeId}|${row.trip.month}`;
    const g = groups.get(key) ?? { placeId: row.trip.placeId, place: row.trip.place, month: row.trip.month, users: [] };
    g.users.push(row.user);
    groups.set(key, g);
  }
  return [...groups.values()].filter((g) => g.users.length >= 2).toSorted((a, b) => b.users.length - a.users.length);
}

/**
 * The Houses tab's one line about your people (CLAUDE.md "Your people im Find-people-Tab"): "5 people → Lisbon in Apr · Start together →",
 * above Your Houses – only when there is one. The people themselves live on Find people.
 */
export function TogetherHint({ className }: { className?: string }) {
  const t = useTranslations("you.people");
  const monthName = useMonthName();
  const store = useStore();
  const now = useNow();
  const me = store.currentUserId;
  const today = now === null ? null : new Date(now).toISOString().slice(0, 10);
  return me && today ? <TogetherLine me={me} today={today} className={className} t={t} monthName={monthName} /> : null;
}

function TogetherLine({ me, today, className, t, monthName }: { me: string; today: string; className?: string; t: ReturnType<typeof useTranslations<"you.people">>; monthName: ReturnType<typeof useMonthName> }) {
  const together = useTogetherGroups(me, today)[0];
  if (!together) return null;
  return (
    <div className={className}>
      <Link
        data-together-banner
        href={`/create?${new URLSearchParams({ place: together.placeId, month: together.month, invite: together.users.map((u) => u.id).join(","), entry: "planWith" }).toString()}`}
        className="group flex min-w-0 items-center gap-3 rounded-full bg-(--group-bg) py-2 pl-2 pr-4 transition-[scale] duration-150 hover:scale-[0.99]"
      >
        <span className="flex shrink-0 -space-x-2">
          {together.users.slice(0, 3).map((u) => (
            <PersonPhoto key={u.id} src={u.photos[0]} alt="" name={u.name} size={28} className="size-7 rounded-full ring-2 ring-(--group-bg)" />
          ))}
        </span>
        <span className="min-w-0 flex-1 truncate text-body text-ink">{t("hint", { count: together.users.length, place: together.place, month: monthName(together.month, "bare") })}</span>
        <span className="inline-flex shrink-0 items-center gap-1 text-body font-semibold text-ink">
          {t("startTogetherShort")}
          <ChevronRight aria-hidden className="size-4 transition-transform duration-150 group-hover:translate-x-0.5" />
        </span>
      </Link>
    </div>
  );
}

/** "Together again": everyone you lived with, the newest House first – once each. */
function useAgainPeople(me: string, today: string): User[] {
  const store = useStore();
  const { past } = usePeopleRows(me, today);
  const seen = new Set<string>();
  const out: User[] = [];
  for (const stay of past) for (const u of [findUser(store, stay.hostId), ...getCrew(store, stay)]) {
    if (!u || u.id === me || seen.has(u.id)) continue;
    seen.add(u.id);
    out.push(u);
  }
  return out;
}

/**
 * Find people › "Your people" (CLAUDE.md "Your people im Find-people-Tab"): tabs Heading your way · Together again, a row of profile visiting
 * cards (the ONE ProfileCard) – desktop arrows and scrolling, phones swipe and snap; "Show all" → /houses/people.
 */
export function YourPeopleRow({ me, today }: { me: string; today: string }) {
  const t = useTranslations("you.people");
  const store = useStore();
  const { allRows, headingRows } = usePeopleRows(me, today);
  const again = useAgainPeople(me, today);
  const [picked, setPicked] = useState<PeopleTab | null>(null);
  const tab = picked ?? (headingRows.length > 0 ? "heading" : "again");
  const people = tab === "heading" ? headingRows.map((r) => r.user) : again;
  if (allRows.length === 0 && again.length === 0) return null;
  return (
    <section aria-labelledby="your-people-row-title" data-your-people-row className="flex flex-col gap-3 pb-(--section-gap) pt-6">
      <div className="page-grid flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <h2 id="your-people-row-title" className="text-row text-ink">
            {t("title")}
          </h2>
          <div role="tablist" aria-label={t("title")} className="flex flex-wrap gap-2">
            {(["heading", "again"] as const).map((k) => (
              <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setPicked(k)} data-people-tab={k} className={cn(CAPSULE, tab === k ? CAPSULE_ON : CAPSULE_OFF)}>
                {t(`tabs.${k}`)}
              </button>
            ))}
          </div>
        </div>
        <Link href="/houses/people" data-people-all className="group inline-flex items-center gap-1 text-body font-semibold text-ink">
          {t("showAll", { count: new Set([...allRows.map((r) => r.user.id), ...again.map((u) => u.id)]).size })}
          <ChevronRight aria-hidden className="size-4 transition-transform duration-150 group-hover:translate-x-0.5" />
        </Link>
      </div>
      {people.length === 0 ? (
        <p data-people-empty={tab} className="page-grid text-body text-muted">
          {tab === "heading" ? t("empty.heading") : t("empty.again")}
        </p>
      ) : (
        <Shelf variant="flat" top="mt-1" step="card">
          {people.slice(0, ON_TAB).map((u) => (
            <div key={u.id} data-person={u.id} className="w-[min(85vw,520px)] shrink-0">
              <ProfileCard user={u} ctx={viewContextOf(store, u.id, me)} today={today} />
            </div>
          ))}
        </Shelf>
      )}
    </section>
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
