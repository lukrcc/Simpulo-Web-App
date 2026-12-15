"use client";

// Crew in the making and notices about your plans – runs in the browser after the mount, every minute (the mock's clock); later Cloud
// Functions. Renders nothing.
// · CLAUDE.md "I'm in → Crew in the making": a group forming with its 3 yeses gets its group chat (store.openCrewThread, "Bali · March crew")
//   for the signed-in member; groups past their 7 days without 3 yeses expire.
// · CLAUDE.md "Benachrichtigungen bei Intent-Treffern": for each of your active intents a notice in your "Simpulo" chat when a group forming
//   matches ("See group") or an open House does ("See House") – each once (the notice's id); your plan's month over → the intent expires and
//   "Still want to go somewhere? [Update plan]". Settings › Notifications › Your plans switches each kind (unset = on).
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { useMonthName } from "@/components/explore/SearchFields";
import { placeByName } from "@/lib/data/places";
import { houseCandidateOf, matchIntent } from "@/lib/intents/match";
import { setIntentStatus, settleGroups, useIntentState } from "@/lib/intents/store";
import type { Intent } from "@/lib/intents/types";
import { getCurrentUser, useStore } from "@/lib/store";
import { useNow } from "@/lib/useNow";
import { openSpots } from "@/lib/utils";
import { memberIndex } from "@/lib/groupRequest";

/** At most this many notices per intent and kind (the strongest matches). */
const MAX_PER_KIND = 2;

const searchHref = (intent: Intent, month: string) => {
  const q = new URLSearchParams();
  const place = intent.where.type !== "open" ? placeByName(intent.where.label) : null;
  if (place) q.set("place", place.id);
  q.set("month", month);
  return `/houses?${q.toString()}`;
};

export function CrewBridge() {
  const t = useTranslations("messages.crewChat");
  const tIntent = useTranslations("explore.intent");
  const monthName = useMonthName();
  const store = useStore();
  const me = store.currentUserId;
  const now = useNow();
  const { groups, intents } = useIntentState();
  const { openCrewThread, addSimpuloNotice, threads, stays } = store;
  const alerts = getCurrentUser(store)?.settings?.intentAlerts;

  useEffect(() => {
    if (now !== null) settleGroups(now);
  }, [now]);

  useEffect(() => {
    if (!me) return;
    for (const g of groups) {
      if (g.status !== "crew" || !g.memberIds.includes(me) || threads.some((th) => th.type === "crew" && th.groupId === g.id)) continue;
      const where = g.criteria.where.type === "open" ? tIntent("anywhere") : g.criteria.where.label;
      const month = g.criteria.months[0] ? monthName(g.criteria.months[0]) : tIntent("anyMonth");
      openCrewThread(g.id, t("title", { where, month }), g.memberIds);
    }
  }, [groups, me, threads, openCrewThread, t, tIntent, monthName]);

  // Asked along on a group request (CLAUDE.md "Entscheidungen nur in Manage"): a status card in your Simpulo chat, once per request – the
  // decision itself only in Manage.
  const { joinRequests } = store;
  useEffect(() => {
    if (!me) return;
    for (const r of joinRequests) {
      if (memberIndex(r, { userId: me }) > 0) addSimpuloNotice(`ntc-join-${r.id}`, { kind: "joinRequest", requestId: r.id });
    }
  }, [joinRequests, me, addSimpuloNotice]);

  // Notices about your plans.
  useEffect(() => {
    if (!me || now === null) return;
    const thisMonth = new Date(now).toISOString().slice(0, 7);
    const houses = stays
      .filter((s) => !s.isExample && s.status === "published" && s.acceptingRequests !== false && s.startDate > new Date(now).toISOString().slice(0, 10))
      .map((s) => houseCandidateOf(s, null, openSpots(s)));
    for (const intent of intents) {
      if (intent.userId !== me || intent.status !== "active") continue;
      const where = intent.where.type === "open" ? tIntent("anywhere") : intent.where.label;
      // The plan's months are over: it expires, one notice.
      if (intent.months.every((m) => m < thisMonth)) {
        setIntentStatus(intent.id, "expired");
        addSimpuloNotice(`ntc-exp-${intent.id}`, { kind: "notice", notice: "expired", where, month: monthName(intent.months.at(-1)!), href: "/go" });
        continue;
      }
      const month = intent.months.find((m) => m >= thisMonth) ?? intent.months[0];
      const found = matchIntent(intent, { houses, groups, intents: [] }, now);
      if (alerts?.groups !== false)
        for (const m of found.groups.slice(0, MAX_PER_KIND))
          addSimpuloNotice(`ntc-grp-${intent.id}-${m.item.id}`, { kind: "notice", notice: "group", where, month: monthName(month), href: searchHref(intent, month), count: m.item.memberIds.length, size: m.item.targetSize });
      if (alerts?.houses !== false)
        for (const m of found.houses.slice(0, MAX_PER_KIND)) {
          const stay = stays.find((s) => s.id === m.item.id);
          if (stay) addSimpuloNotice(`ntc-house-${intent.id}-${stay.id}`, { kind: "notice", notice: "house", where, month: monthName(month), href: `/house/${stay.slug}` });
        }
    }
  }, [me, now, intents, groups, stays, alerts, addSimpuloNotice, tIntent, monthName]);

  return null;
}
