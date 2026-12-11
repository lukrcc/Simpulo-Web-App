"use client";

// /admin/intents (CLAUDE.md "Admin › Intents"): the concierge start of the Intent-Engine – the admin matches by hand. Two views:
// Häufungen – the active intents grouped by place and month ("38 × Bali · März"), most first, with their vibes; a cluster opens its intents
// (face, months, length, vibes, budget) with checkboxes, the target size, and "Gruppe vorschlagen" creates a GroupForming (createdBy admin,
// proposed to the picked people) · Gruppen – every group forming with status, yeses and expiry. A list page like Aufgaben (no card overview).
// Data: lib/intents (mock). Only month + city/region shown, never exact dates.
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { appendAdminLog } from "@/lib/admin/store";
import { convert } from "@/lib/currency";
import { day, month as monthLabel, num } from "@/lib/i18n/adminFormat";
import { GROUP_FORMING, groupStateAt } from "@/lib/intents/match";
import { saveGroup, useIntentState } from "@/lib/intents/store";
import type { GroupForming, Intent } from "@/lib/intents/types";
import { findUser, getCurrentUser, useStore } from "@/lib/store";
import { useNow } from "@/lib/useNow";
import { VIBES } from "@/lib/catalog";
import { cn } from "@/lib/utils";

/** The app's theme names (they stay English in the admin). */
const VIBE_NAME = new Map<string, string>(VIBES.map((v) => [v.key, v.label]));
const vibeName = (v: string) => VIBE_NAME.get(v) ?? v;
import { AdminButton } from "./AdminButton";
import { AdminListDetail, AdminTabs } from "./AdminLayout";
import { AdminShell } from "./AdminShell";

type View = "clusters" | "groups";
type GroupFilter = "active" | "all";
const SIZES = [3, 4, 5, 6, 8] as const;

interface Cluster {
  key: string;
  where: Intent["where"];
  month: string;
  intents: Intent[];
  /** vibe → count, most first */
  vibes: [string, number][];
}

/** The active intents by place (label) and month – an intent over two months counts in both. Most first. */
function clustersOf(intents: readonly Intent[]): Cluster[] {
  const map = new Map<string, Cluster>();
  for (const i of intents) {
    if (i.status !== "active") continue;
    for (const m of i.months) {
      const key = `${i.where.type === "open" ? "open" : i.where.label.toLowerCase()}|${m}`;
      const c = map.get(key) ?? { key, where: i.where, month: m, intents: [], vibes: [] };
      c.intents.push(i);
      map.set(key, c);
    }
  }
  for (const c of map.values()) {
    const count = new Map<string, number>();
    c.intents.forEach((i) => i.vibes.forEach((v) => count.set(v, (count.get(v) ?? 0) + 1)));
    c.vibes = [...count.entries()].sort((a, b) => b[1] - a[1]);
  }
  return [...map.values()].sort((a, b) => b.intents.length - a.intents.length || a.month.localeCompare(b.month));
}

export function AdminIntents() {
  const t = useTranslations("admin.intents");
  const { intents, groups } = useIntentState();
  const now = useNow();
  const [view, setView] = useState<View>("clusters");
  const [filter, setFilter] = useState<GroupFilter>("active");
  const [picked, setPicked] = useState<string | null>(null);
  const clusters = useMemo(() => clustersOf(intents), [intents]);
  const where = (w: Intent["where"]) => (w.type === "open" ? t("anywhere") : w.label);

  // Groups: status at now (an unsettled expiry shows as expired), newest first; "Aktiv" = forming and crew.
  const shownGroups = groups
    .map((g) => ({ ...g, status: now === null ? g.status : groupStateAt(g, now) }))
    .filter((g) => filter === "all" || g.status !== "expired")
    .toSorted((a, b) => b.createdAt.localeCompare(a.createdAt));

  const clusterRows = clusters.map((c) => ({
    id: c.key,
    title: t("cluster", { count: c.intents.length, where: where(c.where), month: monthLabel(c.month) }),
    meta: c.vibes.slice(0, 4).map(([v, n]) => `${vibeName(v)} ${n}`).join(" · ") || "–",
  }));
  const groupRows = shownGroups.map((g) => ({
    id: g.id,
    status: g.status === "crew" ? ("good" as const) : g.status === "expired" ? null : ("warning" as const),
    title: `${where(g.criteria.where)} · ${g.criteria.months.map(monthLabel).join("–")}`,
    meta: `${t(`status.${g.status}`)} · ${t("members", { count: g.memberIds.length, size: g.targetSize })} · ${t(`by.${g.createdBy}`)}`,
    aside: <span className="tabular-nums text-muted">{t(g.status === "expired" ? "expired" : "expires", { date: day(g.expiresAt) })}</span>,
  }));

  const rows = view === "clusters" ? clusterRows : groupRows;
  const selectedId = rows.some((r) => r.id === picked) ? picked : (rows[0]?.id ?? null);
  const cluster = view === "clusters" ? clusters.find((c) => c.key === selectedId) : undefined;
  const group = view === "groups" ? shownGroups.find((g) => g.id === selectedId) : undefined;

  return (
    <AdminShell
      title={t("title")}
      tabs={<AdminTabs<View> label={t("tabsLabel")} value={view} onChange={(v) => (setView(v), setPicked(null))} tabs={[{ value: "clusters", label: t("tabs.clusters"), count: clusters.length }, { value: "groups", label: t("tabs.groups"), count: groups.filter((g) => g.status !== "expired").length }]} />}
      aside={view === "groups" ? <AdminTabs<GroupFilter> label={t("statusLabel")} level="sub" value={filter} onChange={(v) => (setFilter(v), setPicked(null))} tabs={[{ value: "active", label: t("statusTabs.active") }, { value: "all", label: t("statusTabs.all") }]} /> : undefined}
    >
      <AdminListDetail
        calm
        listScroll
        label={t("title")}
        rows={rows}
        selectedId={selectedId}
        onSelect={setPicked}
        empty={<p className="text-body text-muted">{view === "clusters" ? t("emptyClusters") : t("emptyGroups")}</p>}
        detail={cluster ? <ClusterDetail key={cluster.key} cluster={cluster} where={where(cluster.where)} /> : group ? <GroupDetail group={group} /> : null}
      />
    </AdminShell>
  );
}

/** A cluster's intents with checkboxes, the target size and "Gruppe vorschlagen". */
function ClusterDetail({ cluster, where }: { cluster: Cluster; where: string }) {
  const t = useTranslations("admin.intents");
  const store = useStore();
  const now = useNow();
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const [size, setSize] = useState<number>(5);
  const [done, setDone] = useState(false);
  const toggle = (id: string) => setChosen((s) => (s.has(id) ? new Set([...s].filter((x) => x !== id)) : new Set(s).add(id)));

  const propose = () => {
    if (now === null || chosen.size === 0) return;
    const picked = cluster.intents.filter((i) => chosen.has(i.id));
    // The group's criteria from the picked intents: their place and month, the widest length, the two most wanted vibes, the budget in EUR.
    const vibeCount = new Map<string, number>();
    picked.forEach((i) => i.vibes.forEach((v) => vibeCount.set(v, (vibeCount.get(v) ?? 0) + 1)));
    const vibes = [...vibeCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([v]) => v) as Intent["vibes"];
    const eur = (i: Intent, n: number) => convert(n, i.budget.currency, "EUR");
    const created = new Date(now).toISOString();
    const group: GroupForming = {
      id: `grp-admin-${now.toString(36)}`,
      criteria: {
        where: cluster.where,
        months: [cluster.month],
        durationWeeks: { min: Math.min(...picked.map((i) => i.durationWeeks.min)), max: Math.max(...picked.map((i) => i.durationWeeks.max)) },
        vibes,
        budget: { min: Math.round(Math.min(...picked.map((i) => eur(i, i.budget.min)))), max: Math.round(Math.max(...picked.map((i) => eur(i, i.budget.max)))), currency: "EUR" },
      },
      memberIds: [],
      targetSize: size,
      expiresAt: new Date(now + GROUP_FORMING.expiresDays * 86_400_000).toISOString(),
      status: "forming",
      createdBy: "admin",
      createdAt: created,
      // Only people with an account (waitlist intents have only an email).
      proposedTo: picked.map((i) => i.userId).filter(Boolean),
    };
    saveGroup(group);
    appendAdminLog("group_proposed", `${where} · ${monthLabel(cluster.month)} · ${picked.length}`, getCurrentUser(store)?.id ?? "unknown", group.id);
    setChosen(new Set());
    setDone(true);
  };

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h2 className="text-h3 text-ink">{t("cluster", { count: cluster.intents.length, where, month: monthLabel(cluster.month) })}</h2>
        {cluster.vibes.length > 0 && (
          <p className="mt-2 flex flex-wrap gap-1.5">
            {cluster.vibes.map(([v, n]) => (
              <span key={v} className="rounded-full bg-ink/6 px-2.5 py-0.5 text-small text-ink">
                {vibeName(v)} <span className="tabular-nums text-muted">{num(n)}</span>
              </span>
            ))}
          </p>
        )}
      </div>

      <div className="flex items-center justify-between gap-3">
        <p className="text-small font-semibold text-ink">{t("pick")}</p>
        <span className="flex gap-3 text-small">
          <button type="button" className="text-muted hover:text-ink" onClick={() => setChosen(new Set(cluster.intents.map((i) => i.id)))}>{t("selectAll")}</button>
          <button type="button" className="text-muted hover:text-ink" onClick={() => setChosen(new Set())}>{t("selectNone")}</button>
        </span>
      </div>
      <ul className="flex flex-col border-t border-ink/8">
        {cluster.intents.map((i) => {
          const user = findUser(store, i.userId);
          const open = i.budget.max >= 1_000_000;
          return (
            <li key={i.id} className="border-b border-ink/8">
              <label className="flex cursor-pointer items-center gap-3 py-2.5">
                <input type="checkbox" checked={chosen.has(i.id)} onChange={() => toggle(i.id)} className="size-4 shrink-0 accent-(--text)" />
                {user && <PersonPhoto src={user.photos[0]} alt="" name={user.name} size={32} className="size-8 shrink-0 rounded-full" />}
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-body text-ink">
                    {user?.name.split(" ")[0] ?? i.email ?? i.userId}
                    {i.source === "waitlist" ? <span className="ml-2 rounded-full bg-ink/6 px-2 py-0.5 text-small text-muted">{t("sourceWaitlist")}</span> : !i.visible && <span className="ml-2 text-small text-muted">· {t("hidden")}</span>}
                  </span>
                  <span className="truncate text-small text-muted">
                    {i.months.map(monthLabel).join("–")} · {t("duration", { min: i.durationWeeks.min, max: i.durationWeeks.max })} · {open ? t("noBudget") : t("budget", { min: num(i.budget.min), max: num(i.budget.max), currency: i.budget.currency })}
                  </span>
                </span>
                <span className="hidden shrink-0 text-small text-muted md:block">{i.vibes.map(vibeName).join(", ")}</span>
              </label>
            </li>
          );
        })}
      </ul>

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-small font-semibold text-ink">{t("targetSize")}</span>
          <AdminTabs<string> label={t("targetSize")} level="sub" value={String(size)} onChange={(v) => setSize(Number(v))} tabs={SIZES.map((n) => ({ value: String(n), label: String(n) }))} />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <AdminButton variant="primary" onClick={propose} disabled={chosen.size === 0 || now === null}>
            {t("propose")}
          </AdminButton>
          <p className={cn("text-small", done ? "text-ink" : "text-muted")}>{done ? t("proposed") : chosen.size === 0 ? t("noneSelected") : t("proposeHint")}</p>
        </div>
      </div>
    </div>
  );
}

/** One group: criteria, status, expiry, who said yes, who it was proposed to. */
function GroupDetail({ group }: { group: GroupForming }) {
  const t = useTranslations("admin.intents");
  const store = useStore();
  const members = group.memberIds.flatMap((id) => findUser(store, id) ?? []);
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-h3 text-ink">
        {group.criteria.where.type === "open" ? t("anywhere") : group.criteria.where.label} · {group.criteria.months.map(monthLabel).join("–")}
      </h2>
      <dl className="grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)] gap-x-6 border-t border-ink/8">
        {[
          [t("statusLabel"), t(`status.${group.status}`)],
          [t("targetSize"), t("members", { count: group.memberIds.length, size: group.targetSize })],
          [t("expiry"), day(group.expiresAt)],
          [t("vibes"), group.criteria.vibes.map(vibeName).join(", ") || "–"],
          [t(`by.${group.createdBy}`), group.proposedTo?.length ? t("proposedTo", { count: group.proposedTo.length }) : "–"],
        ].map(([k, v]) => (
          <div key={k} className="col-span-2 grid grid-cols-subgrid border-b border-ink/8 py-2.5">
            <dt className="text-body text-muted">{k}</dt>
            <dd className="text-body text-ink">{v}</dd>
          </div>
        ))}
      </dl>
      <div>
        <p className="mb-2 text-small font-semibold text-ink">{t("memberList")}</p>
        {members.length === 0 ? (
          <p className="text-body text-muted">{t("noMembers")}</p>
        ) : (
          <ul className="flex flex-wrap gap-3">
            {members.map((u) => (
              <li key={u.id} className="flex items-center gap-2">
                <PersonPhoto src={u.photos[0]} alt="" name={u.name} size={28} className="size-7 rounded-full" />
                <span className="text-body text-ink">{u.name.split(" ")[0]}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
