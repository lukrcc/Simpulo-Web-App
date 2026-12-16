"use client";

// The People tab (/people – CLAUDE.md "People-Tab"): nothing on top (no bar, no head – like Manage and Messages). Three sections:
// "Your people · n" (the people you lived with or met – the profile's list, moved here), "Going soon" (people of your own network with a
// plan – place + month –, each with "Open a House together": Open a House with place and month and them invited), "Suggested for you"
// (people who fit your own plans – the profile's suggestions). With a trip from Find my people in the address (?place=&month=…) the page
// shows its results instead (views/FindPeople, unchanged).
import { ProfileTrigger } from "@/components/profile/ProfileModal";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { LivedInRow } from "@/components/profile/LivedIn";
import { useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { ViewTabs } from "@/components/ui/ViewTabs";
import { RequireLogin } from "@/components/auth/RequireLogin";
import { useMonthName } from "@/components/explore/SearchFields";
import { DiscoverMore } from "@/components/people/Suggestions";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { FindPeople } from "@/components/views/FindPeople";
import { PeopleContent } from "@/components/views/YourPeople";
import { placeById } from "@/lib/data/places";
import { activeInForOf, type InFor } from "@/lib/inFor";
import { useStore } from "@/lib/store";
import { friendsOf, livedWithPeople, yourPeopleCount } from "@/lib/yourPeople";
import { useNow } from "@/lib/useNow";
import type { User } from "@/lib/types";

const TRIP_PARAMS = ["place", "month", "len", "vibe"] as const;

export function PeopleHub() {
  const params = useSearchParams();
  if (TRIP_PARAMS.some((k) => params.get(k))) return <FindPeople />;
  return <GuardedHub />;
}

/** Guests get the sign-in in place (CLAUDE.md "Gäste": /people, /messages, /manage only signed in). */
function GuardedHub() {
  const t = useTranslations("people.hub");
  return (
    <RequireLogin title={t("loginTitle")} description={t("loginText")}>
      <Hub />
    </RequireLogin>
  );
}

/** Your people, each once (lived together + met in person), the most recent first – the people the hub and the profile's preview show. */
export function useYourPeopleList(): User[] {
  const store = useStore();
  const me = store.currentUserId;
  return useMemo(() => {
    if (!me) return [];
    const seen = new Set<string>();
    return [...livedWithPeople(store, me), ...friendsOf(store, me)].filter((u) => !u.deletedAt && !seen.has(u.id) && (seen.add(u.id), true));
  }, [store, me]);
}

function Hub() {
  const t = useTranslations("people.hub");
  const store = useStore();
  const now = useNow();
  const today = now === null ? null : new Date(now).toISOString().slice(0, 10);
  const me = store.currentUserId;
  const going = useGoingSoon(12);
  // The view switch (CLAUDE.md "Drei Ebenen"): Your people · Going soon · Suggested – a click jumps to its section.
  const [view, setView] = useState("people");
  const jump = (key: string, id: string) => () => {
    setView(key);
    document.getElementById(id)?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  };
  if (!me) return null;
  const tabs = (
    <ViewTabs
      label={t("views")}
      active={view}
      className="mt-4"
      tabs={[
        { key: "people", label: t("viewPeople"), onSelect: jump("people", "your-people") },
        ...(going.length > 0 ? [{ key: "going", label: t("goingSoon"), onSelect: jump("going", "going-soon") }] : []),
        ...(today ? [{ key: "suggested", label: t("viewSuggested"), onSelect: jump("suggested", "suggested") }] : []),
      ]}
    />
  );
  return (
    <div data-people-hub className="page-grid flex flex-col gap-(--section-gap) pt-(--section-gap)">
      <div id="your-people" className="scroll-mt-[calc(var(--header-total)+16px)]">
        <PeopleContent belowTitle={tabs} />
      </div>
      {going.length > 0 && (
        <section aria-labelledby="going-soon-title" id="going-soon" className="scroll-mt-[calc(var(--header-total)+16px)]">
          <h2 id="going-soon-title" className="text-row text-ink">
            {t("goingSoon")}
          </h2>
          <ul className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(min(280px,100%),1fr))] gap-(--card-gap)">
            {going.map(({ user, plan }) => (
              <li key={`${user.id}-${plan.id}`}>
                <GoingSoonCard user={user} plan={plan} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {/* "Heading your way" – moved here from the old profile page (CLAUDE.md "Profil als Karte"). */}
      {today && <DiscoverMore me={me} today={today} part="heading" />}
      {/* "Do it again" (CLAUDE.md "Profil als Karte"): the past Houses with "Do it again" – moved here from the profile. */}
      {today && <LivedInRow userId={me} today={today} isMe title={t("doItAgain")} />}
      {today && (
        <section id="suggested" aria-label={t("suggested")} className="flex scroll-mt-[calc(var(--header-total)+16px)] flex-col gap-4">
          <h2 className="text-row text-ink">{t("suggested")}</h2>
          <DiscoverMore me={me} today={today} part="forYou" />
        </section>
      )}
      <span className="sr-only">{t("count", { count: yourPeopleCount(store, me) })}</span>
    </div>
  );
}

/** Going soon (CLAUDE.md "People-Tab"): your own people with a plan running (I'm in for – place + month), the soonest first. */
export function useGoingSoon(limit: number): { user: User; plan: InFor }[] {
  const store = useStore();
  const now = useNow();
  const today = now === null ? null : new Date(now).toISOString().slice(0, 10);
  const people = useYourPeopleList();
  return useMemo(() => {
    if (!today) return [];
    return people
      .flatMap((user) => activeInForOf(store.inFor, user.id, today).map((plan) => ({ user, plan })))
      .toSorted((a, b) => a.plan.monthFrom.localeCompare(b.plan.monthFrom))
      .slice(0, limit);
  }, [people, store.inFor, today, limit]);
}

/** One of Going soon: avatar and the full first name, "place · month" under it, "Open a House together" below – the name never cut. Also on
 *  Manage's empty state. */
export function GoingSoonCard({ user, plan }: { user: User; plan: InFor }) {
  const t = useTranslations("people.hub");
  const monthName = useMonthName();
  const place = placeById(plan.placeId);
  const where = place?.name.split(",")[0] ?? plan.placeId;
  const href = `/create?${new URLSearchParams({ place: plan.placeId, month: plan.monthFrom, invite: user.id, entry: "planWith" }).toString()}`;
  return (
    <div className="flex h-full flex-col gap-3 rounded-(--card-radius) bg-(--surface) p-4">
      <ProfileTrigger userId={user.id} className="flex min-w-0 items-center justify-start gap-3 rounded-2xl text-left">
        <PersonPhoto src={user.photos[0]} alt="" name={user.name} size={48} className="size-12 shrink-0 rounded-full" />
        <span className="min-w-0">
          <span className="block break-words text-body font-semibold text-ink">{user.name.split(" ")[0]}</span>
          {/* Where they go: the one orange line (CLAUDE.md "You-Tab" › Farben). */}
          <span className="block text-small font-medium text-accent">✈ {t("goingWhere", { place: where, month: monthName(plan.monthFrom, "bare") })}</span>
        </span>
      </ProfileTrigger>
      <Link href={href} className="inline-flex h-9 w-fit items-center rounded-full bg-(--chip-bg) px-4 text-nav font-medium text-ink transition-colors duration-150 hover:bg-(--chip-bg-hover)">
        {t("openTogether")}
      </Link>
    </div>
  );
}

/** The profile's compact preview (CLAUDE.md "People-Tab"): a row of faces, the number and "→" – to /people. */
export function YourPeoplePreview() {
  const t = useTranslations("people.hub");
  const people = useYourPeopleList();
  if (people.length === 0) return null;
  return (
    <Link href="/you" data-people-preview className="group flex w-fit items-center gap-4 rounded-full py-1 pr-3">
      <span className="text-row text-ink">{t("yourPeople", { count: people.length })}</span>
      <span className="flex -space-x-2">
        {people.slice(0, 6).map((u) => (
          <PersonPhoto key={u.id} src={u.photos[0]} alt="" name={u.name} size={32} className="size-8 rounded-full ring-2 ring-(--bg)" />
        ))}
      </span>
      <span aria-hidden className="text-body text-muted transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-ink">
        →
      </span>
    </Link>
  );
}
