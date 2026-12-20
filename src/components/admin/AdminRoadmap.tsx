"use client";

// Admin › Zeitplan › Zeitleiste (the page's first capsule, CLAUDE.md "Zeitplan – finale Timeline bis Launch 8. September 2027"): a clean
// Gantt over the whole screen – Dez 2026 to Dez 2027 (timelineRange), a fixed name column left (220px), the time axis right, FIVE rows that
// share the window's remaining height evenly: Aufenthalte (Deutschland · Ausland, config/roadmap.ts TRAVEL) · Etappen (E1–E7 and E9–E10 with
// their status light; two that overlap share the row in halves) · Marketing („Marketing light" Jan–Aug, then the four phases) · Vorbereitung
// (one bar per due date: "{Frist} · x offen", the done share filled) · Launch (E8, 8 Sep 2027, and the days to it). Each row in its capsule's
// unit colour (config/admin-tiles.ts "zeitplan"); a click on a bar opens that capsule with the entry marked (?focus=). The current stage
// highlighted (stronger fill, a ring). Nothing overlaps: a label never crosses today's place. German, the admin's tokens.
import { pageInset } from "@/lib/admin/inset";
import { useTranslations } from "next-intl";
import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { CODE_MILESTONES, LAUNCH, MARKETING_LIGHT, TRAVEL, type TodoDue } from "@/config/roadmap";
import { unitColorOf } from "@/config/admin-tiles";
import { FALLBACK_RULES } from "@/config/marketing";
import { isRunningSpan, launchProgress, strategyDates, strategyPhases } from "@/lib/admin/metrics";
import { useAdminData } from "@/lib/admin/store";
import { useAdminInputs } from "@/lib/admin/useAdminInputs";
import { day, month, num } from "@/lib/i18n/adminFormat";
import { currentCodeMilestone, daysToLaunch, dueProgress, isOpenTodo, roadmapTodos, timelineRange, type PlanMilestone } from "@/lib/roadmap";
import { StatusDot } from "./AdminCharts";
import { cn } from "@/lib/utils";

const ms = (d: string) => Date.parse(`${d}T00:00:00Z`);
/** A day's place on a range, 0–100 %, and the end of a day (its band runs through it). */
function scaleOf(range: { from: string; to: string }) {
  const span = ms(range.to) + 86_400_000 - ms(range.from);
  const at = (d: string) => Math.min(100, Math.max(0, ((ms(d) - ms(range.from)) / span) * 100));
  const endOf = (d: string) => at(new Date(ms(d) + 86_400_000).toISOString().slice(0, 10));
  return { at, endOf };
}
/** The axis' height (today's label over the months). */
const AXIS_H = 60;
/** What stays under the legend: the page's bottom padding. */
/** Each row at least this high – below it the page may scroll rather than squeeze. */
const MIN_ROW = 64;
/** The rows: Aufenthalte · Etappen · Marketing · Vorbereitung · Launch. */
const ROWS = 5;
/** Due dates closer than this (days) share one preparation bar – a bar of a day or two would carry no label. */
const MERGE_DAYS = 7;
/** A one-day milestone (M3 Produkt fertig) is drawn a week wide – a bar of a day would carry nothing. */
const MIN_BAR_DAYS = 7;
const addDays = (d: string, n: number) => new Date(ms(d) + n * 86_400_000).toISOString().slice(0, 10);
let measureCtx: CanvasRenderingContext2D | null = null;
/** A label's width in the band's type (15px semibold), measured once per label; on the server an estimate (≈ 9px per character). */
function textWidth(label: string): number {
  if (typeof document === "undefined") return label.length * 9;
  measureCtx ??= document.createElement("canvas").getContext("2d");
  if (!measureCtx) return label.length * 9;
  measureCtx.font = `600 15px ${getComputedStyle(document.body).fontFamily}`;
  return measureCtx.measureText(label).width;
}
/** A band shows a label only when it fits with room on both sides (plate included); otherwise the next shorter one, else the tooltip. */
const labelFits = (label: string, px: number) => px >= textWidth(label) + 14;
/** The longest of a band's labels that fits ("vor Abreise · 17 offen" → "Abreise · 17" → "17"); none: the tooltip carries it. */
const fitting = (labels: readonly string[], px: number) => labels.find((l) => labelFits(l, px)) ?? null;

/** A milestone's name: "M1 Footer + Dashboard", "Woche 1–2 · Fundament", "Launch · Simpulo öffnet" (words in admin.zeitplan). */
export function useMilestoneName() {
  const t = useTranslations("admin.zeitplan");
  return (m: Pick<PlanMilestone, "kind" | "label" | "title" | "weeks">) =>
    m.kind === "marketing" ? `${t("weeks", { from: m.weeks!.from, to: m.weeks!.to })} · ${m.title}` : `${m.label} ${m.title}`;
}

type Tone = "code" | "marketing" | "prep" | "launch" | "stay";
type State = "open" | "running" | "reached" | "uncertain";
/** Each row's colour: its capsule's unit colour (config/admin-tiles.ts "zeitplan"). */
const TONE: Record<Tone, string> = { stay: "var(--adm-label)", code: unitColorOf("zeitplan", "code")!, marketing: unitColorOf("zeitplan", "marketing")!, prep: unitColorOf("zeitplan", "prep")!, launch: unitColorOf("zeitplan", "launch")! };
/** A band's look in its row's colour (--tone): edge + light fill; reached filled (inverse text); running dashed over a fainter fill; uncertain dashed, no fill. */
const BAND: Record<State, string> = {
  open: "border-(--tone) bg-[color-mix(in_srgb,var(--tone)_24%,var(--bg))] text-ink",
  running: "border-dashed border-(--tone) bg-[color-mix(in_srgb,var(--tone)_12%,var(--bg))] text-ink",
  reached: "border-(--tone) bg-(--tone) text-(--adm-cap-on-text)",
  uncertain: "border-dashed border-(--tone) text-ink",
};

/**
 * Where a band's label goes so it never crosses "heute": centred in the band, or – when today lies in it – centred in the larger part beside
 * the line. Returns the label's centre in % of the band.
 */
function labelCentre(from: number, to: number, now: number | null): number {
  if (now === null || now <= from || now >= to) return 50;
  const left = now - from;
  const right = to - now;
  const width = to - from;
  return left >= right ? (left / 2 / width) * 100 : ((left + right / 2) / width) * 100;
}

/** One row: its name in the fixed column, the track right; the height the rows share (--row-h). */
function Row({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[220px_minmax(0,1fr)] items-center border-t border-ink/8">
      <span className="truncate pr-4 text-body font-semibold uppercase tracking-wide text-(--adm-label)">{name}</span>
      <div className="relative h-(--row-h)">
        {children}
      </div>
    </div>
  );
}

/** A band on the track: one section, its short label inside (kept off the today line), the full text in the tooltip; a button when it opens something. */
function Band({ id, from, to, tone, state, label, labels, tip, now, track, onClick, dashed = false, done, current = false, slot, children }: { /** Two bands overlapping in one row: the upper (0) or the lower (1) half */ slot?: 0 | 1; id: string; from: number; to: number; tone: Tone; state: State; label: string; /** Shorter labels to fall back on when `label` doesn't fit */ labels?: readonly string[]; tip: string; now: number | null; track: number; onClick?: () => void; /** A dashed edge while keeping its fill (an uncertain due date) */ dashed?: boolean; /** The done share (0–1): filled in the full colour, the rest stays tinted (Vorbereitung) */ done?: number; /** The current milestone: stronger fill and a ring */ current?: boolean; children?: ReactNode }) {
  const centre = labelCentre(from, to, now);
  const shown = label ? fitting([label, ...(labels ?? [])], ((to - from) / 100) * track) : null;
  const className = cn("absolute h-(--band-h) -translate-y-1/2 overflow-hidden", slot === undefined ? "top-1/2" : slot === 0 ? "top-[28%] h-[calc(var(--row-h)*0.4)]" : "top-[72%] h-[calc(var(--row-h)*0.4)]", "rounded-lg border-[1.5px] text-body font-semibold", BAND[state], dashed && "border-dashed", current && "border-solid bg-[color-mix(in_srgb,var(--tone)_45%,var(--bg))] ring-2 ring-(--tone) ring-offset-2 ring-offset-(--bg)", onClick && "adm-press cursor-pointer");
  const style = { left: `${from}%`, width: `calc(${to - from}% - 2px)`, "--tone": TONE[tone] } as CSSProperties;
  // Over a partly filled bar the label sits on a small plate of the ground, so it reads on both parts.
  const inner = (
    <>
      {done !== undefined && done > 0 && <span aria-hidden data-band-done className="absolute inset-y-0 left-0 bg-(--tone)" style={{ width: `${Math.min(1, done) * 100}%` }} />}
      {shown && (
        <span aria-hidden className={cn("absolute top-1/2 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap leading-none", done !== undefined && "rounded-md bg-(--bg) px-1.5 py-1 text-ink")} style={{ left: `${centre}%` }}>
          {shown}
        </span>
      )}
      {children}
    </>
  );
  return onClick ? (
    <button type="button" data-band={id} data-band-state={state} data-tooltip-info={tip} aria-label={tip} onClick={onClick} className={className} style={style}>
      {inner}
    </button>
  ) : (
    <span data-band={id} data-band-state={state} data-tooltip-info={tip} aria-label={tip} role="img" className={className} style={style}>
      {inner}
    </span>
  );
}

export function RoadmapTimeline({ onOpen }: { onOpen: (lane: "code" | "marketing" | "prep" | "launch", focus: string) => void }) {
  const t = useTranslations("admin.zeitplan.timeline");
  const tz = useTranslations("admin.zeitplan");
  const inputs = useAdminInputs();
  const { today } = inputs;
  const data = useAdminData();
  const reached = data.roadmapReached ?? {};
  const phases = strategyPhases(strategyDates().start);
  const todos = roadmapTodos(data);
  const range = timelineRange(today);
  const { at, endOf } = scaleOf(range);
  const now = today >= range.from && today <= range.to ? at(today) : null;
  // The rows share the window's height under the bar: measured from the drawing's top, less the axis, the legend and the page's padding.
  const box = useRef<HTMLDivElement>(null);
  const legend = useRef<HTMLParagraphElement>(null);
  const [rowH, setRowH] = useState(MIN_ROW);
  // The track's width in px: narrow bands drop their label, close diamonds merge.
  const trackRef = useRef<HTMLDivElement>(null);
  const [track, setTrack] = useState(900);
  useLayoutEffect(() => {
    const measure = () => {
      if (trackRef.current) setTrack(trackRef.current.clientWidth);
      const top = box.current?.getBoundingClientRect().top;
      if (top === undefined) return;
      const rest = window.innerHeight - (top + window.scrollY) - AXIS_H - (legend.current?.offsetHeight ?? 0) - pageInset();
      setRowH(Math.max(MIN_ROW, Math.floor(rest / ROWS)));
      // Then measured once more: the rows' own borders count too – the legend ends exactly the page's inset above the window's bottom.
      requestAnimationFrame(() => {
        const bottom = legend.current?.getBoundingClientRect().bottom;
        if (bottom === undefined) return;
        const over = bottom + window.scrollY - (window.innerHeight - pageInset());
        if (over > 0) setRowH((h) => Math.max(MIN_ROW, h - Math.ceil(over / ROWS)));
      });
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);
  // Bars, diamonds and the star grow with the rows (readable, never tiny).
  const sizes = { "--row-h": `${rowH}px`, "--band-h": `${Math.round(Math.min(72, Math.max(28, rowH * 0.42)))}px`, "--mark": `${Math.round(Math.min(28, Math.max(14, rowH * 0.16)))}px` } as CSSProperties;

  // Months on the axis, the year at the start and at the turn of the year ("Dez 2026", "Jan 2027").
  const months: { start: string; label: string; year: string | null }[] = [];
  for (let m: string = range.from; m <= range.to; ) {
    const d = new Date(ms(m));
    const mm = d.getUTCMonth();
    const withYear = m === range.from || mm === 0 || mm === 11;
    months.push({ start: m, label: month(m.slice(0, 7)).replace(".", ""), year: withYear ? String(d.getUTCFullYear()) : null });
    m = new Date(Date.UTC(d.getUTCFullYear(), mm + 1, 1)).toISOString().slice(0, 10);
  }

  // The preparation as bars: each due date with to-dos from the one before (the first from the range's start) to its date, "{Frist} · x offen";
  // due dates closer than MERGE_DAYS share one bar (named after the later one, both in the tooltip).
  const dues = dueProgress(todos).filter((d) => d.date && d.total > 0).toSorted((a, b) => a.date!.date.localeCompare(b.date!.date));
  const prepBars: { ids: TodoDue[]; label: string; short: string; from: string; to: string; open: number; done: number; total: number; uncertain: boolean; tip: string[] }[] = [];
  for (const d of dues) {
    const openTitles = todos.filter((x) => x.due === d.id && isOpenTodo(x)).map((x) => x.title);
    const list = openTitles.length ? `: ${openTitles.slice(0, 4).join(", ")}${openTitles.length > 4 ? " …" : ""}` : "";
    const line = `${d.label} · ${day(d.date!.date)}${d.date!.uncertain ? ` (${tz("todos.approx")})` : ""} · ${t("open", { count: d.open })}${list}`;
    const last = prepBars.at(-1);
    if (last && (ms(d.date!.date) - ms(last.to)) / 86_400_000 < MERGE_DAYS) {
      Object.assign(last, { ids: [...last.ids, d.id], label: d.label, short: t(`prepShortName.${d.id}`), to: d.date!.date, open: last.open + d.open, done: last.done + d.done, total: last.total + d.total, uncertain: last.uncertain || Boolean(d.date!.uncertain), tip: [...last.tip, line] });
    } else prepBars.push({ ids: [d.id], label: d.label, short: t(`prepShortName.${d.id}`), from: last ? last.to : range.from, to: d.date!.date, open: d.open, done: d.done, total: d.total, uncertain: Boolean(d.date!.uncertain), tip: [line] });
  }

  const stateOf = (id: string, from: string, to: string): State => (reached[id] ? "reached" : isRunningSpan(from, to, today) ? "running" : "open");
  const currentMs = currentCodeMilestone(today, data)?.id ?? null;
  // The launch window: the launch week solid (the star and its date), the buffer dashed; the tooltip with the criteria and how many are met.
  const lp = launchProgress(inputs);
  const tc = useTranslations("admin.overview");
  const criteria = [
    { key: "houses", label: tc("criteria.houses"), p: lp.houses, unit: "" },
    { key: "hubs", label: tc("criteria.hubs", { min: lp.hubs.target }), p: lp.hubs, unit: "" },
    { key: "reservedShare", label: tc("criteria.reservedShare", { min: 2 }), p: lp.reservedShare, unit: " %" },
    { key: "waitlist", label: tc("criteria.waitlist"), p: lp.waitlist, unit: "" },
  ];
  const met = criteria.filter((c) => c.p.ratio >= 1).length;
  // The launch (E8, 8 Sep 2027): its day drawn a week wide, the days to it in the label; the tooltip with the criteria and how many are met.
  const toLaunch = daysToLaunch(today);
  const launchTip = [
    `${tz("now.launch")}: ${day(LAUNCH.date)} · ${t("quiet")} · ${toLaunch > 0 ? tz("inDays", { days: toLaunch }) : tz("now.launched")} · ${t("criteriaMet", { met, total: criteria.length })}`,
    ...criteria.map((c) => `${c.p.ratio >= 1 ? "✓" : "○"} ${c.label}: ${num(c.p.value)}${c.unit} / ${num(c.p.target)}${c.unit}`),
    `${t("fallback")}: ${FALLBACK_RULES.map((r) => r.text).join(" · ")}`,
  ].join(" · ");
  // The stages before and after the launch (the launch has its own row). Two that overlap (PWA + Backend in April, Creators + loud start in
  // October) share the row in two halves; one alone stays centred.
  const stages = CODE_MILESTONES.filter((m) => !m.launch);
  const ends: string[] = [];
  const slotOf = new Map<string, 0 | 1>();
  for (const m of stages.toSorted((a, b) => a.from.localeCompare(b.from))) {
    const slot = ends.findIndex((e) => e < m.from);
    const i = slot === -1 ? ends.length : slot;
    ends[i] = m.date;
    slotOf.set(m.id, i === 0 ? 0 : 1);
  }
  const overlaps = (m: (typeof stages)[number]) => stages.some((o) => o.id !== m.id && o.from <= m.date && m.from <= o.date);
  const dotOf = (s: State) => (s === "reached" ? "good" : s === "running" ? "warning" : null);

  return (
    <div data-roadmap-timeline className="flex flex-col" style={sizes}>
      <div ref={box} className="relative">
        {/* Axis: "heute" in its own line above the months, so it never meets a month's name. */}
        <div className="grid grid-cols-[220px_minmax(0,1fr)]">
          <span />
          <div ref={trackRef} className="relative" style={{ height: AXIS_H }}>
            {now !== null && (
              <span data-today-label style={{ left: `${now}%` }} className="absolute top-0 -translate-x-1/2 text-small font-semibold text-adm-chart-1">
                {t("today")}
              </span>
            )}
            {months.map((m) => (
              // The month, and under it – at the start and at the turn of the year – the year, small ("Dez / 2026", "Jan / 2027").
              <span key={m.start} data-month style={{ left: `${at(m.start)}%` }} className="absolute bottom-1 flex flex-col pl-1.5 leading-tight whitespace-nowrap">
                <span className="text-body text-muted">{m.label}</span>
                <span className="text-small text-(--adm-label)">{m.year ?? "\u00a0"}</span>
              </span>
            ))}
          </div>
        </div>

        {/* Where Lukas is (config/roadmap.ts TRAVEL): Deutschland · Ausland · Deutschland · Ausland. */}
        <Row name={t("rows.stays")}>
          {TRAVEL.map((x) => (
            <Band key={x.id} id={`stay-${x.id}`} from={at(x.from)} to={endOf(x.to)} tone="stay" state="uncertain" dashed={x.uncertain} label={x.label} labels={[x.label.split(" · ")[0]]} tip={`${x.label} · ${day(x.from)} – ${day(x.to)}`} now={now} track={track} />
          ))}
        </Row>

        <Row name={t("rows.code")}>
          {stages.map((m) => {
            const to = m.from === m.date ? addDays(m.date, MIN_BAR_DAYS - 1) : m.date;
            const state = stateOf(m.id, m.from, to);
            return (
              <Band key={m.id} id={m.id} from={at(m.from)} to={endOf(to)} tone="code" state={state} dashed={m.uncertain && state !== "reached"} slot={overlaps(m) ? slotOf.get(m.id) : undefined} current={m.id === currentMs} label={`${m.label} ${m.title}`} labels={[m.label]} tip={`${m.label} ${m.title} · ${m.place} · ${m.from === m.date ? day(m.date) : `${day(m.from)} – ${day(m.date)}`} · ${tz(`milestones.status.${state === "uncertain" ? "open" : state}`)}`} now={now} track={track} onClick={() => onOpen("code", m.id)}>
                <StatusDot status={dotOf(state)} className="absolute top-1/2 left-1.5 -translate-y-1/2 ring-1 ring-(--bg)" />
              </Band>
            );
          })}
        </Row>

        <Row name={t("rows.marketing")}>
          {/* The side track „Marketing light" (~1 h a week) until marketing starts – dashed, no phase (CLAUDE.md "Zeitplan – Plan B"). */}
          <Band id="light" from={at(MARKETING_LIGHT.from)} to={endOf(MARKETING_LIGHT.to)} tone="marketing" state="uncertain" dashed label={tz("light.band")} tip={`${tz("light.title")} · ${tz("light.line", { hours: MARKETING_LIGHT.hoursPerWeek, from: day(MARKETING_LIGHT.from), to: day(MARKETING_LIGHT.to) })}`} now={now} track={track} onClick={() => onOpen("marketing", "light")} />
          {phases.map((p, i) => (
            <Band key={p.key} id={p.key} from={at(p.from)} to={endOf(p.to)} tone="marketing" state={stateOf(p.key, p.from, p.to)} label={String(i + 1)} tip={`${tz("weeks", { from: p.weeks.from, to: p.weeks.to })} · ${p.label} · ${day(p.from)} – ${day(p.to)}`} now={now} track={track} onClick={() => onOpen("marketing", p.key)} />
          ))}
        </Row>

        <Row name={t("rows.prep")}>
          {prepBars.map((b) => (
            <Band
              key={b.ids.join("+")}
              id={b.ids.join("+")}
              from={at(b.from)}
              to={endOf(b.to)}
              tone="prep"
              state={b.open === 0 ? "reached" : "open"}
              dashed={b.uncertain && b.open > 0}
              done={b.open === 0 ? undefined : b.done / b.total}
              label={t("prepLabel", { label: b.label, count: b.open })}
              labels={[t("prepShort", { label: b.short, count: b.open }), num(b.open)]}
              tip={b.tip.join(" · ")}
              now={now}
              track={track}
              onClick={() => onOpen("prep", b.ids[0])}
            />
          ))}
        </Row>

        <Row name={t("rows.launch")}>
          <Band id="launch" from={at(LAUNCH.date)} to={endOf(addDays(LAUNCH.date, MIN_BAR_DAYS - 1))} tone="launch" state={stateOf("launch", LAUNCH.date, LAUNCH.date)} label={`${tz("now.launch")} · ${day(LAUNCH.date)}`} labels={[day(LAUNCH.date)]} tip={launchTip} now={now} track={track} onClick={() => onOpen("launch", "launch")} />
          {toLaunch > 0 && (
            <span data-launch-days className="absolute top-1/2 -translate-y-1/2 pl-3 text-body font-semibold text-ink whitespace-nowrap" style={{ left: `${endOf(addDays(LAUNCH.date, MIN_BAR_DAYS - 1))}%` }}>
              {t("daysToLaunch", { days: toLaunch })}
            </span>
          )}
        </Row>

      </div>

      <p ref={legend} className="border-t border-ink/8 pt-2 text-small text-muted">{t("legend")}</p>
    </div>
  );
}
