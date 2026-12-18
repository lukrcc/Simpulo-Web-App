"use client";

import { useTranslations } from "next-intl";
import { useId, useMemo } from "react";
import { HouseCard } from "@/components/HouseCard";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { Shelf } from "@/components/ui/Shelf";
import { EXPLORE_SPACING } from "@/config/explore";
import { findUser, getCrew, useStore } from "@/lib/store";
import { housesOfYourPeople, yourPeople } from "@/lib/yourPeople";
import { useFindSearches } from "@/lib/findSearches";
import { matchScore } from "@/lib/matching/score";
import { houseSide, searchSide } from "@/lib/matching/sides";

/** At most this many Houses on the shelf. */
const MAX = 12;

/**
 * "Your people are going": open Houses one of the viewer's people hosts or is in (lib/yourPeople.ts). Logged in only, and only with at least
 * one: otherwise nothing at all. The cards say who ("Anna is in", "Hosted by Tom from your people").
 */
export function usePeopleGoing() {
  const store = useStore();
  const me = store.currentUserId;
  // The viewer's newest running Find people search (CLAUDE.md "Matching-Logik zentral"): the Houses that match it come first, with their reasons.
  const search = useFindSearches(me).find((s) => s.status !== "paused" && s.status !== "expired") ?? null;
  return useMemo(() => {
    if (!me) return [];
    const people = yourPeople(store, me);
    const stays = housesOfYourPeople(store, me, people, new Date().toISOString().slice(0, 10));
    if (!search) return stays.slice(0, MAX).map((stay) => ({ stay, reasons: [] as string[] }));
    const side = searchSide(search, store.users.find((u) => u.id === me)?.gender ?? null);
    return stays
      .map((stay, i) => ({ stay, i, m: matchScore(side, houseSide(stay, search)) }))
      .sort((a, b) => Number(b.m.ok) - Number(a.m.ok) || (b.m.ok ? b.m.score - a.m.score : 0) || a.i - b.i)
      .slice(0, MAX)
      .map(({ stay, m }) => ({ stay, reasons: m.ok ? m.reasons.slice(0, 2) : [] }));
  }, [store, me, search]);
}

export function PeopleGoingRow() {
  const t = useTranslations("people.going");
  const store = useStore();
  const id = useId();
  const stays = usePeopleGoing();
  if (stays.length === 0) return null;
  return (
    <section aria-labelledby={id}>
      <SectionHeader variant="explore" id={id} title={t("title")} subline={t("subline")} seeAll={{ href: "/profile", label: t("seeAll") }} />
      <Shelf variant="flat" top={EXPLORE_SPACING.headContent}>
        {stays.map(({ stay, reasons }) => (
          <div key={stay.id} className="explore-slide shrink-0">
            {/* No "Join them" button (CLAUDE.md "Rhythmus aus Raster und Reihen"): the card itself is the link; "Hannah is in" stays. */}
            <HouseCard variant="shelf" stay={stay} host={findUser(store, stay.hostId)} crew={getCrew(store, stay)} />
            {reasons.length > 0 && (
              <p data-match-reasons className="mt-2 truncate text-small text-muted">
                {reasons.join(" · ")}
              </p>
            )}
          </div>
        ))}
      </Shelf>
    </section>
  );
}
