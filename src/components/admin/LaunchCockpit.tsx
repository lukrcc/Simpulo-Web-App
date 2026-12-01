"use client";

// /admin/launch – the pre-launch cockpit (CLAUDE.md "Admin › Launch – finaler Pre-Launch-Plan"): von Hand statt Reichweite, vor Ort statt
// Werbung, die Content-Maschine erst nach dem Launch. Eight cards, each opening its capsule – Fahrplan (five phases with editable dates, goals
// as a checklist with actual values, the current one highlighted, the machine's condition) · Beiträge (three pinned Simpulo videos, a host card
// per confirmed Founding Host, the series "Alone vs. crew" as stock) · Anschreiben (DMs from the private account, the templates without a
// signature, DMs today) · Onboarding (path A in the call, "Wo hing er?", Empfohlen von) · Vor Ort (events) · Budget · Launch-Tag. Akquise and
// Content are the data; the launch's own lists: AdminData.launchPhases, launchEvents, launchExpenses (lib/launchCockpit.ts).
import { AlertTriangle, Check, Pin, Plus, X } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Fragment, useState } from "react";
import { LAUNCH_TEMPLATE_IDS, LAUNCH_TEMPLATES } from "@/config/acquisition";
import { DINNER_CHECKS, EVENT_KINDS, EVENT_PLACES, EXPENSE_CATEGORIES, LAUNCH_PHASES, MACHINE_CONDITION, type EventKind, type ExpenseCategory } from "@/config/launch-cockpit";
import { ONBOARDING_PATHS, ONBOARDING_STATUSES, STUCK_STEPS, isCommitted, isFounding, onboardingOf, type AcquisitionContact } from "@/lib/acquisition";
import { isoAdd, mondayOf } from "@/lib/contentPlan";
import { prelaunchState, currentPhase, goalState, isLaunched, launchCheckpoints, launchDateOf, launchGoal, launchNumbers, launchPhasesOf, launchTargetsOf, launchWaves, machineState, onlineHouses, referralsOf, strangerShare, type LaunchInputs, type LaunchPhase } from "@/lib/launchCockpit";
import { LAUNCH_KIND_GROUPS, LAUNCH_PLACE_GROUPS, PRELAUNCH_WEEKS } from "@/config/launch-cockpit";
import { algorithmMetrics, fullHousesPerMonth } from "@/lib/admin/metrics";
import type { ContentPiece, LaunchEvent, OwnStay } from "@/lib/data/adapter";
import { useAdminActions } from "@/lib/admin/actions";
import { useAdminData } from "@/lib/admin/store";
import { useAdminTab } from "@/lib/admin/urlState";
import { useAdminInputs } from "@/lib/admin/useAdminInputs";
import { day, dec, month as monthShort, num } from "@/lib/i18n/adminFormat";
import { copyText } from "@/lib/clipboard";
import { linkBase } from "@/lib/links";
import { useStore } from "@/lib/store";
import { Sheet } from "@/components/ui/Sheet";
import { inputStyles } from "@/components/ui/Input";
import { cn } from "@/lib/utils";
import { AdminButton, adminButtonStyles } from "./AdminButton";
import { AdminShell } from "./AdminShell";
import { AdminSort } from "./AdminLayout";
import { LaunchDay, TemplateBlock, useAcquisitionContacts } from "./AdminAcquisition";
import { PieceSheet, StageLabel } from "./ContentPlan";
import { accountOf } from "@/lib/channels";
import { numberPool, TopicCards, TopicHeader } from "./AdminTopics";

type Tab = "overview" | "fahrplan" | "prelaunch" | "checkpoints" | "posts" | "outreach" | "onboarding" | "onsite" | "budget" | "launchday";
const TABS: readonly Tab[] = ["overview", "fahrplan", "prelaunch", "checkpoints", "posts", "outreach", "onboarding", "onsite", "budget", "launchday"];

export function LaunchCockpit() {
  const t = useTranslations("admin.launchCockpit");
  const { tab, focus } = useAdminTab<Tab>(TABS, "overview");
  return (
    <AdminShell title={t("title")} tabs={<TopicHeader page="launch" title={t("title")} />}>
      {tab === "overview" && <Overview />}
      {tab === "fahrplan" && <Fahrplan />}
      {tab === "prelaunch" && <Prelaunch />}
      {tab === "checkpoints" && <Checkpoints />}
      {tab === "posts" && <Posts />}
      {tab === "outreach" && <Outreach />}
      {tab === "onboarding" && <Onboarding sortByReferrals={focus === "referrals"} />}
      {tab === "onsite" && <OnSite />}
      {tab === "budget" && <Budget />}
      {tab === "launchday" && <LaunchDayView />}
    </AdminShell>
  );
}

function useLaunch() {
  const data = useAdminData();
  const contacts = useAcquisitionContacts();
  const { today } = useAdminInputs();
  const store = useStore();
  const x: LaunchInputs = { data, contacts, pieces: data.contentPieces ?? [], stays: store.stays, payments: store.payments, today };
  return { x, n: launchNumbers(x), phases: launchPhasesOf(data), data, contacts, today };
}

/** A small tick box. */
function Tick({ on }: { on: boolean }) {
  return <span className={cn("inline-flex size-5 shrink-0 items-center justify-center rounded-md border-[1.5px]", on ? "border-ink bg-ink text-inverse" : "border-ink/30")}>{on && <Check className="size-3.5" strokeWidth={2.5} aria-hidden />}</span>;
}

/** A thin bar in the page's colour (actual against target). */
function Bar({ ratio, over = false }: { ratio: number; over?: boolean }) {
  return (
    <span aria-hidden className="relative block h-3 rounded-[4px] bg-adm-chart-track">
      <span className={cn("absolute inset-y-0 left-0 rounded-[4px] border-[1.5px]", over ? "border-(--adm-page-color) bg-(--adm-page-color)" : "border-adm-chart-primary bg-(--adm-chart-fill)")} style={{ width: `${Math.min(1, Math.max(0, ratio)) * 100}%` }} />
    </span>
  );
}

// ── Übersicht ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

function Overview() {
  const t = useTranslations("admin.launchCockpit.card");
  const tp = useTranslations("admin.launchCockpit.phases");
  const { x, n, contacts, data, today } = useLaunch();
  const monday = mondayOf(today);
  const dmsWeek = Object.entries(data.acquisitionDms ?? {}).filter(([d]) => d >= monday && d <= isoAdd(monday, 6)).reduce((s, [, c]) => s + c, 0);
  const commitsWeek = contacts.filter((c) => c.history.some((h) => h.status === "confirmed" && h.at >= monday && h.at <= isoAdd(monday, 6))).length;
  const events = data.launchEvents ?? [];
  const top = contacts.map((c) => ({ c, n: referralsOf(contacts, c.id) })).toSorted((a, b) => b.n - a.n)[0];
  const openGoals = n.phase.goals.filter((g) => {
    const st = goalState(n.phase, g.id, x);
    return "done" in st ? !st.done : st.actual < st.target;
  }).length;
  const pieces = x.pieces;
  const launched = isLaunched(n.phase);
  const targets = launchTargetsOf(data);
  const goal = launchGoal(x.stays, today);
  const waves = launchWaves(x.stays, today, launchDateOf(launchPhasesOf(data)), targets.waves);
  const pre = prelaunchState(x);
  const tp2 = useTranslations("admin.launchCockpit.prelaunch");
  const pool = numberPool([], {
    // From the launch phase on, "Houses online" takes the Founding Hosts' place (config/admin/cards/launch.ts swapsWith).
    founding: launched ? null : { label: t("founding"), value: `${num(n.founding)}/100` },
    online: launched ? { label: t("online"), value: `${num(goal.online)}/${num(targets.online)}` } : null,
    // Pre-Launch (CLAUDE.md "Admin › Launch › Pre-Launch"): the launch Houses collected, Crew/Hosted, the week of the eight.
    prelaunchIst: { label: t("prelaunch"), value: `${num(pre.online)}/${num(pre.target)}` },
    prelaunchSplit: { label: t("prelaunchSplit"), value: `${num(pre.kinds.crew)}/${num(pre.kindTargets.crew)} · ${num(pre.kinds.hosted)}/${num(pre.kindTargets.hosted)}` },
    prelaunchWeek: { label: t("prelaunchWeek"), value: tp2("weekOf", { week: pre.week, weeks: PRELAUNCH_WEEKS }) },
    occupied: { label: t("occupied"), value: goal.occupied === null ? "–" : `${num(Math.round(goal.occupied * 100))} %` },
    wave1: { label: t("wave1"), value: `${num(waves.waves[0].count)}/${num(waves.waves[0].target)}` },
    committed: { label: t("committed"), value: num(n.committed) },
    dmsToday: { label: t("dmsToday"), value: `${num(n.dmsToday)}/20` },
    dmsWeek: { label: t("dmsWeek"), value: num(dmsWeek) },
    calls: { label: t("calls"), value: num(n.callsThisWeek) },
    commitsWeek: { label: t("commitsWeek"), value: num(commitsWeek) },
    events: { label: t("events"), value: num(n.events) },
    contactsWon: { label: t("contactsWon"), value: num(events.reduce((s, e) => s + e.contactIds.length, 0)) },
    dinners: { label: t("dinners"), value: num(events.filter((e) => e.kind === "dinner").length) },
    referrals: { label: t("referrals"), value: num(n.referrals) },
    topReferrer: top && top.n > 0 ? { label: t("topReferrer"), value: `${top.c.name} · ${num(top.n)}` } : null,
    phase: { label: t("phase"), value: t("phaseValue", { no: n.phase.no, name: tp(`${n.phase.id}.name`) }) },
    phaseOpen: { label: t("phaseOpen"), value: num(openGoals) },
    budget: { label: t("budget"), value: `${num(n.spent)}/${num(n.budget)} €` },
    left: n.spent > n.budget ? { label: t("over"), value: `${num(n.spent - n.budget)} €` } : { label: t("left"), value: `${num(n.budget - n.spent)} €` },
    daysToLaunch: { label: t("daysToLaunch"), value: num(n.daysToLaunch) },
    launchDate: { label: t("launchDate"), value: day(launchDateOf(launchPhasesOf(data))) },
    posted: { label: t("posted"), value: num(n.posted) },
    posts: { label: t("posts"), value: num(pieces.filter((p) => p.pinned || p.contactId || p.series).length) },
    pinnedLive: { label: t("pinnedLive"), value: `${num(pieces.filter((p) => p.pinned && p.stage === "live").length)}/3` },
    hostCards: { label: t("hostCards"), value: num(pieces.filter((p) => p.contactId).length) },
  });
  return <TopicCards page="launch" pool={pool} />;
}

// ── Fahrplan ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

function Fahrplan() {
  const t = useTranslations("admin.launchCockpit");
  const { x, phases, today } = useLaunch();
  const now = currentPhase(phases, today);
  const product = phases.find((p) => p.id === "product")!;
  const linkLive = product.done.foundingLink === true;
  return (
    <ol data-launch-phases className="flex flex-col gap-2">
      {phases.map((p) => (
        <PhaseRow key={p.id} phase={p} current={p.id === now.id} x={x} warning={p.id === "bali" && !linkLive ? t("warnFoundingLink") : null} />
      ))}
    </ol>
  );
}

function PhaseRow({ phase, current, x, warning }: { phase: LaunchPhase; current: boolean; x: LaunchInputs; warning: string | null }) {
  const t = useTranslations("admin.launchCockpit");
  const actions = useAdminActions();
  const name = t(`phases.${phase.id}.name`);
  const machine = phase.id === "machine" ? machineState(x.data, x.stays, x.payments) : null;
  const [houses, setHouses] = useState(String(machine?.condition.fullHouses ?? MACHINE_CONDITION.fullHouses));
  const [revenue, setRevenue] = useState(String(machine?.condition.revenue ?? MACHINE_CONDITION.revenue));
  const saveCondition = () => {
    const h = Number(houses);
    const r = Number(revenue);
    if (Number.isFinite(h) && Number.isFinite(r) && h >= 0 && r >= 0) actions.setMachineCondition({ fullHouses: Math.round(h), revenue: Math.round(r) });
  };
  return (
    <li aria-current={current ? "true" : undefined} data-phase={phase.id} className={cn("grid gap-x-6 gap-y-3 rounded-xl px-4 py-3 split:grid-cols-[16rem_minmax(0,1fr)]", current ? "bg-(--adm-row-on) ring-1 ring-(--adm-page-color)" : "bg-(--adm-block)")}>
      <div className="flex flex-col gap-2">
        <p className="text-h3 text-ink">
          {phase.no} · {name}
          {current && <span className="ml-2 text-small font-semibold text-(--adm-page-color)">{t("now")}</span>}
        </p>
        <div className="flex flex-wrap items-center gap-2 text-small text-muted">
          <label className="flex items-center gap-1.5">
            {t("from")}
            <input type="date" value={phase.from} onChange={(e) => e.target.value && actions.setLaunchPhase(phase.id, name, { from: e.target.value })} className={cn(inputStyles, "h-9 w-auto! px-2 text-small")} />
          </label>
          <label className="flex items-center gap-1.5">
            {t("to")}
            {phase.to === null ? (
              <span className="text-ink">{t("openEnd")}</span>
            ) : (
              <input type="date" value={phase.to} onChange={(e) => e.target.value && actions.setLaunchPhase(phase.id, name, { to: e.target.value })} className={cn(inputStyles, "h-9 w-auto! px-2 text-small")} />
            )}
          </label>
        </div>
      </div>
      <div className="flex flex-col gap-2">
        {warning && (
          <p role="alert" className="flex items-center gap-2 text-small font-semibold text-(--adm-page-color)">
            <AlertTriangle className="size-4 shrink-0" aria-hidden />
            {warning}
          </p>
        )}
        {machine && (
          <div className="flex flex-col gap-1.5 rounded-lg bg-(--adm-block) p-3">
            <p className="text-small text-(--adm-label)">{t("machine.title")}</p>
            <div className="flex flex-wrap items-center gap-2 text-body text-ink">
              <input inputMode="numeric" value={houses} onChange={(e) => setHouses(e.target.value)} onBlur={saveCondition} aria-label={t("machine.fullHouses")} className={cn(inputStyles, "h-9 w-20! px-2")} />
              {t("machine.fullHouses")}
              <span className="text-muted">{t("machine.or")}</span>
              <input inputMode="numeric" value={revenue} onChange={(e) => setRevenue(e.target.value)} onBlur={saveCondition} aria-label={t("machine.revenue")} className={cn(inputStyles, "h-9 w-24! px-2")} />
              {t("machine.revenue")}
            </div>
            <p className="text-small text-muted">
              {t("machine.state", { houses: num(machine.fullHouses), revenue: num(machine.revenue) })} · <span className={machine.met ? "font-semibold text-ink" : undefined}>{machine.met ? t("machine.met") : t("machine.waiting")}</span>
            </p>
            <p className="text-small text-muted">{t("machine.then")}</p>
          </div>
        )}
        {phase.id === "launch" && <LaunchGoalBlock x={x} launch={phase.from} />}
        <ul className="flex flex-col gap-1.5">
          {phase.goals.map((g) => {
            const st = goalState(phase, g.id, x);
            const label = t(`goals.${g.id}` as "goals.desktop");
            if ("done" in st) {
              const auto = g.id === "condition";
              return (
                <li key={g.id}>
                  <button type="button" role="checkbox" aria-checked={st.done} disabled={auto} onClick={() => actions.setLaunchPhase(phase.id, name, { done: { [g.id]: !st.done } })} className="adm-press flex items-center gap-3 rounded-lg px-1 py-1 text-left hover:bg-ink/4 disabled:hover:bg-transparent">
                    <Tick on={st.done} />
                    <span className="text-body text-ink">{label}</span>
                  </button>
                </li>
              );
            }
            return (
              <li key={g.id} className="grid grid-cols-[minmax(0,15rem)_minmax(0,1fr)_5rem] items-center gap-3 px-1" data-tooltip-info={`${label}: ${t("progress", { actual: num(st.actual), target: num(st.target) })}`}>
                <span className="flex items-center gap-3 text-body text-ink">
                  <Tick on={st.actual >= st.target} />
                  <span className="truncate">{label}</span>
                </span>
                <Bar ratio={st.target ? st.actual / st.target : 0} />
                <span className="text-right text-small tabular-nums text-ink">{t("progress", { actual: num(st.actual), target: num(st.target) })}</span>
              </li>
            );
          })}
        </ul>
      </div>
    </li>
  );
}

// ── Beiträge ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

function Posts() {
  const t = useTranslations("admin.launchCockpit.posts");
  const tf = useTranslations("admin.marketing.contentPlan");
  const { x, contacts } = useLaunch();
  const pieces = x.pieces;
  const [openId, setOpenId] = useState<string | null>(null);
  const open = pieces.find((p) => p.id === openId) ?? null;
  const pinned = pieces.filter((p) => p.pinned).toSorted((a, b) => (a.gridPos ?? 9) - (b.gridPos ?? 9)).slice(0, 3);
  const founding = contacts.filter(isFounding);
  const cards = founding.map((c) => ({ contact: c, piece: pieces.find((p) => p.contactId === c.id) })).toSorted((a, b) => (a.piece?.title ?? "").localeCompare(b.piece?.title ?? "", "de", { numeric: true }));
  const series = pieces.filter((p) => p.series?.name === "aloneVsCrew");
  return (
    <div data-launch-posts className="flex flex-col gap-(--adm-section)">
      <section>
        <h3 className="mb-2 text-h3 text-ink">{t("pinnedTitle")}</h3>
        <ol className="grid gap-2 md:grid-cols-3">
          {pinned.map((p) => (
            <li key={p.id} className="min-w-0">
              <button type="button" onClick={() => setOpenId(p.id)} aria-label={`${t("open")}: ${p.title}`} className="adm-press flex size-full flex-col gap-2 rounded-xl bg-(--adm-block) p-4 text-left ring-1 ring-ink/6 hover:bg-(--adm-block-hover)">
                <span className="flex items-start justify-between gap-2">
                  <span className="text-small font-semibold text-(--adm-page-color)">{tf(`formats.${p.format}`)}</span>
                  <Pin className="size-3.5 text-ink" aria-hidden />
                </span>
                <span className="text-body font-semibold text-ink">{p.title}</span>
                <span lang="en" className="text-body text-ink">“{p.hook}”</span>
                {p.steps && p.steps.length > 0 && (
                  <ol className="list-decimal pl-5 text-small text-muted">
                    {p.steps.slice(0, 3).map((s) => (
                      <li key={s} lang="en">
                        {s}
                      </li>
                    ))}
                  </ol>
                )}
                <span className="text-small text-muted">
                  {t("account")}: {tf(`accounts.${accountOf(p)}`)} · {t("madeBy")}: {p.madeBy ? t(`madeByValues.${p.madeBy}`) : "–"} · {t("cost")}: {p.cost === undefined ? "–" : t("costValue", { value: num(p.cost) })}
                </span>
                <span className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-1 text-small text-muted">
                  <span>
                    {p.material ?? "–"} · {p.length ?? "–"}
                  </span>
                  <StageLabel stage={p.stage} />
                </span>
              </button>
            </li>
          ))}
        </ol>
      </section>
      <section>
        <h3 className="text-h3 text-ink">{t("hostCardsTitle")}</h3>
        <p className="mb-2 text-small text-muted">{t("hostCardsHint")}</p>
        {cards.length === 0 ? (
          <p className="text-small text-muted">{t("hostCardsEmpty")}</p>
        ) : (
          <ul className="grid gap-1.5 md:grid-cols-2 split:grid-cols-3">
            {cards.map(({ contact, piece }) => (
              <li key={contact.id}>
                {piece ? (
                  <button type="button" onClick={() => setOpenId(piece.id)} className="adm-press flex w-full items-center justify-between gap-3 rounded-lg bg-(--adm-block) px-3 py-2 text-left hover:bg-(--adm-block-hover)">
                    <span className="min-w-0">
                      <span className="block truncate text-body text-ink">{piece.title}</span>
                      <span className="block text-small text-muted">
                        {tf(`formats.${piece.format}`)} · {piece.tool ?? "–"} · {t("permission")}: {piece.photoPermission ? t("permissionYes") : t("permissionNo")}
                      </span>
                    </span>
                    <StageLabel stage={piece.stage} />
                  </button>
                ) : (
                  <span className="block rounded-lg bg-(--adm-block) px-3 py-2 text-body text-muted">{contact.name}</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
      <section>
        <h3 className="mb-2 text-h3 text-ink">{t("seriesTitle")}</h3>
        <ul className="grid gap-1.5 md:grid-cols-2">
          {series.map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => setOpenId(p.id)} className="adm-press flex w-full items-center justify-between gap-3 rounded-lg bg-(--adm-block) px-3 py-2 text-left hover:bg-(--adm-block-hover)">
                <span className="min-w-0">
                  <span className="block truncate text-body font-semibold text-ink">{p.series!.place}</span>
                  <span className="block text-small text-muted">
                    {num(p.series!.priceAlone)} € {t("alone")} · {num(p.series!.pricePerPerson)} € {t("perPerson")} {t("est")}
                  </span>
                </span>
                <StageLabel stage={p.stage} />
              </button>
            </li>
          ))}
        </ul>
      </section>
      <Sheet variant="panel" open={open !== null} onClose={() => setOpenId(null)} title={open?.title ?? ""}>
        {open && <PieceSheet key={open.id} piece={open as ContentPiece} onDeleted={() => setOpenId(null)} />}
      </Sheet>
    </div>
  );
}

// ── Anschreiben ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────

function Outreach() {
  const t = useTranslations("admin.launchCockpit");
  const { n, data, today } = useLaunch();
  const actions = useAdminActions();
  const edited = data.acquisitionTemplates ?? {};
  return (
    <div data-launch-outreach className="flex flex-col gap-(--adm-section)">
      <div className="flex flex-col gap-3">
        <p className="text-body font-semibold text-(--adm-page-color)">{t("outreach.hint")}</p>
        <div className="flex flex-wrap items-center gap-4">
          <p className="text-h2 tabular-nums text-ink">
            {t("outreach.counter")} {num(n.dmsToday)}/20
          </p>
          <AdminButton variant="primary" onClick={() => actions.bumpAcquisitionDms(today, 1)}>
            {t("outreach.plus")}
          </AdminButton>
          <AdminButton onClick={() => actions.bumpAcquisitionDms(today, -1)} disabled={n.dmsToday === 0}>
            {t("outreach.minus")}
          </AdminButton>
        </div>
      </div>
      <section className="grid gap-x-10 gap-y-(--adm-section) lg:grid-cols-2">
        {LAUNCH_TEMPLATE_IDS.map((id) => (
          <TemplateBlock key={id} id={`launch:${id}`} current={edited[`launch:${id}`] ?? LAUNCH_TEMPLATES[id]} isEdited={Boolean(edited[`launch:${id}`])} title={t(`templates.${id}`)} />
        ))}
        <p className="text-small text-muted lg:col-span-2">{t("outreach.note")}</p>
      </section>
    </div>
  );
}

// ── Onboarding ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

function Onboarding({ sortByReferrals }: { sortByReferrals: boolean }) {
  const t = useTranslations("admin.launchCockpit.onboarding");
  const { n, contacts } = useLaunch();
  const list = contacts.filter(isCommitted).toSorted((a, b) => (sortByReferrals ? referralsOf(contacts, b.id) - referralsOf(contacts, a.id) : 0) || a.name.localeCompare(b.name));
  const top = Math.max(1, ...Object.values(n.stuck));
  return (
    <div data-launch-onboarding className="flex flex-col gap-(--adm-section)">
      {/* "Hänger pro Schritt": which step of Open a House causes the most trouble. */}
      <section>
        <h3 className="mb-2 text-h3 text-ink">{t("stuckTitle")}</h3>
        {Object.values(n.stuck).every((v) => v === 0) ? (
          <p className="text-small text-muted">{t("stuckEmpty")}</p>
        ) : (
          <ul className="grid grid-flow-col auto-cols-fr items-end gap-2">
            {STUCK_STEPS.map((s) => (
              <li key={s} className="flex min-w-0 flex-col items-center gap-1.5" data-tooltip-info={`${t(`stuckSteps.${s}`)}: ${num(n.stuck[s])}`}>
                <span className="text-small tabular-nums text-ink">{num(n.stuck[s])}</span>
                <span aria-hidden className="flex h-24 items-end">
                  <span className="block w-6 rounded-t-[4px] border-[1.5px] border-b-0 border-adm-chart-primary bg-(--adm-chart-fill)" style={{ height: `${(n.stuck[s] / top) * 100}%` }} />
                </span>
                <span className="line-clamp-2 w-full text-center text-small text-muted">{t(`stuckSteps.${s}`)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <p className="text-small text-muted">{t("pathHint")}</p>
      {list.length === 0 ? <p className="text-body text-muted">{t("empty")}</p> : <ul className="flex flex-col gap-2">{list.map((c) => <OnboardingRow key={c.id} contact={c} />)}</ul>}
    </div>
  );
}

function OnboardingRow({ contact }: { contact: AcquisitionContact }) {
  const t = useTranslations("admin.launchCockpit.onboarding");
  const actions = useAdminActions();
  const store = useStore();
  const contacts = useAcquisitionContacts();
  const { today } = useAdminInputs();
  const o = onboardingOf(contact);
  const prepared = store.stays.find((s) => s.claim?.contactId === contact.id);
  const [copied, setCopied] = useState<string | null>(null);
  const [note, setNote] = useState(o.stuckNote);
  const copy = async (key: string, url: string) => {
    try {
      await copyText(url);
      setCopied(key);
      window.setTimeout(() => setCopied(null), 1600);
    } catch {
      setCopied(null);
    }
  };
  const caps = <T extends string>(values: readonly T[], on: (v: T) => boolean, pick: (v: T) => void, text: (v: T) => string) => (
    <div className="flex flex-wrap gap-1.5">
      {values.map((v) => (
        <button key={v} type="button" onClick={() => pick(v)} aria-pressed={on(v)} data-on={on(v) ? "" : undefined} className="adm-cap adm-press">
          {text(v)}
        </button>
      ))}
    </div>
  );
  const q = o.quickForm;
  return (
    <li data-onboarding={contact.id} className="flex flex-col gap-3 rounded-xl bg-(--adm-block) p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-h3 text-ink">{contact.name}</p>
        <div className="flex flex-wrap items-center gap-2">
          {o.path === "A" && (
            <AdminButton variant="primary" onClick={() => copy("founding", `${linkBase()}/founding/${actions.tokenFor(contact, "founding")}`)}>
              {copied === "founding" ? t("copied") : t("foundingLink")}
            </AdminButton>
          )}
          {o.path !== "A" && !prepared && (
            <Link href={`/create?forContact=${encodeURIComponent(contact.id)}`} className={adminButtonStyles("primary")}>
              {t("buildDraft")}
            </Link>
          )}
          {o.path !== "A" && prepared?.claim && !prepared.claim.claimedAt && (
            <AdminButton
              variant="primary"
              onClick={() => {
                copy("claim", `${linkBase()}/claim/${prepared.claim!.token}`);
                if (o.status !== "claimSent" && o.status !== "confirmed") actions.setOnboarding(contact, { status: "claimSent" }, t("changedStatus", { status: t("statuses.claimSent") }));
              }}
            >
              {copied === "claim" ? t("copied") : t("claimLink")}
            </AdminButton>
          )}
          {o.path === "C" && (
            <AdminButton onClick={() => copy("quick", `${linkBase()}/quick/${actions.tokenFor(contact, "quick")}`)}>{copied === "quick" ? t("copied") : t("quickLink")}</AdminButton>
          )}
        </div>
      </div>
      <div className="grid gap-3 split:grid-cols-2">
        <div>
          <p className="mb-1.5 text-small text-(--adm-label)">{t("path")}</p>
          {caps(ONBOARDING_PATHS, (v) => v === o.path, (path) => actions.setOnboarding(contact, { path }, t("changedPath", { path })), (v) => t(`paths.${v}`))}
        </div>
        <div>
          <p className="mb-1.5 text-small text-(--adm-label)">{t("status")}</p>
          {caps(ONBOARDING_STATUSES, (v) => v === o.status, (status) => actions.setOnboarding(contact, { status }, t("changedStatus", { status: t(`statuses.${status}`) })), (v) => t(`statuses.${v}`))}
        </div>
      </div>
      <div>
        <p className="mb-1.5 text-small text-(--adm-label)">{t("stuck")}</p>
        {caps(STUCK_STEPS, (v) => o.stuckAt.includes(v), (s) => actions.setOnboarding(contact, { stuckAt: o.stuckAt.includes(s) ? o.stuckAt.filter((x) => x !== s) : [...o.stuckAt, s] }, t("changedStuck")), (v) => t(`stuckSteps.${v}`))}
        <input value={note} onChange={(e) => setNote(e.target.value)} onBlur={() => note !== o.stuckNote && actions.setOnboarding(contact, { stuckNote: note.trim() }, t("changedStuck"))} placeholder={t("stuckNote")} aria-label={t("stuckNote")} className={cn(inputStyles, "mt-2")} />
      </div>
      {/* Empfohlen von (an Akquise contact) and how many this one recommended. */}
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-small text-(--adm-label)">{t("referredBy")}</span>
        <AdminSort
          label={t("referredBy")}
          options={[{ value: "", label: t("noReferrer") }, ...contacts.filter((c) => c.id !== contact.id).toSorted((a, b) => a.name.localeCompare(b.name)).map((c) => ({ value: c.id, label: c.name }))]}
          value={contact.referredBy ?? ""}
          onChange={(v) => actions.patchAcquisitionContact(contact, { referredBy: v || null }, today)}
        />
        <span className="text-small text-ink">{t("referrals", { count: num(referralsOf(contacts, contact.id)) })}</span>
      </div>
      {prepared?.claim && (
        <p className="text-small text-muted">
          {prepared.title} · {prepared.claim.claimedAt ? t("claimed") : prepared.claim.expiresAt ? t("expires", { date: day(prepared.claim.expiresAt.slice(0, 10)) }) : ""}
        </p>
      )}
      {!prepared && o.path !== "A" && <p className="text-small text-muted">{t("noClaim")}</p>}
      {q && <p className="text-small text-ink">{t("quick", { theme: q.theme, place: q.place, when: q.when, people: q.people, photos: q.photos, instagram: q.instagram ? ` · ${q.instagram}` : "" })}</p>}
    </li>
  );
}

// ── Vor Ort ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

function OnSite() {
  const t = useTranslations("admin.launchCockpit.onsite");
  const { data, today } = useLaunch();
  const actions = useAdminActions();
  const events = (data.launchEvents ?? []).toSorted((a, b) => b.date.localeCompare(a.date));
  const [openId, setOpenId] = useState<string | null>(null);
  const open = events.find((e) => e.id === openId) ?? null;
  const add = () => {
    const added = actions.addLaunchEvent({ name: t("newName"), place: EVENT_PLACES[0], date: today, kind: "visited", contactIds: [], note: "" });
    setOpenId(added.id);
  };
  return (
    <div data-launch-onsite className="flex flex-col gap-3">
      <OwnStays />
      <div className="mt-(--adm-section)">
        <AdminButton variant="primary" onClick={add}>
          <Plus className="size-4" aria-hidden />
          {t("add")}
        </AdminButton>
      </div>
      {events.length === 0 ? (
        <p className="text-body text-muted">{t("empty")}</p>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {events.map((e) => (
            <li key={e.id}>
              <button type="button" onClick={() => setOpenId(e.id)} className="adm-press grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-lg bg-(--adm-block) px-4 py-3 text-left hover:bg-(--adm-block-hover)">
                <span className="min-w-0">
                  <span className="block truncate text-body font-semibold text-ink">{e.name}</span>
                  <span className="block text-small text-muted">
                    {t(`kinds.${e.kind}`)} · {e.place} · {day(e.date)}
                    {e.note ? ` · ${e.note}` : ""}
                  </span>
                </span>
                <span className="text-small tabular-nums text-ink">{t("contactsCount", { count: e.contactIds.length })}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <Sheet variant="panel" open={open !== null} onClose={() => setOpenId(null)} title={open?.name ?? ""}>
        {open && <EventSheet key={open.id} event={open} onDeleted={() => setOpenId(null)} />}
      </Sheet>
    </div>
  );
}

function EventSheet({ event, onDeleted }: { event: LaunchEvent; onDeleted: () => void }) {
  const t = useTranslations("admin.launchCockpit.onsite");
  const actions = useAdminActions();
  const contacts = useAcquisitionContacts();
  const [name, setName] = useState(event.name);
  const [place, setPlace] = useState(event.place);
  const [note, setNote] = useState(event.note);
  const [confirm, setConfirm] = useState(false);
  const patch = (p: Partial<Omit<LaunchEvent, "id">>) => actions.patchLaunchEvent(event, p);
  const label = "mb-1.5 block text-small text-(--adm-label)";
  const linked = contacts.filter((c) => event.contactIds.includes(c.id));
  const free = contacts.filter((c) => !event.contactIds.includes(c.id)).toSorted((a, b) => a.name.localeCompare(b.name));
  return (
    <div data-event-sheet className="admin-scope flex flex-col gap-5 bg-transparent px-6 pb-6">
      <label>
        <span className={label}>{t("name")}</span>
        <input value={name} onChange={(e) => setName(e.target.value)} onBlur={() => name.trim() && name !== event.name && patch({ name: name.trim() })} className={inputStyles} />
      </label>
      <div>
        <span className={label}>{t("kind")}</span>
        <div className="flex flex-wrap gap-1.5">
          {EVENT_KINDS.map((k: EventKind) => (
            <button key={k} type="button" aria-pressed={event.kind === k} data-on={event.kind === k ? "" : undefined} onClick={() => patch({ kind: k })} className="adm-cap adm-press">
              {t(`kinds.${k}`)}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label>
          <span className={label}>{t("place")}</span>
          <input list="launch-places" value={place} onChange={(e) => setPlace(e.target.value)} onBlur={() => place.trim() && place !== event.place && patch({ place: place.trim() })} className={inputStyles} />
          <datalist id="launch-places">
            {EVENT_PLACES.map((p) => (
              <option key={p} value={p} />
            ))}
          </datalist>
        </label>
        <label>
          <span className={label}>{t("date")}</span>
          <input type="date" value={event.date} onChange={(e) => e.target.value && patch({ date: e.target.value })} className={inputStyles} />
        </label>
      </div>
      {event.kind === "dinner" && (
        <div>
          <span className={label}>{t("dinner")}</span>
          <ul className="flex flex-col gap-1">
            {DINNER_CHECKS.map((k) => {
              const on = event.dinnerChecks?.[k] === true;
              return (
                <li key={k}>
                  <button type="button" role="checkbox" aria-checked={on} onClick={() => patch({ dinnerChecks: { ...event.dinnerChecks, [k]: !on } })} className="adm-press flex items-center gap-3 rounded-lg px-1 py-1 text-left hover:bg-ink/4">
                    <Tick on={on} />
                    <span className="text-body text-ink">{t(`dinnerChecks.${k}`)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <div>
        <span className={label}>{t("contacts")}</span>
        <div className="flex flex-wrap gap-1.5">
          {linked.map((c) => (
            <span key={c.id} className="inline-flex items-center gap-1 rounded-full bg-ink/6 py-1 pl-3 pr-1 text-small text-ink">
              {c.name}
              <button type="button" aria-label={`${t("removeContact")}: ${c.name}`} onClick={() => patch({ contactIds: event.contactIds.filter((id) => id !== c.id) })} className="inline-flex size-5 items-center justify-center rounded-full hover:bg-ink/10">
                <X className="size-3" aria-hidden />
              </button>
            </span>
          ))}
          {free.length > 0 && <AdminSort label={t("addContact")} trigger={t("addContact")} options={free.map((c) => ({ value: c.id, label: c.name }))} value={"" as string} onChange={(id) => patch({ contactIds: [...event.contactIds, id] })} />}
        </div>
      </div>
      <label>
        <span className={label}>{t("note")}</span>
        <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} onBlur={() => note !== event.note && patch({ note: note.trim() })} className={cn(inputStyles, "h-auto py-2")} />
      </label>
      <div className="flex justify-end">
        {confirm ? (
          <AdminButton
            onClick={() => {
              actions.deleteLaunchEvent(event);
              onDeleted();
            }}
          >
            {t("confirmDelete")}
          </AdminButton>
        ) : (
          <button type="button" onClick={() => setConfirm(true)} className="text-small text-muted hover:text-ink hover:underline">
            {t("delete")}
          </button>
        )}
      </div>
    </div>
  );
}

// ── Budget ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

function Budget() {
  const t = useTranslations("admin.launchCockpit.budget");
  const tp = useTranslations("admin.launchCockpit.phases");
  const { n, data, phases, today } = useLaunch();
  const actions = useAdminActions();
  const expenses = (data.launchExpenses ?? []).toSorted((a, b) => b.date.localeCompare(a.date));
  const over = n.spent > n.budget;
  const [frame, setFrame] = useState(String(n.budget));
  const [category, setCategory] = useState<ExpenseCategory>("video");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(today);
  const [phase, setPhase] = useState(String(currentPhase(phases, today).no));
  const [note, setNote] = useState("");
  const value = Number(amount.replace(",", "."));
  const valid = Number.isFinite(value) && value > 0 && date !== "";
  const byCategory = EXPENSE_CATEGORIES.map((c) => ({ c, sum: expenses.filter((e) => e.category === c).reduce((s, e) => s + e.amount, 0) }));
  const topCat = Math.max(1, ...byCategory.map((x) => x.sum));
  const label = "mb-1.5 block text-small text-(--adm-label)";
  return (
    <div data-launch-budget className="flex flex-col gap-(--adm-section)">
      <section className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex items-center gap-2 text-body text-ink">
            {t("frame")}
            <input inputMode="numeric" value={frame} onChange={(e) => setFrame(e.target.value)} onBlur={() => { const v = Number(frame); if (Number.isFinite(v) && v >= 0 && v !== n.budget) actions.setLaunchBudget(Math.round(v)); }} className={cn(inputStyles, "h-9 w-24! px-2")} />€
          </label>
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3" data-tooltip-info={t("spent", { spent: num(n.spent), budget: num(n.budget) })}>
          <Bar ratio={n.budget ? n.spent / n.budget : 1} over={over} />
          <span className={cn("text-body tabular-nums", over ? "font-semibold text-(--adm-page-color)" : "text-ink")}>{t("spent", { spent: num(n.spent), budget: num(n.budget) })}</span>
        </div>
        {over && <p className="text-small font-semibold text-(--adm-page-color)">{t("over", { over: num(n.spent - n.budget) })}</p>}
      </section>
      <section>
        <h3 className="mb-2 text-h3 text-ink">{t("byCategory")}</h3>
        <ul className="flex flex-col gap-1.5">
          {byCategory.map(({ c, sum }) => (
            <li key={c} className="grid grid-cols-[6rem_minmax(0,1fr)_4rem] items-center gap-3">
              <span className="text-small text-ink">{t(`categories.${c}`)}</span>
              <Bar ratio={sum / topCat} />
              <span className="text-right text-small tabular-nums text-ink">{num(sum)} €</span>
            </li>
          ))}
        </ul>
      </section>
      <section className="grid gap-3 rounded-xl bg-(--adm-block) p-4 split:grid-cols-[auto_8rem_10rem_auto_minmax(0,1fr)_auto] split:items-end">
        <div>
          <span className={label}>{t("category")}</span>
          <div className="flex flex-wrap gap-1.5">
            {EXPENSE_CATEGORIES.map((c) => (
              <button key={c} type="button" aria-pressed={category === c} data-on={category === c ? "" : undefined} onClick={() => setCategory(c)} className="adm-cap adm-press">
                {t(`categories.${c}`)}
              </button>
            ))}
          </div>
        </div>
        <label>
          <span className={label}>{t("amount")}</span>
          <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} className={inputStyles} />
        </label>
        <label>
          <span className={label}>{t("date")}</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputStyles} />
        </label>
        <div>
          <span className={label}>{t("phase")}</span>
          <AdminSort label={t("phase")} options={LAUNCH_PHASES.map((p) => ({ value: String(p.no), label: `${p.no} · ${tp(`${p.id}.name`)}` }))} value={phase} onChange={setPhase} />
        </div>
        <label>
          <span className={label}>{t("note")}</span>
          <input value={note} onChange={(e) => setNote(e.target.value)} className={inputStyles} />
        </label>
        <AdminButton
          variant="primary"
          disabled={!valid}
          onClick={() => {
            actions.addLaunchExpense({ category, amount: Math.round(value * 100) / 100, date, phase: Number(phase), note: note.trim() });
            setAmount("");
            setNote("");
          }}
        >
          {t("add")}
        </AdminButton>
      </section>
      {expenses.length === 0 ? (
        <p className="text-body text-muted">{t("empty")}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-ink/8 border-y border-ink/8">
          {expenses.map((e) => (
            <li key={e.id} className="grid grid-cols-[6rem_minmax(0,1fr)_5rem_auto] items-center gap-3 py-2">
              <span className="text-small text-muted">{day(e.date)}</span>
              <span className="min-w-0 truncate text-body text-ink">
                {t(`categories.${e.category}`)} · {e.note || "–"} <span className="text-small text-muted">· {tp(`${LAUNCH_PHASES[e.phase]?.id ?? "product"}.name`)}</span>
              </span>
              <span className="text-right text-body tabular-nums text-ink">{num(e.amount)} €</span>
              <button type="button" onClick={() => actions.deleteLaunchExpense(e)} className="text-small text-muted hover:text-ink hover:underline">
                {t("delete")}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ── Launch-Tag ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

function LaunchDayView() {
  const t = useTranslations("admin.launchCockpit.launchDay");
  const { n, contacts, phases } = useLaunch();
  return (
    <div className="flex flex-col gap-3">
      <p className="text-h2 text-ink">{t("date", { date: day(launchDateOf(phases)), days: num(n.daysToLaunch) })}</p>
      <LaunchDay contacts={contacts} />
    </div>
  );
}

// ── Launch-Ziele und Einzugswellen (in Fahrplan › Phase 3) ────────────────────────────────────────────────────────────────────────

/** A target, editable in place (saved on leaving the field). */
function TargetInput({ value, label, onSave }: { value: number; label: string; onSave: (v: number) => void }) {
  const [text, setText] = useState(String(value));
  const [seen, setSeen] = useState(value);
  if (seen !== value) {
    setSeen(value);
    setText(String(value));
  }
  return (
    <input
      inputMode="numeric"
      value={text}
      aria-label={label}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => {
        const v = Math.round(Number(text));
        if (Number.isFinite(v) && v >= 0 && v !== value) onSave(v);
        else setText(String(value));
      }}
      className={cn(inputStyles, "h-8! min-h-0! w-16! px-2 text-right text-small tabular-nums")}
    />
  );
}

/** One group row: label · bar · actual / target (the target editable). */
function GoalRow({ label, actual, target, unit = "", onSave }: { label: string; actual: number | null; target: number; unit?: string; onSave: (v: number) => void }) {
  const t = useTranslations("admin.launchCockpit.goal");
  return (
    <li className="grid grid-cols-[minmax(0,var(--goal-label,15rem))_minmax(0,1fr)_auto] items-center gap-3 px-1">
      <span className="truncate text-body text-ink">{label}</span>
      <Bar ratio={actual === null || !target ? 0 : actual / target} />
      <span className="flex items-center gap-1.5 text-small tabular-nums text-ink">
        {actual === null ? "–" : `${num(actual)}${unit}`}
        <span className="text-muted">/</span>
        <TargetInput value={target} label={t("targetOf", { name: label })} onSave={onSave} />
        {unit && <span className="text-muted">{unit.trim()}</span>}
      </span>
    </li>
  );
}

function LaunchGoalBlock({ x, launch }: { x: LaunchInputs; launch: string }) {
  const t = useTranslations("admin.launchCockpit.goal");
  const actions = useAdminActions();
  const targets = launchTargetsOf(x.data);
  const goal = launchGoal(x.stays, x.today);
  const waves = launchWaves(x.stays, x.today, launch, targets.waves);
  const head = "text-small font-semibold text-(--adm-label)";
  return (
    <div data-launch-goal data-focus-key="launchGoal" className="flex flex-col gap-4 rounded-lg bg-(--adm-block) p-3">
      <div className="flex flex-col gap-1.5">
        <p className={head}>{t("title")}</p>
        <ul className="flex flex-col gap-1.5">
          <GoalRow label={t("online")} actual={goal.online} target={targets.online} onSave={(v) => actions.setLaunchTarget("online", v)} />
        </ul>
      </div>
      <div className="grid gap-4 split:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <p className={head}>{t("byPlace")}</p>
          <ul className="flex flex-col gap-1.5">
            {LAUNCH_PLACE_GROUPS.map((g) => (
              <GoalRow key={g.id} label={t(`places.${g.id}`)} actual={goal.places[g.id]} target={targets.places[g.id]} onSave={(v) => actions.setLaunchTarget("places", v, g.id)} />
            ))}
          </ul>
        </div>
        <div className="flex flex-col gap-1.5">
          <p className={head}>{t("byKind")}</p>
          <ul className="flex flex-col gap-1.5">
            {LAUNCH_KIND_GROUPS.map((g) => (
              <GoalRow key={g.id} label={t(`kinds.${g.id}`)} actual={goal.kinds[g.id]} target={targets.kinds[g.id]} onSave={(v) => actions.setLaunchTarget("kinds", v, g.id)} />
            ))}
          </ul>
          <p className={cn(head, "mt-2")}>{t("occupancy")}</p>
          <ul className="flex flex-col gap-1.5">
            <GoalRow label={t("occupied")} actual={goal.occupied === null ? null : Math.round(goal.occupied * 100)} target={targets.occupied} unit=" %" onSave={(v) => actions.setLaunchTarget("occupied", Math.min(100, v))} />
          </ul>
        </div>
      </div>
      <div className="flex flex-col gap-1.5" data-launch-waves>
        <p className={head}>{t("waves")}</p>
        {waves.early > 0 && (
          <p role="alert" className="flex items-center gap-2 text-small font-semibold text-(--adm-page-color)">
            <AlertTriangle className="size-4 shrink-0" aria-hidden />
            {t("early", { count: waves.early, date: day(waves.firstFrom) })}
          </p>
        )}
        <ul className="flex flex-col gap-1.5">
          {waves.waves.map((w) => (
            <Fragment key={w.no}>
              <GoalRow label={t("wave", { no: w.no, date: day(w.from) })} actual={w.count} target={w.target} onSave={(v) => actions.setLaunchTarget("waves", v, String(w.no))} />
              {w.low && (
                <li role="alert" className="flex items-center gap-2 px-1 text-small font-semibold text-(--adm-page-color)">
                  <AlertTriangle className="size-4 shrink-0" aria-hidden />
                  {t("low", { no: w.no })}
                </li>
              )}
            </Fragment>
          ))}
        </ul>
      </div>
    </div>
  );
}

// ── Prüfpunkte ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** The three checkpoints after the launch (lib/launchCockpit.ts launchCheckpoints) with today's values – Prüfpunkte and Marketing › Motoren. */
export function useLaunchCheckpoints() {
  const inputs = useAdminInputs();
  const { x, phases, today } = useLaunch();
  const launch = launchDateOf(phases);
  const targets = launchTargetsOf(x.data);
  const wave = launchWaves(x.stays, today, launch, targets.waves).waves[0];
  const wave1Houses = onlineHouses(inputs.stays, today).filter((s) => s.startDate >= wave.from && s.startDate < wave.to);
  const rows = fullHousesPerMonth(inputs).rows;
  const list = launchCheckpoints({
    launch,
    today,
    thresholds: targets.checkpoints,
    wave1: {
      fill: wave1Houses.length ? wave1Houses.filter((s) => s.spotsTotal > 0 && s.spotsFilled >= s.spotsTotal).length / wave1Houses.length : null,
      strangers: strangerShare(wave1Houses, inputs.joinRequests, inputs.livedWith, inputs.users),
    },
    fullLastMonth: rows.length > 1 ? rows.at(-2)!.full : null,
    repeatRate: algorithmMetrics(inputs).repeatRate,
  });
  return list;
}

function Checkpoints() {
  const t = useTranslations("admin.launchCockpit.checkpoints");
  const actions = useAdminActions();
  const list = useLaunchCheckpoints();
  const dot = { open: "bg-ink/30", reached: "bg-(--adm-good)", missed: "bg-(--adm-critical)" } as const;
  return (
    <ul data-launch-checkpoints className="grid gap-(--adm-grid-gap) split:grid-cols-3">
      {list.map((c) => {
        const unit = c.unit === "percent" ? " %" : "";
        return (
          <li key={c.id} data-checkpoint={c.id} data-status={c.status} className="flex flex-col gap-3 rounded-xl bg-(--adm-block) p-5">
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-h3 text-ink">{t(`items.${c.id}.title`)}</p>
              <span className="flex shrink-0 items-center gap-1.5 text-small text-ink">
                <span aria-hidden className={cn("inline-block size-2 rounded-full", dot[c.status])} />
                {t(`status.${c.status}`)}
              </span>
            </div>
            <p className="text-small text-muted">{t("date", { date: day(c.date) })}</p>
            <p className="text-body text-ink">{t(`items.${c.id}.rule`)}</p>
            <div className="flex flex-col gap-1.5 border-t border-ink/8 pt-3">
              <p className="flex items-baseline justify-between gap-3 text-body">
                <span className="text-muted">{t(`items.${c.id}.value`)}</span>
                <span className="font-semibold tabular-nums text-ink">{c.value === null ? "–" : `${num(c.value)}${unit}`}</span>
              </p>
              {c.id === "afterWave1" && (
                <p className="flex items-baseline justify-between gap-3 text-body">
                  <span className="text-muted">{t("strangers")}</span>
                  <span className="font-semibold tabular-nums text-ink">{c.strangers === null || c.strangers === undefined ? "–" : `${num(c.strangers)} %`}</span>
                </p>
              )}
              <p className="flex items-center justify-between gap-3 text-body">
                <span className="text-muted">{t("threshold")}</span>
                <span className="flex items-center gap-1.5 text-small tabular-nums text-ink">
                  <TargetInput value={c.threshold} label={`${t("threshold")} · ${t(`items.${c.id}.title`)}`} onSave={(v) => actions.setLaunchTarget("checkpoints", v, c.id)} />
                  {unit && <span className="text-muted">{unit.trim()}</span>}
                </span>
              </p>
            </div>
            {c.status === "missed" && (
              <p className="text-small text-ink">
                <span className="font-semibold">{t("levers")}</span> {t(`items.${c.id}.levers`)}
              </p>
            )}
            {c.value === null && <p className="text-small text-muted">{t("noData")}</p>}
          </li>
        );
      })}
    </ul>
  );
}

// ── Eigener House-Rhythmus (Vor Ort) ──────────────────────────────────────────────────────────────────────────────────────────────

/**
 * The founder's own stays (CLAUDE.md "Admin › Launch – eigener House-Rhythmus"): four weeks per House, as a timeline over the events – per
 * stay „Kontakte {n} · Hosts {m}“ (the Akquise contacts met there, the Founding Hosts among them), the sum on top. A click opens the stay.
 */
function OwnStays() {
  const t = useTranslations("admin.launchCockpit.ownStays");
  const { data, today } = useLaunch();
  const contacts = useAcquisitionContacts();
  const actions = useAdminActions();
  const stays = (data.ownStays ?? []).toSorted((a, b) => a.from.localeCompare(b.from));
  const [openId, setOpenId] = useState<string | null>(null);
  const open = stays.find((x) => x.id === openId) ?? null;
  const hostsOf = (ids: readonly string[]) => contacts.filter((c) => ids.includes(c.id) && isFounding(c)).length;
  const allContacts = stays.reduce((n, x) => n + x.contactIds.length, 0);
  const allHosts = stays.reduce((n, x) => n + hostsOf(x.contactIds), 0);
  const ms = (d: string) => Date.parse(`${d}T00:00:00Z`);
  const from = stays[0]?.from;
  const to = stays.reduce((m, x) => (x.to > m ? x.to : m), stays[0]?.to ?? "");
  const span = from ? Math.max(1, ms(to) - ms(from)) : 1;
  const months = from ? Array.from(new Set(stays.flatMap((x) => [x.from.slice(0, 7), x.to.slice(0, 7)]))).toSorted().filter((m) => `${m}-01` >= from && `${m}-01` <= to) : [];
  const add = () => {
    const last = stays.at(-1);
    const start = last?.to ?? today;
    const added = actions.addOwnStay({ hub: last?.hub ?? EVENT_PLACES[0], name: t("newName"), from: start, to: isoAdd(start, 28), role: "guest", contactIds: [], note: "" });
    setOpenId(added.id);
  };
  return (
    <section data-own-stays className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="text-small font-semibold text-(--adm-label)">{t("title")}</h2>
        <p className="text-small text-ink">{t("sum", { contacts: allContacts, hosts: allHosts })}</p>
      </div>
      {stays.length === 0 ? (
        <p className="text-body text-muted">{t("empty")}</p>
      ) : (
        <div className="flex flex-col gap-1.5">
          <div aria-hidden className="relative h-5 text-small text-muted">
            {months.map((m) => {
              const left = ((ms(`${m}-01`) - ms(from!)) / span) * 100;
              return (
                <span key={m} className="absolute top-0 border-l border-ink/12 pl-1.5" style={{ left: `${Math.max(0, left)}%` }}>
                  {monthShort(m)}
                </span>
              );
            })}
          </div>
          <ol className="relative flex flex-col gap-1.5">
            {stays.map((x) => {
              const left = ((ms(x.from) - ms(from!)) / span) * 100;
              const width = ((ms(x.to) - ms(x.from)) / span) * 100;
              return (
                <li key={x.id} data-own-stay={x.id} className="relative h-12">
                  <button
                    type="button"
                    onClick={() => setOpenId(x.id)}
                    className="adm-press absolute inset-y-0 flex min-w-0 flex-col justify-center overflow-hidden rounded-lg border-[1.5px] border-adm-chart-primary bg-(--adm-chart-fill) px-3 text-left hover:bg-(--adm-chart-fill-hover)"
                    style={{ left: `${left}%`, width: `${Math.max(width, 8)}%` }}
                    data-tooltip-info={`${x.name} · ${day(x.from)} – ${day(x.to)} · ${t(`roles.${x.role}`)}`}
                  >
                    <span className="truncate text-small font-semibold text-ink">{x.name}</span>
                    <span className="truncate text-small tabular-nums text-ink">{t("counts", { contacts: x.contactIds.length, hosts: hostsOf(x.contactIds) })}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      )}
      <div>
        <AdminButton onClick={add}>
          <Plus className="size-4" aria-hidden />
          {t("add")}
        </AdminButton>
      </div>
      <Sheet variant="panel" open={open !== null} onClose={() => setOpenId(null)} title={open?.name ?? ""}>
        {open && <OwnStaySheet key={open.id} stay={open} onDeleted={() => setOpenId(null)} />}
      </Sheet>
    </section>
  );
}

function OwnStaySheet({ stay, onDeleted }: { stay: OwnStay; onDeleted: () => void }) {
  const t = useTranslations("admin.launchCockpit.ownStays");
  const tEvent = useTranslations("admin.launchCockpit.onsite");
  const actions = useAdminActions();
  const contacts = useAcquisitionContacts();
  const store = useStore();
  const [name, setName] = useState(stay.name);
  const [hub, setHub] = useState(stay.hub);
  const [note, setNote] = useState(stay.note);
  const [confirm, setConfirm] = useState(false);
  const patch = (p: Partial<Omit<OwnStay, "id">>) => actions.patchOwnStay(stay, p);
  const label = "mb-1.5 block text-small text-(--adm-label)";
  const linked = contacts.filter((c) => stay.contactIds.includes(c.id));
  const free = contacts.filter((c) => !stay.contactIds.includes(c.id)).toSorted((a, b) => a.name.localeCompare(b.name));
  const houses = store.stays.filter((s) => !s.isExample && s.status !== "draft").toSorted((a, b) => a.title.localeCompare(b.title));
  const house = houses.find((h) => h.id === stay.houseId);
  return (
    <div data-own-stay-sheet className="admin-scope flex flex-col gap-5 bg-transparent px-6 pb-6">
      <div className="grid grid-cols-2 gap-3">
        <label>
          <span className={label}>{t("name")}</span>
          <input value={name} onChange={(e) => setName(e.target.value)} onBlur={() => name.trim() && name !== stay.name && patch({ name: name.trim() })} className={inputStyles} />
        </label>
        <label>
          <span className={label}>{t("hub")}</span>
          <input value={hub} onChange={(e) => setHub(e.target.value)} onBlur={() => hub.trim() && hub !== stay.hub && patch({ hub: hub.trim() })} className={inputStyles} />
        </label>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label>
          <span className={label}>{t("from")}</span>
          <input type="date" value={stay.from} onChange={(e) => e.target.value && patch({ from: e.target.value })} className={inputStyles} />
        </label>
        <label>
          <span className={label}>{t("to")}</span>
          <input type="date" value={stay.to} min={stay.from} onChange={(e) => e.target.value && patch({ to: e.target.value })} className={inputStyles} />
        </label>
      </div>
      <div>
        <span className={label}>{t("role")}</span>
        <div className="flex flex-wrap gap-1.5">
          {(["guest", "host"] as const).map((r) => (
            <button key={r} type="button" aria-pressed={stay.role === r} data-on={stay.role === r ? "" : undefined} onClick={() => patch({ role: r })} className="adm-cap adm-press">
              {t(`roles.${r}`)}
            </button>
          ))}
        </div>
      </div>
      <div>
        <span className={label}>{t("house")}</span>
        <div className="flex flex-wrap items-center gap-2">
          {house ? (
            <>
              <Link href={`/house/${house.slug}`} target="_blank" className="text-body font-semibold text-ink hover:underline">
                {house.title}
              </Link>
              <button type="button" onClick={() => patch({ houseId: undefined })} className="text-small text-muted hover:text-ink hover:underline">
                {t("unlink")}
              </button>
            </>
          ) : (
            <AdminSort label={t("house")} trigger={t("linkHouse")} options={houses.map((h) => ({ value: h.id, label: h.title }))} value={"" as string} onChange={(id) => patch({ houseId: id })} />
          )}
        </div>
      </div>
      <div>
        <span className={label}>{t("contacts")}</span>
        <div className="flex flex-wrap gap-1.5">
          {linked.map((c) => (
            <span key={c.id} className="inline-flex items-center gap-1 rounded-full bg-ink/6 py-1 pl-3 pr-1 text-small text-ink">
              {c.name}
              {isFounding(c) && <span className="text-muted">· {t("host")}</span>}
              <button type="button" aria-label={`${tEvent("removeContact")}: ${c.name}`} onClick={() => patch({ contactIds: stay.contactIds.filter((id) => id !== c.id) })} className="inline-flex size-5 items-center justify-center rounded-full hover:bg-ink/10">
                <X className="size-3" aria-hidden />
              </button>
            </span>
          ))}
          {free.length > 0 && <AdminSort label={tEvent("addContact")} trigger={tEvent("addContact")} options={free.map((c) => ({ value: c.id, label: c.name }))} value={"" as string} onChange={(id) => patch({ contactIds: [...stay.contactIds, id] })} />}
        </div>
      </div>
      <label>
        <span className={label}>{t("note")}</span>
        <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} onBlur={() => note !== stay.note && patch({ note: note.trim() })} className={cn(inputStyles, "h-auto py-2")} />
      </label>
      <div className="flex justify-end">
        {confirm ? (
          <AdminButton
            onClick={() => {
              actions.deleteOwnStay(stay);
              onDeleted();
            }}
          >
            {tEvent("confirmDelete")}
          </AdminButton>
        ) : (
          <button type="button" onClick={() => setConfirm(true)} className="text-small text-muted hover:text-ink hover:underline">
            {tEvent("delete")}
          </button>
        )}
      </div>
    </div>
  );
}

// ── Pre-Launch: the 8 weeks of collecting the launch Houses ──────────────────────────────────────────────────────────────────────

/**
 * Admin › Launch › Pre-Launch (CLAUDE.md "Admin › Launch › Pre-Launch"): the head „Woche {x} von 8“ and „{Ist} / 60 Houses“ with a bar and
 * the plan line (linear), the pyramid during the pre-launch (Crew Houses · Hosted Houses with their targets – the same as the launch goal –,
 * time formats after the launch, the rest later; a level opens its definition in Vision), the lifestyles (a style behind is flagged), the
 * places (the launch goal's targets) and the weeks (new Houses, Crew/Hosted, DMs, calls, events).
 */
function Prelaunch() {
  const t = useTranslations("admin.launchCockpit.prelaunch");
  const tm = useTranslations("house.model");
  const tg = useTranslations("admin.launchCockpit.goal");
  const actions = useAdminActions();
  const { x } = useLaunch();
  const pre = prelaunchState(x);
  const head = "text-small font-semibold text-(--adm-label)";
  const ratio = pre.target ? pre.online / pre.target : 0;
  const planRatio = pre.target ? Math.min(1, pre.plan / pre.target) : 0;
  const levels = [
    { id: "foundation", label: t("levels.crew"), tag: t("levels.crewTag"), actual: pre.kinds.crew, target: pre.kindTargets.crew, onSave: (v: number) => actions.setLaunchTarget("kinds", v, "crew") },
    { id: "hosted", label: t("levels.hosted"), tag: t("levels.hostedTag"), actual: pre.kinds.hosted, target: pre.kindTargets.hosted, onSave: (v: number) => actions.setLaunchTarget("kinds", v, "hosted") },
  ] as const;
  const greyLevels = [
    { id: "formats", label: t("levels.formats"), note: t("levels.afterLaunch") },
    { id: "groups", label: t("levels.groups"), note: t("levels.later") },
  ] as const;
  const pyramidHref = (id: string) => `/admin/vision?topic=pyramid&tab=pyramid&focus=${id}`;
  return (
    <div data-launch-prelaunch className="flex flex-col gap-(--adm-section)">
      <section className="flex flex-col gap-2">
        <p className="text-small text-(--adm-label)">{pre.week > 0 ? t("weekOf", { week: pre.week, weeks: PRELAUNCH_WEEKS }) : t("startsOn", { date: day(pre.from) })}</p>
        <p className="flex items-baseline gap-2">
          <span data-prelaunch-ist className={cn("text-display tabular-nums", pre.behind ? "text-(--adm-page-color)" : "text-ink")}>{num(pre.online)}</span>
          <span className="text-h3 text-muted">{t("ofHouses", { target: num(pre.target) })}</span>
        </p>
        <span aria-hidden className="relative block h-3.5 rounded-[4px] bg-adm-chart-track" data-tooltip-info={t("planTip", { plan: num(Math.round(pre.plan)), perWeek: dec(Math.round((pre.target / PRELAUNCH_WEEKS) * 10) / 10) })}>
          <span className="absolute inset-y-0 left-0 rounded-[4px] border-[1.5px] border-adm-chart-primary bg-(--adm-chart-fill)" style={{ width: `${Math.min(1, ratio) * 100}%` }} />
          {pre.week > 0 && <span className="absolute -inset-y-1 w-0.5 rounded bg-ink" style={{ left: `${planRatio * 100}%` }} />}
        </span>
        <p className="text-small text-muted">{t("plan", { plan: num(Math.round(pre.plan)), perWeek: dec(Math.round((pre.target / PRELAUNCH_WEEKS) * 10) / 10) })}</p>
      </section>
      <div className="grid gap-(--adm-section) split:grid-cols-3" style={{ "--goal-label": "9.5rem" } as React.CSSProperties}>
        <section className="flex flex-col gap-2">
          <h2 className={head}>{t("pyramid")}</h2>
          <ul className="flex flex-col gap-2">
            {levels.map((l) => (
              <li key={l.id} className="flex flex-col gap-1">
                <span className="flex items-baseline justify-between gap-2">
                  <a href={pyramidHref(l.id)} className="text-body font-semibold text-ink hover:underline">
                    {l.label}
                  </a>
                </span>
                <ul>
                  <GoalRow label={l.tag} actual={l.actual} target={l.target} onSave={l.onSave} />
                </ul>
              </li>
            ))}
            {greyLevels.map((l) => (
              <li key={l.id} className="flex items-baseline justify-between gap-2 text-body text-muted">
                <a href={pyramidHref(l.id)} className="hover:underline">
                  {l.label}
                </a>
                <span className="text-small">{l.note}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="flex flex-col gap-2">
          <h2 className={head}>{t("lifestyles")}</h2>
          <ul className="flex flex-col gap-1.5">
            {pre.lifestyles.map((l) => (
              <Fragment key={l.id}>
                <GoalRow label={tm(`lifestyles.${l.id}.name`)} actual={l.actual} target={l.target} onSave={(v) => actions.setLaunchTarget("lifestyles", v, l.id)} />
                {l.behind && (
                  <li role="alert" className="flex items-center gap-2 px-1 text-small font-semibold text-(--adm-page-color)">
                    <AlertTriangle className="size-3.5 shrink-0" aria-hidden />
                    {t("behind", { style: tm(`lifestyles.${l.id}.name`) })}
                  </li>
                )}
              </Fragment>
            ))}
          </ul>
        </section>
        <section className="flex flex-col gap-2">
          <h2 className={head}>{t("places")}</h2>
          <ul className="flex flex-col gap-1.5">
            {LAUNCH_PLACE_GROUPS.map((g) => (
              <GoalRow key={g.id} label={tg(`places.${g.id}`)} actual={pre.places[g.id]} target={pre.placeTargets[g.id]} onSave={(v) => actions.setLaunchTarget("places", v, g.id)} />
            ))}
          </ul>
          <p className="text-small text-muted">{t("sameTargets")}</p>
        </section>
      </div>
      <section className="flex flex-col gap-2">
        <h2 className={head}>{t("weeks")}</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-body">
            <thead>
              <tr className="text-small text-(--adm-label)">
                {(["week", "houses", "crew", "hosted", "dms", "calls", "events"] as const).map((c) => (
                  <th key={c} className={cn("py-2 pr-4 font-medium", c !== "week" && "text-right")}>
                    {t(`cols.${c}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {pre.weeks.map((w) => (
                <tr key={w.no} aria-current={w.no === pre.week ? "true" : undefined} className={cn("border-t border-ink/8", w.no === pre.week && "bg-(--adm-row-on) font-semibold")}>
                  <td className="py-2 pr-4">
                    {t("weekRow", { no: w.no })} <span className="text-small text-muted">· {day(w.start)}</span>
                  </td>
                  {[w.houses, w.crew, w.hosted, w.dms, w.calls, w.events].map((v, i) => (
                    <td key={i} className="py-2 pr-4 text-right tabular-nums">
                      {num(v)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
