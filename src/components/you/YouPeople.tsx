"use client";

// The You tab's third zone (CLAUDE.md "You-Tab – drei Zonen"): "Your people" – ONE section with tabs Heading your way · Do it again · All (n)
// and a search field. Each person once (by id). No "Start a House together" under every person: one banner, when at least two people go to
// the same place in the same month ("2 people go to Koh Phangan in Dec – start together?" → Start a House filled in). Each person: a chat
// button → the direct chat.
import { Search, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useMonthName } from "@/components/explore/SearchFields";
import { LivedInRow, livedInOf } from "@/components/profile/LivedIn";
import { ProfileTrigger } from "@/components/profile/ProfileModal";
import { ChatButton } from "@/components/you/YouZones";
import { PanelCapsule } from "@/components/ui/PanelCapsule";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { useYourPeopleList } from "@/components/views/PeopleHub";
import { placeById } from "@/lib/data/places";
import { activeInForOf } from "@/lib/inFor";
import { useStore } from "@/lib/store";
import { suggestionsFor, type SuggestionReason } from "@/lib/suggestions";
import type { User } from "@/lib/types";
import { cn } from "@/lib/utils";
import { friendsOf } from "@/lib/yourPeople";

type PeopleTab = "heading" | "again" | "all";
/** "All" shows this many before "Show all". */
const ALL_FIRST = 12;

/** One person and why they're here: a trip (place · month), else the reason line ("Lived with you", "via Aisha", "Crossed paths"). */
type Row = { user: User; trip?: { placeId: string; place: string; month: string }; reason: string };

export function YouPeople({ me, today }: { me: string; today: string }) {
  const t = useTranslations("you.people");
  const td = useTranslations("profile.grid.discover");
  const monthName = useMonthName();
  const store = useStore();
  const router = useRouter();
  const yours = useYourPeopleList();
  const [picked, setPicked] = useState<PeopleTab | null>(null);
  const [query, setQuery] = useState("");
  const [allOpen, setAllOpen] = useState(false);
  const friends = new Set(friendsOf(store, me).map((u) => u.id));
  const suggestions = suggestionsFor(store, me, today);
  const placeName = (id: string, fallback = id) => placeById(id)?.name.split(",")[0] ?? fallback;

  // Heading your way: your people with a plan running and the people for you going where you go – each once, the soonest first.
  const heading = new Map<string, Row>();
  for (const user of yours)
    for (const plan of activeInForOf(store.inFor, user.id, today))
      if (!heading.has(user.id)) heading.set(user.id, { user, trip: { placeId: plan.placeId, place: placeName(plan.placeId), month: plan.monthFrom.slice(0, 7) }, reason: "" });
  for (const s of suggestions)
    for (const r of s.reasons)
      if (r.kind === "plans" && !heading.has(s.user.id)) heading.set(s.user.id, { user: s.user, trip: { placeId: r.placeId, place: r.place, month: r.month.slice(0, 7) }, reason: "" });
  const headingRows = [...heading.values()].toSorted((a, b) => (a.trip?.month ?? "").localeCompare(b.trip?.month ?? ""));

  // All: your people and the people for you (the former unlabelled grid) – each once, by id.
  const reasonOf = (r: Exclude<SuggestionReason, { kind: "plans" }>) => (r.kind === "crossed" ? td("crossed") : r.kind === "through" ? td("via", { name: r.via.name.split(" ")[0] }) : r.kind === "placeNow" ? td("alsoIn", { place: r.hub }) : t("sameInterests"));
  const all = new Map<string, Row>();
  for (const user of yours) all.set(user.id, { user, reason: friends.has(user.id) ? t("metInPerson") : t("livedWithYou") });
  for (const s of suggestions) {
    if (all.has(s.user.id)) continue;
    const other = s.reasons.find((r): r is Exclude<SuggestionReason, { kind: "plans" }> => r.kind !== "plans");
    const plan = s.reasons.find((r): r is Extract<SuggestionReason, { kind: "plans" }> => r.kind === "plans");
    all.set(s.user.id, { user: s.user, reason: other ? reasonOf(other) : plan ? `✈ ${plan.place}` : "" });
  }
  const allRows = [...all.values()];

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

  const doneHouses = livedInOf(store, me, today).length;
  const counts: Record<PeopleTab, number> = { heading: headingRows.length, again: doneHouses, all: allRows.length };
  const tab = picked ?? (headingRows.length > 0 ? "heading" : doneHouses > 0 ? "again" : "all");
  const q = query.trim().toLowerCase();
  const match = (r: Row) => !q || r.user.name.toLowerCase().includes(q) || (r.trip?.place.toLowerCase().includes(q) ?? false);
  const rows = (tab === "heading" ? headingRows : allRows).filter(match);
  const shownRows = tab === "all" && !allOpen && !q ? rows.slice(0, ALL_FIRST) : rows;

  const chat = (user: User) => {
    const id = store.openPersonThread(user.id);
    if (id) router.push(`/messages/${id}`);
  };
  const empty: Record<PeopleTab, { text: string; action: string; href: string }> = {
    heading: { text: t("empty.heading"), action: t("empty.headingAction"), href: "/go" },
    again: { text: t("empty.again"), action: t("empty.againAction"), href: "/" },
    all: { text: t("empty.all"), action: t("empty.againAction"), href: "/" },
  };
  const isEmpty = tab === "again" ? doneHouses === 0 : rows.length === 0;

  return (
    <section aria-labelledby="your-people-title" data-you-people className="flex flex-col gap-4">
      <div className="page-grid flex flex-col gap-3">
        <h2 id="your-people-title" className="text-row text-ink">
          {t("title")}
        </h2>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <div role="tablist" aria-label={t("title")} className="flex flex-wrap gap-2">
            {(["heading", "again", "all"] as const).map((k) => (
              <PanelCapsule key={k} role="tab" aria-selected={tab === k} on={tab === k} onClick={() => setPicked(k)} data-people-tab={k}>
                {t(`tabs.${k}`)}
                {k === "all" && <span className={cn("ml-1.5 tabular-nums", tab === k ? "opacity-70" : "text-muted")}>{counts.all}</span>}
              </PanelCapsule>
            ))}
          </div>
          {tab !== "again" && (
            <label className="relative flex h-10 w-full items-center md:w-[min(320px,100%)]">
              <Search aria-hidden className="pointer-events-none absolute left-3.5 size-4 text-muted" />
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("search")} aria-label={t("search")} className="h-10 w-full rounded-full bg-(--surface) pl-10 pr-4 text-body text-ink shadow-(--shadow-card) outline-none placeholder:text-muted focus-visible:ring-[1.5px] focus-visible:ring-ink" />
            </label>
          )}
        </div>
        {/* ONE suggestion instead of a button under every person. */}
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
      {isEmpty ? (
        <div className="page-grid">
          <p data-people-empty={tab} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-(--card-radius) bg-(--surface) p-5 text-body text-muted shadow-(--shadow-card)">
            {empty[tab].text}
            <Link href={empty[tab].href} className="inline-flex h-9 items-center rounded-full bg-(--chip-bg) px-4 text-nav font-medium text-ink hover:bg-(--chip-bg-hover)">
              {empty[tab].action}
            </Link>
          </p>
        </div>
      ) : tab === "again" ? (
        <div className="page-grid">
          <LivedInRow userId={me} today={today} isMe hideHead />
        </div>
      ) : (
        <div className="page-grid flex flex-col gap-3">
          {rows.length === 0 ? (
            <p className="text-body text-muted">{t("noMatch", { query })}</p>
          ) : (
            <ul data-people-list={tab} className="grid grid-cols-[repeat(auto-fill,minmax(min(300px,100%),1fr))] gap-x-(--card-gap) gap-y-2">
              {shownRows.map((r) => (
                <li key={r.user.id} data-person={r.user.id} className="relative flex min-w-0 items-center gap-3 rounded-2xl p-2 transition-colors duration-150 hover:bg-ink/5">
                  <ProfileTrigger userId={r.user.id} aria-label={r.user.name.split(" ")[0]} className="absolute inset-0 rounded-2xl" />
                  <PersonPhoto src={r.user.photos[0]} alt="" name={r.user.name} size={56} className="size-14 shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-body font-semibold text-ink">{r.user.name.split(" ")[0]}</span>
                    {r.trip ? (
                      // Where they go: the one orange line (CLAUDE.md "You-Tab" › Farben).
                      <span className="block truncate text-small font-medium text-accent">✈ {t("trip", { place: r.trip.place, month: monthName(r.trip.month, "bare") })}</span>
                    ) : (
                      r.reason && <span className="block truncate text-small text-muted">{r.reason}</span>
                    )}
                  </span>
                  <ChatButton label={t("chatWith", { name: r.user.name.split(" ")[0] })} onClick={() => chat(r.user)} tone="plain" />
                </li>
              ))}
            </ul>
          )}
          {tab === "all" && !allOpen && !q && rows.length > ALL_FIRST && (
            <button type="button" onClick={() => setAllOpen(true)} className="inline-flex items-center gap-1.5 self-start text-body font-semibold text-ink hover:underline">
              <Users aria-hidden className="size-4" />
              {t("showAll", { count: rows.length })}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
