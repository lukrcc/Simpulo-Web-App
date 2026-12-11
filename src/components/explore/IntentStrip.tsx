"use client";

// The dark strip under the Spotlight on /houses (CLAUDE.md "Intent-Streifen auf /houses"; it took the place of "Your people are going"):
// signed in with a saved intent "People going your way" – the groups forming and the people the matcher finds for the newest active intent;
// without one (or signed out) "Groups forming now" – the open groups, then the people whose intent fits one of them. One horizontal row:
// the groups' cutout cards (dark tone, "I'm in"), then round faces. Data from lib/intents (mock). The strip itself stays the shared one
// (ui/RowTile: full width, no rounding, content on the page gutter – DESIGN.md). Nothing in the first render: the intents and the clock
// come after the mount.
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useId, useMemo } from "react";
import { useRequireAuth } from "@/components/auth/AuthProvider";
import { Shelf } from "@/components/ui/Shelf";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { EXPLORE_SPACING } from "@/config/explore";
import { GROUP_FORMING, matchIntent, scorePair, showsPlans } from "@/lib/intents/match";
import { answerGroup, useIntentState } from "@/lib/intents/store";
import type { GroupForming, Intent } from "@/lib/intents/types";
import { findUser, getCurrentUser, useStore } from "@/lib/store";
import { useNow } from "@/lib/useNow";
import { isVerified } from "@/lib/verification";
import { blockedEitherWay } from "@/lib/yourPeople";
import { GroupCard, PersonCard } from "./IntentResults";

/** At most this many groups and people in the row. */
const MAX_GROUPS = 8;
const MAX_PEOPLE = 12;

export interface IntentStripData {
  mode: "you" | "groups";
  groups: GroupForming[];
  people: Intent[];
}

/** What the strip shows – null while there's nothing (or before the mount). */
export function useIntentStrip(): IntentStripData | null {
  const store = useStore();
  const me = getCurrentUser(store);
  const now = useNow();
  const { intents, groups } = useIntentState();
  return useMemo(() => {
    if (now === null) return null;
    // Only verified, not paused, not blocked either way – and never oneself (Intent-Engine privacy).
    const others = intents.filter((i) => {
      if (i.userId === me?.id || i.status !== "active" || !i.visible) return false;
      const user = findUser(store, i.userId);
      return user && isVerified(user) && showsPlans(user) && !user.privacy?.paused && (!me || !blockedEitherWay(store, me.id, i.userId));
    });
    const mine = me ? intents.filter((i) => i.userId === me.id && i.status === "active").toSorted((a, b) => b.createdAt.localeCompare(a.createdAt))[0] : undefined;
    if (mine) {
      const m = matchIntent(mine, { houses: [], groups, intents: others }, now);
      const data: IntentStripData = { mode: "you", groups: m.groups.map((g) => g.item).slice(0, MAX_GROUPS), people: m.people.map((p) => p.item).slice(0, MAX_PEOPLE) };
      if (data.groups.length + data.people.length > 0) return data;
    }
    // Without an intent: the groups still forming (most yeses first), then the people whose intent fits one of them.
    const open = groups
      .filter((g) => g.status === "forming" && Date.parse(g.expiresAt) > now && g.memberIds.length < GROUP_FORMING.minYes && !(me && g.passedBy?.includes(me.id)))
      .toSorted((a, b) => b.memberIds.length - a.memberIds.length || a.expiresAt.localeCompare(b.expiresAt))
      .slice(0, MAX_GROUPS);
    const seen = new Set<string>();
    const people = others.filter((i) => !seen.has(i.userId) && open.some((g) => scorePair(g.criteria, i)) && seen.add(i.userId)).slice(0, MAX_PEOPLE);
    return open.length + people.length > 0 ? { mode: "groups", groups: open, people } : null;
  }, [now, intents, groups, store, me]);
}

export function IntentStrip({ data }: { data: IntentStripData }) {
  const t = useTranslations("explore.intent");
  const id = useId();
  const store = useStore();
  const me = getCurrentUser(store);
  const now = useNow();
  const requireAuth = useRequireAuth();
  const you = data.mode === "you";
  return (
    <section aria-labelledby={id} data-intent-strip={data.mode}>
      <SectionHeader
        variant="explore"
        id={id}
        title={t(you ? "stripYou" : "stripGroups")}
        subline={t(you ? "stripYouSub" : "stripGroupsSub")}
        action={
          you ? undefined : (
            <Link href="/go" className="shrink-0 text-body font-semibold text-ink transition-colors duration-150 hover:text-ink/70">
              {t("stripSaveTrip")} →
            </Link>
          )
        }
      />
      <Shelf variant="flat" top={EXPLORE_SPACING.headContent}>
        {data.groups.map((g) => (
          <div key={g.id} className="explore-slide shrink-0 self-start">
            <GroupCard
              tone="dark"
              group={g}
              joined={!!me && g.memberIds.includes(me.id)}
              onIn={() =>
                requireAuth(
                  () => {
                    const user = getCurrentUser(store);
                    if (user && now !== null) answerGroup(g.id, user.id, true, now);
                  },
                  { reason: "join" },
                )
              }
            />
          </div>
        ))}
        {data.people.map((p) => (
          <div key={p.userId} className="w-44 shrink-0 self-start">
            <PersonCard intent={p} />
          </div>
        ))}
      </Shelf>
    </section>
  );
}
