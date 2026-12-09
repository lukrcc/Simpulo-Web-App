"use client";

// /admin/prelaunch – the steering board until the launch (CLAUDE.md "Admin › Pre-Launch"). Eight cards on the overview, each to its capsule:
// Ziele (count goals as bars, the host mix, start dates by month) · Zeitplan (four phases, the week plan with ticks) · Hosts (pipeline per
// type, the list with its own ?src= link, the pitch texts) · Warteliste (total, growth a week, sources) · Places (the owner pipeline) · Content
// (the pre-launch posts) · Launch-Tag (the checklist, a pointer to the phase switch) · Erkenntnisse (notes from Phase 0). Counts only – never
// money goals. Live numbers come from the data (Houses, the waitlist, Places); the board's own lists are AdminData.prelaunchBoard.
import { Check, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { inputStyles } from "@/components/ui/Input";
import { EARLY_ACCESS_HOURS, HOST_MIX_TARGET, LAUNCH_DAY_STEPS, PITCH_TEMPLATES, PRELAUNCH_GOALS, PRELAUNCH_LAUNCH, PRELAUNCH_PHASES, PRELAUNCH_POSTS_TARGET, PRELAUNCH_WEEKS, START_MONTHS, WAITLIST_SOURCE_GROUPS, type WaitlistSourceGroup } from "@/config/admin/prelaunch";
import { HOST_STAGES, INSIGHT_KINDS, POST_PILLARS, POST_STATUSES, PRELAUNCH_HOST_TYPES, mockPrelaunchBoard, type InsightKind, type PrelaunchBoard as Board, type PrelaunchHostType } from "@/lib/data/prelaunchBoard";
import { useAdminActions } from "@/lib/admin/actions";
import { useAdminData } from "@/lib/admin/store";
import { useAdminTab } from "@/lib/admin/urlState";
import { useAdminInputs } from "@/lib/admin/useAdminInputs";
import { day, num } from "@/lib/i18n/adminFormat";
import { copyText } from "@/lib/clipboard";
import { onlineHouses } from "@/lib/launchCockpit";
import { linkBase } from "@/lib/links";
import { publicPlaces } from "@/lib/simpuloPlaces";
import { useStore } from "@/lib/store";
import type { Stay } from "@/lib/types";
import { cn, openSpots } from "@/lib/utils";
import { AdminButton } from "./AdminButton";
import { AdminShell } from "./AdminShell";
import { useOwnerLeads } from "./AdminOwners";
import { OWNER_PIPELINE } from "@/lib/data/ownerLeads";
import { numberPool, TopicCards, TopicHeader } from "./AdminTopics";

type Tab = "overview" | "goals" | "schedule" | "hosts" | "waitlist" | "places" | "content" | "launchday" | "insights";
const TABS: readonly Tab[] = ["overview", "goals", "schedule", "hosts", "waitlist", "places", "content", "launchday", "insights"];
const DAY_MS = 86_400_000;
const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
const mondayOf = (iso: string) => addDays(iso, -((new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7));

export function PrelaunchBoard() {
  const t = useTranslations("admin.preLaunch");
  const { tab } = useAdminTab<Tab>(TABS, "overview");
  return (
    <AdminShell title={t("title")} tabs={<TopicHeader page="prelaunch" title={t("title")} />}>
      {tab === "overview" && <Overview />}
      {tab === "goals" && <Goals />}
      {tab === "schedule" && <Schedule />}
      {tab === "hosts" && <Hosts />}
      {tab === "waitlist" && <Waitlist />}
      {tab === "places" && <Places />}
      {tab === "content" && <Content />}
      {tab === "launchday" && <LaunchDay />}
      {tab === "insights" && <Insights />}
    </AdminShell>
  );
}

/** Everything the page reads: the board, the live Houses, Places and waitlist, today. */
function usePrelaunch() {
  const data = useAdminData();
  const store = useStore();
  const { today } = useAdminInputs();
  const board: Board = data.prelaunchBoard ?? mockPrelaunchBoard();
  const online = onlineHouses(store.stays, today);
  const full = online.filter((s) => openSpots(s) === 0);
  const places = publicPlaces(store.places);
  const waitlist = data.waitlist.filter((w) => !w.unsubscribedAt);
  return { board, online, full, places, waitlist, today, stays: store.stays };
}

/** Pro hosts and creators: a host fee on the House (hosted) or a host's reach. */
const isPro = (s: Stay) => Boolean(s.hostFeePerPerson && s.hostFeePerPerson > 0);

function sourceGroupOf(src: string | null): WaitlistSourceGroup {
  const s = (src ?? "").toLowerCase();
  return (Object.keys(WAITLIST_SOURCE_GROUPS) as (keyof typeof WAITLIST_SOURCE_GROUPS)[]).find((g) => s && WAITLIST_SOURCE_GROUPS[g](s)) ?? "other";
}

/** The waitlist by week (the last eight weeks, Mondays). */
function weeklyGrowth(entries: readonly { createdAt: string }[], today: string) {
  const monday = mondayOf(today);
  return Array.from({ length: 8 }, (_, i) => {
    const from = addDays(monday, (i - 7) * 7);
    const to = addDays(from, 7);
    return { from, count: entries.filter((e) => e.createdAt.slice(0, 10) >= from && e.createdAt.slice(0, 10) < to).length, current: i === 7 };
  });
}

/** A thin bar in the page's colour (actual against target). */
function Bar({ ratio }: { ratio: number }) {
  return (
    <span aria-hidden className="relative block h-3 rounded-[4px] bg-adm-chart-track">
      <span className="absolute inset-y-0 left-0 rounded-[4px] border-[1.5px] border-adm-chart-primary bg-(--adm-chart-fill)" style={{ width: `${Math.min(1, Math.max(0, ratio)) * 100}%` }} />
    </span>
  );
}

/** Columns (bars only) with a label under each. */
function Columns({ items }: { items: readonly { key: string; label: string; value: number; current?: boolean; muted?: boolean }[] }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className="flex h-44 items-end gap-2">
      {items.map((i) => (
        <li key={i.key} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5" data-tooltip-info={`${i.label}: ${num(i.value)}`}>
          <span className="text-small tabular-nums text-ink">{num(i.value)}</span>
          <span
            aria-hidden
            className={cn("w-full max-w-14 rounded-t-[5px] border-[1.5px]", i.current ? "border-dashed border-adm-chart-hover bg-(--adm-chart-fill-current)" : i.muted ? "border-adm-chart-track bg-adm-chart-track" : "border-adm-chart-primary bg-(--adm-chart-fill)")}
            style={{ height: `${Math.max(i.value / max, 0.02) * 100}%` }}
          />
          <span className="truncate text-small text-muted">{i.label}</span>
        </li>
      ))}
    </ul>
  );
}

function Block({ title, tooltip, children, className }: { title?: string; tooltip?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-xl bg-(--adm-block) p-5", className)}>
      {title && (
        <h2 className="mb-4 text-h3 text-ink" {...(tooltip && { "data-tooltip-info": tooltip })}>
          {title}
        </h2>
      )}
      {children}
    </section>
  );
}

function Tick({ on, onClick, label }: { on: boolean; onClick: () => void; label: string }) {
  return (
    <button type="button" role="checkbox" aria-checked={on} aria-label={label} onClick={onClick} className={cn("adm-press inline-flex size-5 shrink-0 items-center justify-center rounded-md border-[1.5px]", on ? "border-ink bg-ink text-inverse" : "border-ink/30")}>
      {on && <Check className="size-3.5" strokeWidth={2.5} aria-hidden />}
    </button>
  );
}

function Select<T extends string>({ value, options, labelOf, onChange, label }: { value: T; options: readonly T[]; labelOf: (v: T) => string; onChange: (v: T) => void; label: string }) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value as T)} className={cn(inputStyles, "h-9 w-auto! px-2 text-small")}>
      {options.map((o) => (
        <option key={o} value={o}>
          {labelOf(o)}
        </option>
      ))}
    </select>
  );
}

// ── Übersicht ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

function Overview() {
  const t = useTranslations("admin.preLaunch.card");
  const ts = useTranslations("admin.preLaunch.waitlist.sourceNames");
  const { board, online, full, places, waitlist, today } = usePrelaunch();
  const owners = useOwnerLeads();
  const phase = PRELAUNCH_PHASES.find((p) => today >= p.from && today <= p.to) ?? (today < PRELAUNCH_PHASES[0].from ? PRELAUNCH_PHASES[0] : PRELAUNCH_PHASES.at(-1)!);
  const week = PRELAUNCH_WEEKS.toReversed().find((w) => w.week <= today) ?? PRELAUNCH_WEEKS[0];
  const weekOpen = week.tasks.filter((_, i) => !board.checks[`week:${week.week}:${i}`]).length;
  const monday = mondayOf(today);
  const sources = new Map<WaitlistSourceGroup, number>();
  for (const w of waitlist) sources.set(sourceGroupOf(w.source), (sources.get(sourceGroupOf(w.source)) ?? 0) + 1);
  const top = [...sources.entries()].filter(([g]) => g !== "other").toSorted((a, b) => b[1] - a[1])[0];
  const days = Math.max(0, Math.round((Date.parse(PRELAUNCH_LAUNCH) - Date.parse(today)) / DAY_MS));
  const last = board.insights.toSorted((a, b) => b.date.localeCompare(a.date))[0];
  const pool = numberPool([], {
    housesOnline: { label: t("housesOnline"), value: `${num(online.length)}/${num(PRELAUNCH_GOALS.houses.from)}` },
    full: { label: t("full"), value: `${num(full.length)}/${num(PRELAUNCH_GOALS.full.from)}` },
    placesLive: { label: t("placesLive"), value: `${num(places.length)}/${num(PRELAUNCH_GOALS.places.from)}` },
    waitlist: { label: t("waitlist"), value: `${num(waitlist.length)}/${num(PRELAUNCH_GOALS.waitlist.from)}` },
    phase: { label: t("phase"), value: phase.title },
    weekFocus: { label: t("weekFocus"), value: week.focus },
    weekOpen: { label: t("weekOpen"), value: num(weekOpen) },
    hostsLive: { label: t("hostsLive"), value: `${num(board.hosts.filter((h) => h.stage === "live").length)}/${num(board.hosts.length)}` },
    hostsCall: { label: t("hostsCall"), value: num(board.hosts.filter((h) => h.stage === "call").length) },
    founding: { label: t("founding"), value: num(board.hosts.filter((h) => h.founding).length) },
    waitlistTotal: { label: t("waitlistTotal"), value: num(waitlist.length) },
    waitlistWeek: { label: t("waitlistWeek"), value: `+${num(waitlist.filter((w) => w.createdAt.slice(0, 10) >= monday).length)}` },
    topSource: top ? { label: t("topSource"), value: ts(top[0]) } : null,
    placesPipelineLive: { label: t("placesPipelineLive"), value: num(owners.filter((o) => o.stage === "live").length) },
    placesPipeline: { label: t("placesPipeline"), value: num(owners.filter((o) => o.stage !== "live" && o.stage !== "rejected").length) },
    posted: { label: t("posted"), value: `${num(board.posts.filter((p) => p.status === "posted").length)}/${num(PRELAUNCH_POSTS_TARGET)}` },
    inWork: { label: t("inWork"), value: num(board.posts.filter((p) => p.status === "filmed" || p.status === "edited").length) },
    ideas: { label: t("ideas"), value: num(board.posts.filter((p) => p.status === "idea").length) },
    daysToLaunch: { label: t("daysToLaunch"), value: num(days) },
    launchDate: { label: t("launchDate"), value: day(PRELAUNCH_LAUNCH) },
    dayDone: { label: t("dayDone"), value: `${num(LAUNCH_DAY_STEPS.filter((s) => board.checks[`day:${s.id}`]).length)}/${num(LAUNCH_DAY_STEPS.length)}` },
    insights: { label: t("insights"), value: num(board.insights.length) },
    lastInsight: last ? { label: t("lastInsight"), value: day(last.date) } : null,
    works: { label: t("works"), value: num(board.insights.filter((i) => i.kind === "works").length) },
  });
  return <TopicCards page="prelaunch" pool={pool} />;
}

// ── Ziele ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

function Goals() {
  const t = useTranslations("admin.preLaunch.goals");
  const { online, full, places, waitlist } = usePrelaunch();
  const rows = [
    { key: "houses", label: t("houses"), value: online.length, goal: PRELAUNCH_GOALS.houses },
    { key: "full", label: t("full"), value: full.length, goal: PRELAUNCH_GOALS.full },
    { key: "places", label: t("places"), value: places.length, goal: PRELAUNCH_GOALS.places },
    { key: "waitlist", label: t("waitlist"), value: waitlist.length, goal: PRELAUNCH_GOALS.waitlist },
  ];
  const pro = online.filter(isPro).length;
  const proShare = online.length ? pro / online.length : 0;
  const launchMonth = PRELAUNCH_LAUNCH.slice(0, 7);
  const months = Array.from({ length: START_MONTHS }, (_, i) => {
    const d = new Date(`${launchMonth}-01T00:00:00Z`);
    d.setUTCMonth(d.getUTCMonth() + i);
    return d.toISOString().slice(0, 7);
  });
  const monthLabel = (m: string) => new Intl.DateTimeFormat("de", { month: "short", timeZone: "UTC" }).format(new Date(`${m}-15T00:00:00Z`));
  return (
    <div className="grid gap-4 split:grid-cols-2">
      <Block title={t("title")}>
        <ul className="flex flex-col gap-4">
          {rows.map((r) => (
            <li key={r.key} className="flex flex-col gap-1.5">
              <span className="flex items-baseline justify-between gap-3 text-body">
                <span className="text-ink">{r.label}</span>
                <span className="tabular-nums text-ink">
                  {num(r.value)} <span className="text-small text-muted">· {t("target", { from: num(r.goal.from), to: num(r.goal.to) })}</span>
                </span>
              </span>
              <Bar ratio={r.value / r.goal.from} />
            </li>
          ))}
        </ul>
      </Block>
      <Block title={t("mix")} tooltip={t("mixInfo")}>
        <div className="flex flex-col gap-3">
          <span className="flex items-baseline justify-between text-body">
            <span className="text-ink">{t("mixPro")}</span>
            <span className="tabular-nums text-ink">{num(pro)} · {num(Math.round(proShare * 100))} %</span>
          </span>
          <Bar ratio={proShare} />
          <span className="flex items-baseline justify-between text-body">
            <span className="text-ink">{t("mixNormal")}</span>
            <span className="tabular-nums text-ink">{num(online.length - pro)} · {num(Math.round((1 - proShare) * 100))} %</span>
          </span>
          <Bar ratio={1 - proShare} />
          <p className="text-small text-muted">{t("mixTarget", { share: num(Math.round(HOST_MIX_TARGET * 100)) })}</p>
        </div>
      </Block>
      <Block title={t("starts")} tooltip={t("startsInfo")} className="split:col-span-2">
        <Columns items={months.map((m) => {
          const count = online.filter((s) => s.startDate.slice(0, 7) === m).length;
          return { key: m, label: count === 0 ? `${monthLabel(m)} · ${t("gap")}` : monthLabel(m), value: count, muted: count === 0 };
        })} />
      </Block>
    </div>
  );
}

// ── Zeitplan ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

function Schedule() {
  const t = useTranslations("admin.preLaunch.schedule");
  const { board, today } = usePrelaunch();
  const actions = useAdminActions();
  const toggle = (key: string, text: string) => {
    const checks = { ...board.checks };
    if (checks[key]) delete checks[key];
    else checks[key] = new Date().toISOString();
    actions.setPrelaunchBoard({ checks }, `${text} · ${checks[key] ? "erledigt" : "offen"}`);
  };
  const thisWeek = mondayOf(today);
  return (
    <div className="flex flex-col gap-6">
      <section aria-label={t("phases")} className="grid gap-4 sm:grid-cols-2 split:grid-cols-4">
        {PRELAUNCH_PHASES.map((p) => {
          const now = today >= p.from && today <= p.to;
          return (
            <div key={p.id} className={cn("flex flex-col gap-2 rounded-xl bg-(--adm-block) p-5", now && "ring-1 ring-(--adm-page-color)")}>
              <span className="text-small text-muted">
                {day(p.from)} – {day(p.to)}
                {now && <span className="ml-2 font-semibold text-(--adm-page-color)">{t("now")}</span>}
              </span>
              <span className="text-h3 text-ink">{p.title}</span>
              <span className="text-small text-muted">{p.text}</span>
            </div>
          );
        })}
      </section>
      <Block title={t("weeks")}>
        <ol className="grid gap-4 sm:grid-cols-2 split:grid-cols-3">
          {PRELAUNCH_WEEKS.map((w) => {
            const done = w.tasks.filter((_, i) => board.checks[`week:${w.week}:${i}`]).length;
            return (
              <li key={w.week} className={cn("flex flex-col gap-2 rounded-lg p-3", w.week === thisWeek ? "bg-(--adm-row-on) ring-1 ring-(--adm-page-color)" : "")}>
                <span className="flex items-baseline justify-between gap-2">
                  <span className="text-body font-semibold text-ink">{t("week", { date: day(w.week) })}</span>
                  <span className="text-small tabular-nums text-muted">{t("done", { done, total: w.tasks.length })}</span>
                </span>
                <span className="text-small text-muted">{t("focus", { focus: w.focus })}</span>
                <ul className="flex flex-col gap-1.5">
                  {w.tasks.map((task, i) => {
                    const key = `week:${w.week}:${i}`;
                    return (
                      <li key={key} className="flex items-start gap-2 text-small text-ink">
                        <Tick on={Boolean(board.checks[key])} onClick={() => toggle(key, task)} label={task} />
                        <span className={cn(board.checks[key] && "text-muted line-through")}>{task}</span>
                      </li>
                    );
                  })}
                </ul>
              </li>
            );
          })}
        </ol>
      </Block>
    </div>
  );
}

// ── Hosts ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

function Hosts() {
  const t = useTranslations("admin.preLaunch.hosts");
  const { board } = usePrelaunch();
  const actions = useAdminActions();
  const [copied, setCopied] = useState<string | null>(null);
  const setHost = (id: string, patch: Partial<Board["hosts"][number]>, what: string) =>
    actions.setPrelaunchBoard({ hosts: board.hosts.map((h) => (h.id === id ? { ...h, ...patch } : h)) }, what);
  return (
    <div className="flex flex-col gap-6">
      <Block title={t("pipeline")}>
        <div className="overflow-x-auto">
          <table className="w-full text-small">
            <thead>
              <tr className="text-left text-muted">
                <th className="py-1.5 pr-4 font-normal" />
                {HOST_STAGES.map((s) => (
                  <th key={s} className="px-2 py-1.5 font-normal">{t(`stages.${s}`)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {PRELAUNCH_HOST_TYPES.map((type) => {
                const mine = board.hosts.filter((h) => h.type === type);
                return (
                  <tr key={type}>
                    <th className="py-2 pr-4 text-left font-semibold text-ink">{t(`types.${type}`)}</th>
                    {HOST_STAGES.map((s) => {
                      const n = mine.filter((h) => h.stage === s).length;
                      return (
                        <td key={s} className="px-2 py-2">
                          <span className="flex items-center gap-2">
                            <span className="w-5 tabular-nums text-ink">{num(n)}</span>
                            <span className="flex-1"><Bar ratio={mine.length ? n / mine.length : 0} /></span>
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Block>
      <Block title={t("list")}>
        <div className="overflow-x-auto">
          <table className="w-full text-small">
            <thead>
              <tr className="text-left text-muted">
                {["name", "type", "city", "stage", "next", "link", "founding"].map((k) => (
                  <th key={k} className="px-2 py-1.5 font-normal">{t(k as "name")}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {board.hosts.map((h) => {
                const link = `${linkBase()}/?src=${encodeURIComponent(h.src)}`;
                return (
                  <tr key={h.id} className="align-middle">
                    <td className="px-2 py-1.5 font-semibold text-ink">{h.name}</td>
                    <td className="px-2 py-1.5 text-ink">{t(`types.${h.type}`)}</td>
                    <td className="px-2 py-1.5 text-ink">{h.city}</td>
                    <td className="px-2 py-1.5">
                      <Select value={h.stage} options={HOST_STAGES} labelOf={(s) => t(`stages.${s}`)} label={t("stage")} onChange={(stage) => setHost(h.id, { stage }, `Host ${h.name} · ${t(`stages.${stage}`)}`)} />
                    </td>
                    <td className="px-2 py-1.5">
                      <input defaultValue={h.next} aria-label={t("next")} onBlur={(e) => e.target.value !== h.next && setHost(h.id, { next: e.target.value }, `Host ${h.name} · nächster Schritt`)} className={cn(inputStyles, "h-9 min-w-40 px-2 text-small")} />
                    </td>
                    <td className="px-2 py-1.5">
                      <button
                        type="button"
                        onClick={() => void copyText(link).then(() => setCopied(h.id))}
                        className="adm-press font-mono text-small text-muted hover:text-ink"
                        data-tooltip-info={link}
                      >
                        {copied === h.id ? t("copied") : `?src=${h.src}`}
                      </button>
                    </td>
                    <td className="px-2 py-1.5">
                      <Tick on={h.founding} label={t("founding")} onClick={() => setHost(h.id, { founding: !h.founding }, `Host ${h.name} · Founding ${h.founding ? "nein" : "ja"}`)} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Block>
      <Block title={t("pitch")} tooltip={t("pitchInfo")}>
        <div className="grid gap-4 split:grid-cols-3">
          {PRELAUNCH_HOST_TYPES.map((type) => (
            <Pitch key={type} type={type} board={board} />
          ))}
        </div>
      </Block>
    </div>
  );
}

function Pitch({ type, board }: { type: PrelaunchHostType; board: Board }) {
  const t = useTranslations("admin.preLaunch.hosts");
  const actions = useAdminActions();
  const text = board.pitches[type] ?? PITCH_TEMPLATES[type];
  return (
    <label className="flex flex-col gap-2">
      <span className="text-body font-semibold text-ink">{t(`types.${type}`)}</span>
      <textarea
        key={text}
        defaultValue={text}
        rows={6}
        onBlur={(e) => e.target.value !== text && actions.setPrelaunchBoard({ pitches: { ...board.pitches, [type]: e.target.value } }, `Ansprache ${t(`types.${type}`)}`)}
        className={cn(inputStyles, "h-auto py-2 text-small")}
      />
      {board.pitches[type] !== undefined && (
        <AdminButton variant="secondary" onClick={() => { const { [type]: _drop, ...rest } = board.pitches; void _drop; actions.setPrelaunchBoard({ pitches: rest }, `Ansprache ${t(`types.${type}`)} · zurückgesetzt`); }}>
          {t("reset")}
        </AdminButton>
      )}
    </label>
  );
}

// ── Warteliste ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

function Waitlist() {
  const t = useTranslations("admin.preLaunch.waitlist");
  const { waitlist, today } = usePrelaunch();
  const confirmed = waitlist.filter((w) => w.confirmedAt !== null).length;
  const groups: WaitlistSourceGroup[] = ["hostLinks", "coworking", "communities", "content", "other"];
  const bySource = groups.map((g) => ({ g, n: waitlist.filter((w) => sourceGroupOf(w.source) === g).length }));
  const max = Math.max(1, ...bySource.map((b) => b.n));
  return (
    <div className="grid gap-4 split:grid-cols-3">
      <Block>
        <p className="text-small text-muted">{t("total")}</p>
        <p className="mt-1 text-display tabular-nums text-ink">{num(waitlist.length)}</p>
        <p className="mt-1 text-small text-muted">{num(confirmed)} {t("confirmed")}</p>
      </Block>
      <Block title={t("early")} className="split:col-span-2">
        <p className="text-body text-ink">{t("earlyText", { hours: EARLY_ACCESS_HOURS })}</p>
      </Block>
      <Block title={t("weekly")} className="split:col-span-2">
        <Columns items={weeklyGrowth(waitlist, today).map((w) => ({ key: w.from, label: day(w.from), value: w.count, current: w.current }))} />
      </Block>
      <Block title={t("sources")}>
        <ul className="flex flex-col gap-3">
          {bySource.map(({ g, n }) => (
            <li key={g} className="flex flex-col gap-1.5">
              <span className="flex justify-between text-small">
                <span className="text-ink">{t(`sourceNames.${g}`)}</span>
                <span className="tabular-nums text-ink">{num(n)}</span>
              </span>
              <Bar ratio={n / max} />
            </li>
          ))}
        </ul>
      </Block>
    </div>
  );
}

// ── Places ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

function Places() {
  const t = useTranslations("admin.preLaunch.places");
  const tl = useTranslations("admin.ownerLeads");
  // The owner pipeline (Admin › Owner, CLAUDE.md "Owner-Akquise") – the same list, never kept twice.
  const owners = useOwnerLeads();
  return (
    <div className="flex flex-col gap-6">
      <Block title={t("pipeline")}>
        <Columns items={OWNER_PIPELINE.map((s) => ({ key: s, label: tl(`stages.${s}`), value: owners.filter((o) => o.stage === s).length }))} />
      </Block>
      <Block title={t("list")}>
        <table className="w-full text-small">
          <thead>
            <tr className="text-left text-muted">
              {["name", "city", "type", "stage"].map((k) => (
                <th key={k} className="px-2 py-1.5 font-normal">{t(k as "name")}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {owners.map((o) => (
              <tr key={o.id}>
                <td className="px-2 py-1.5 font-semibold text-ink">{o.name}</td>
                <td className="px-2 py-1.5 text-ink">{o.city}</td>
                <td className="px-2 py-1.5 text-ink">{tl(`types.${o.type}`)}</td>
                <td className="px-2 py-1.5 text-ink">{tl(`stages.${o.stage}`)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <Link href="/admin/owners?tab=pipeline" className="mt-4 inline-block text-small font-semibold text-(--adm-page-color) hover:underline">
          {t("toOwners")} →
        </Link>
      </Block>
    </div>
  );
}

// ── Content ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

function Content() {
  const t = useTranslations("admin.preLaunch.content");
  const { board } = usePrelaunch();
  const actions = useAdminActions();
  const posted = board.posts.filter((p) => p.status === "posted").length;
  const setPost = (id: string, patch: Partial<Board["posts"][number]>, what: string) => actions.setPrelaunchBoard({ posts: board.posts.map((p) => (p.id === id ? { ...p, ...patch } : p)) }, what);
  return (
    <Block title={t("title")}>
      <p className="mb-2 text-small text-muted">{t("goal", { done: num(posted), target: num(PRELAUNCH_POSTS_TARGET) })}</p>
      <div className="mb-5"><Bar ratio={posted / PRELAUNCH_POSTS_TARGET} /></div>
      <table className="w-full text-small">
        <thead>
          <tr className="text-left text-muted">
            {["name", "pillar", "status"].map((k) => (
              <th key={k} className="px-2 py-1.5 font-normal">{t(k as "name")}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {board.posts.map((p) => (
            <tr key={p.id}>
              <td className="px-2 py-1.5">
                <input defaultValue={p.title} aria-label={t("name")} onBlur={(e) => e.target.value !== p.title && setPost(p.id, { title: e.target.value }, `Post · ${e.target.value}`)} className={cn(inputStyles, "h-9 min-w-56 px-2 text-small")} />
              </td>
              <td className="px-2 py-1.5">
                <Select value={p.pillar} options={POST_PILLARS} labelOf={(v) => t(`pillars.${v}`)} label={t("pillar")} onChange={(pillar) => setPost(p.id, { pillar }, `Post ${p.title} · ${t(`pillars.${pillar}`)}`)} />
              </td>
              <td className="px-2 py-1.5">
                <Select value={p.status} options={POST_STATUSES} labelOf={(v) => t(`statuses.${v}`)} label={t("status")} onChange={(status) => setPost(p.id, { status }, `Post ${p.title} · ${t(`statuses.${status}`)}`)} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <AdminButton variant="secondary" className="mt-4" onClick={() => actions.setPrelaunchBoard({ posts: [...board.posts, { id: `c${Date.now()}`, title: t("newTitle"), pillar: "houses", status: "idea" }] }, `Post · ${t("newTitle")}`)}>
        <Plus className="size-4" aria-hidden />
        {t("add")}
      </AdminButton>
    </Block>
  );
}

// ── Launch-Tag ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

function LaunchDay() {
  const t = useTranslations("admin.preLaunch.launchDay");
  const { board } = usePrelaunch();
  const actions = useAdminActions();
  const offset = { "t-7": -7, "t-2": -2, "t-1": -1, morning: 0, evening: 0 } as const;
  const toggle = (id: string, text: string) => {
    const key = `day:${id}`;
    const checks = { ...board.checks };
    if (checks[key]) delete checks[key];
    else checks[key] = new Date().toISOString();
    actions.setPrelaunchBoard({ checks }, `Launch-Tag · ${text} · ${checks[key] ? "erledigt" : "offen"}`);
  };
  const ats = ["t-7", "t-2", "t-1", "morning", "evening"] as const;
  return (
    <div className="grid gap-4 split:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <Block title={t("title")}>
        <ol className="flex flex-col gap-5">
          {ats.map((at) => (
            <li key={at} className="flex flex-col gap-2">
              <span className="text-small font-semibold text-(--adm-page-color)">
                {t(`at.${at}`)} · {day(addDays(PRELAUNCH_LAUNCH, offset[at]))}
              </span>
              <ul className="flex flex-col gap-1.5">
                {LAUNCH_DAY_STEPS.filter((s) => s.at === at).map((s) => (
                  <li key={s.id} className="flex items-center gap-2 text-body text-ink">
                    <Tick on={Boolean(board.checks[`day:${s.id}`])} label={s.text} onClick={() => toggle(s.id, s.text)} />
                    <span className={cn(board.checks[`day:${s.id}`] && "text-muted line-through")}>{s.text}</span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </Block>
      {/* The phase switch stays where it is (System › Phase, in dev the Dev menu) – only a pointer here, never a second switch. */}
      <Block title={t("phaseTitle")}>
        <p className="text-body text-ink">{t("phaseText")}</p>
        <Link href="/admin/platform" className="mt-3 inline-block text-small font-semibold text-(--adm-page-color) hover:underline">
          {t("phaseLink")} →
        </Link>
      </Block>
    </div>
  );
}

// ── Erkenntnisse ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────

function Insights() {
  const t = useTranslations("admin.preLaunch.insights");
  const { board, today } = usePrelaunch();
  const actions = useAdminActions();
  const [kind, setKind] = useState<InsightKind>("talk");
  const [text, setText] = useState("");
  const list = board.insights.toSorted((a, b) => b.date.localeCompare(a.date));
  const add = () => {
    if (!text.trim()) return;
    actions.setPrelaunchBoard({ insights: [...board.insights, { id: `i${Date.now()}`, date: today, kind, text: text.trim() }] }, `Erkenntnis · ${t(`kinds.${kind}`)}`);
    setText("");
  };
  return (
    <Block title={t("title")}>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <Select value={kind} options={INSIGHT_KINDS} labelOf={(k) => t(`kinds.${k}`)} label={t("title")} onChange={setKind} />
        <input value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} placeholder={t("placeholder")} aria-label={t("placeholder")} className={cn(inputStyles, "h-9 min-w-0 flex-1 px-3 text-small")} />
        <AdminButton onClick={add} disabled={!text.trim()}>
          {t("add")}
        </AdminButton>
      </div>
      <ul className="flex flex-col gap-3">
        {list.map((i) => (
          <li key={i.id} className="flex items-start gap-3">
            <span className="w-24 shrink-0 pt-2 text-small tabular-nums text-muted">{day(i.date)}</span>
            <span className="w-36 shrink-0 pt-2 text-small font-semibold text-ink">{t(`kinds.${i.kind}`)}</span>
            <textarea
              defaultValue={i.text}
              rows={2}
              aria-label={t(`kinds.${i.kind}`)}
              onBlur={(e) => e.target.value !== i.text && actions.setPrelaunchBoard({ insights: board.insights.map((x) => (x.id === i.id ? { ...x, text: e.target.value } : x)) }, `Erkenntnis bearbeitet`)}
              className={cn(inputStyles, "h-auto min-w-0 flex-1 py-2 text-small")}
            />
            <button type="button" aria-label={t("remove")} onClick={() => actions.setPrelaunchBoard({ insights: board.insights.filter((x) => x.id !== i.id) }, "Erkenntnis entfernt")} className="adm-press mt-1.5 rounded-full p-1.5 text-muted hover:text-ink">
              <Trash2 className="size-4" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
    </Block>
  );
}
