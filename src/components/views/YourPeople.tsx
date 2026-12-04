"use client";

import { MessageCircle, Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useMemo, useRef, useState } from "react";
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
import { profileHref } from "@/lib/privacy";
import { placeShortOf, shortNameOf } from "@/lib/shortName";
import { isCrewMember, settingsOf, useStore } from "@/lib/store";
import type { Stay, User } from "@/lib/types";
import { useNow } from "@/lib/useNow";
import { firstName } from "@/lib/utils";
import { friendsOf } from "@/lib/yourPeople";
import { PeopleInvites, SuggestionSections } from "@/components/people/Suggestions";
import { suggestionsFor } from "@/lib/suggestions";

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
export function PeopleContent() {
  const t = useTranslations("people.page");
  const store = useStore();
  // The one clock (lib/useNow.ts – in dev with the Clock's time travel).
  const now = useNow();
  const today = now === null ? null : new Date(now).toISOString().slice(0, 10);
  const showToast = useToast();
  const me = store.currentUserId;
  const settings = settingsOf(store.users.find((u) => u.id === me));
  const [query, setQuery] = useState("");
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
  const sorted = people.toSorted((a, b) => Number(hasPlans(b.user)) - Number(hasPlans(a.user)) || b.lastTogether.localeCompare(a.lastTogether));
  const shown = sorted.filter((p) => !needle || p.user.name.toLowerCase().includes(needle) || p.shared.some((s) => shortNameOf(s).toLowerCase().includes(needle) || s.title.toLowerCase().includes(needle)));

  const remove = (user: User) => {
    store.removePerson(user.id);
    showToast(t("removed", { name: firstName(user) }));
  };

  return (
    <section data-your-people aria-labelledby="your-people-title">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 id="your-people-title" className="text-row text-ink">{t("titleCount", { count: people.length })}</h2>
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
      ) : (
        <ul className="mt-8 grid grid-cols-1 gap-(--card-gap) md:grid-cols-2 split:grid-cols-3">
          {shown.map((p) => (
            <PersonCard key={p.user.id} person={p} today={today} onRemove={() => remove(p.user)} />
          ))}
        </ul>
      )}
      {/* Circles 2–4 and the suggestions: rows by the strongest source, only with people in them. */}
      {me && today && <SuggestionSections suggestions={suggestionsFor(store, me, today)} today={today} />}
    </section>
  );
}

/**
 * One person, compact (padding 20, height from content): avatar 56px, the name, "{country} · now {place}" (the place as their privacy allows,
 * only while they're in a House), "{n} Houses together" or "Met in person", optionally "✈ {place} · {month}" in the accent colour. Top right
 * a round message button; the whole card opens the profile; "···" (Remove) only on hover (always on touch).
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
  // "Plan a House together" (CLAUDE.md "Personen-Aktion …"): straight into Open a House, or the panel under "···".
  const menuRef = useRef<HTMLDivElement>(null);
  const plan = usePlanTogether(user, new Date().toISOString().slice(0, 10), menuRef, "end");
  // The message: the crew chat of your most recent shared House; met in person – a direct chat (Your people may write directly).
  const message = () => router.push(latest ? `/messages/${crewThreadId(latest.id)}` : `/messages/${store.openPersonThread(user.id)}`);
  return (
    <li data-person-card={user.id} className="group relative flex min-w-0 items-start gap-4 rounded-(--card-radius) bg-surface p-5 transition-[filter] duration-150 hover:brightness-[0.98]">
      {/* The whole card is the link to the profile (the buttons sit above it). */}
      <Link href={profileHref(user.id)} aria-label={name} className="absolute inset-0 rounded-(--card-radius) focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--focus-ring)" />
      <PersonPhoto src={user.photos[0]} alt="" size={56} className="size-14 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-body font-semibold text-ink">{name}</p>
        <p className="truncate text-small text-muted">{nowPlace ? t("fromNow", { country: user.country, now: nowPlace }) : user.country}</p>
        <p className="truncate text-small text-muted">{shared.length > 0 ? t("housesTogether", { count: shared.length }) : t("metInPerson")}</p>
        {inFor && <p className="truncate text-small font-medium text-accent">✈ {line(inFor)}</p>}
      </div>
      <div className="relative z-10 flex shrink-0 items-center gap-1">
        <div ref={menuRef} className="opacity-0 transition-opacity duration-150 group-focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100">
          <MoreMenu items={[{ label: tEntries("planWith", { name }), onSelect: plan.start }, { label: t("remove"), onSelect: onRemove, danger: true }]} label={t("options", { name })} />
        </div>
        {plan.panel}
        <button type="button" onClick={message} aria-label={t("messageTo", { name })} className="grid size-10 place-items-center rounded-full bg-(--fill) text-ink transition-colors duration-150 hover:bg-ink/10">
          <MessageCircle aria-hidden className="size-[18px]" strokeWidth={1.75} />
        </button>
      </div>
    </li>
  );
}
