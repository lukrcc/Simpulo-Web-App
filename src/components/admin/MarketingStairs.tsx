"use client";

// Admin › Marketing › Treppe (CLAUDE.md "Marketing › Treppe"): the ten steps as one vertical list – number, name, status dot, the measure
// „Ist / Schwelle“ as a small bar, the link to the page that does it; the current step highlighted, on top „Aktuelle Stufe …“. A click opens
// a side sheet with every field (editable). A higher step whose activity started while a lower one is open says so in the page's colour.
import { AlertTriangle, ArrowUpRight, Check } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { STAIR_LABELS as L } from "@/config/admin/stairs";
import { useAdminActions } from "@/lib/admin/actions";
import { useAdminInputs } from "@/lib/admin/useAdminInputs";
import { day, num } from "@/lib/i18n/adminFormat";
import { inputStyles } from "@/components/ui/Input";
import { Sheet } from "@/components/ui/Sheet";
import { cn } from "@/lib/utils";
import { useStairs, type StairState } from "./useStairs";

const fill = (text: string, values: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ""));
/** A value in its unit: "25 %" or "20". */
export const stairValue = (s: Pick<StairState, "unit">, v: number | null) => (v === null ? "–" : s.unit === "percent" ? `${num(v)} %` : num(v));
/** „Weiter ab …“: the threshold (or the condition's words for a manual step) and the actual value. */
export const stairGoOn = (s: StairState) => (s.threshold === null ? s.next : `${stairValue(s, s.threshold)} (${stairValue(s, s.actual)})`);

/** The card "Treppe" (Marketing and Übersicht): „Stufe {n}“ big, the name and „Weiter ab …“ under it. */
export function stairCardPool(current: StairState | null) {
  return {
    stairsStep: { label: current ? current.name : L.allDone, value: current ? fill(L.card.value, { n: current.no }) : "✓" },
    stairsGoOn: current ? { label: L.goOnFrom, value: stairGoOn(current), oneLine: true } : null,
  };
}

const DOT = { open: "bg-ink/30", running: "bg-(--adm-page-color)", reached: "bg-(--adm-good)" } as const;

export function MarketingStairs() {
  const { steps, current } = useStairs();
  const { today } = useAdminInputs();
  const actions = useAdminActions();
  const [openNo, setOpenNo] = useState<number | null>(null);
  const open = steps.find((s) => s.no === openNo) ?? null;
  // "Erreicht am": the first day a step is seen reached (a manual tick sets it itself).
  const missing = steps.filter((s) => s.status === "reached" && !s.reachedAt).map((s) => s.no).join(",");
  useEffect(() => {
    if (!missing) return;
    for (const no of missing.split(",")) actions.patchStair(Number(no), { reachedAt: today }, true);
  }, [missing, today, actions]);
  return (
    <div data-marketing-stairs className="flex flex-col gap-4">
      <p data-stairs-current className="text-body text-ink">
        {current ? (
          <>
            <span className="text-(--adm-label)">{L.current}: </span>
            <span className="font-semibold">
              {num(current.no)} · {current.name}
            </span>
            <span className="text-(--adm-label)"> · {L.goOnFrom}: </span>
            {stairGoOn(current)}
          </>
        ) : (
          L.allDone
        )}
      </p>
      <ol className="flex flex-col gap-1.5">
        {steps.map((s) => (
          <StairRow key={s.no} step={s} current={current?.no === s.no} onOpen={() => setOpenNo(s.no)} />
        ))}
      </ol>
      <Sheet variant="panel" open={open !== null} onClose={() => setOpenNo(null)} title={open ? `${num(open.no)} · ${open.name}` : ""}>
        {open && <StairSheet key={open.no} step={open} />}
      </Sheet>
    </div>
  );
}

function StairRow({ step: s, current, onOpen }: { step: StairState; current: boolean; onOpen: () => void }) {
  const ratio = s.threshold && s.actual !== null ? Math.min(1, s.actual / s.threshold) : s.status === "reached" ? 1 : 0;
  const status = s.keepsRunning ? L.status.keepsRunning : L.status[s.status];
  return (
    <li data-stair={s.no} data-status={s.status} aria-current={current ? "step" : undefined} className={cn("grid items-center gap-x-4 gap-y-1 rounded-xl px-4 py-2.5 split:grid-cols-[2rem_minmax(0,16rem)_12rem_minmax(0,1fr)_auto]", current ? "bg-(--adm-row-on) ring-1 ring-(--adm-page-color)" : "bg-(--adm-block)")}>
      <span className="text-h3 tabular-nums text-ink">{num(s.no)}</span>
      <button type="button" onClick={onOpen} className="adm-press min-w-0 text-left">
        <span className="block truncate text-body font-semibold text-ink hover:underline">{s.name}</span>
        <span className="block truncate text-small text-muted">{s.metric.name}</span>
      </button>
      <span className="flex items-center gap-2 text-small text-ink">
        <span aria-hidden className={cn("inline-block size-2 shrink-0 rounded-full", DOT[s.status])} />
        {status}
      </span>
      <span className="flex min-w-0 flex-col gap-1">
        {s.measure === "manual" ? (
          <span className="flex items-center gap-2 text-small text-muted">
            {s.manualDone && <Check className="size-3.5 text-ink" aria-hidden />}
            {s.next}
          </span>
        ) : (
          <span className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3" data-tooltip-info={`${s.metric.name}: ${stairValue(s, s.actual)} / ${stairValue(s, s.threshold)}`}>
            <span aria-hidden className="relative block h-2.5 rounded-[4px] bg-adm-chart-track">
              <span className={cn("absolute inset-y-0 left-0 rounded-[4px] border-[1.5px] border-adm-chart-primary", s.status === "reached" ? "bg-adm-chart-primary" : "bg-(--adm-chart-fill)")} style={{ width: `${ratio * 100}%` }} />
            </span>
            <span className="text-small tabular-nums text-ink">
              {stairValue(s, s.actual)} / {stairValue(s, s.threshold)}
            </span>
          </span>
        )}
        {s.stillOpen !== null && (
          <span role="alert" className="flex items-center gap-1.5 text-small font-semibold text-(--adm-page-color)">
            <AlertTriangle className="size-3.5 shrink-0" aria-hidden />
            {fill(L.stillOpen, { n: s.stillOpen })}
          </span>
        )}
      </span>
      <Link href={s.href} aria-label={`${L.sheet.open}: ${s.name}`} className="adm-press inline-flex size-8 items-center justify-center rounded-full text-ink hover:bg-ink/6">
        <ArrowUpRight className="size-4" aria-hidden />
      </Link>
    </li>
  );
}

function StairSheet({ step: s }: { step: StairState }) {
  const actions = useAdminActions();
  const { today } = useAdminInputs();
  const label = "mb-1.5 block text-small text-(--adm-label)";
  const [draft, setDraft] = useState({ name: s.name, doing: s.doing, metricName: s.metric.name, metricSource: s.metric.source, threshold: s.threshold === null ? "" : String(s.threshold), next: s.next, lesson: s.lesson ?? "", href: s.href });
  const save = (key: keyof typeof draft) => {
    const v = draft[key].trim();
    if (key === "threshold") {
      const n = Number(v.replace(",", "."));
      if (s.threshold !== null && Number.isFinite(n) && n >= 0 && n !== s.threshold) actions.patchStair(s.no, { threshold: n });
      return;
    }
    const before = { name: s.name, doing: s.doing, metricName: s.metric.name, metricSource: s.metric.source, next: s.next, lesson: s.lesson ?? "", href: s.href }[key];
    if (v !== before && (v || key === "lesson")) actions.patchStair(s.no, { [key]: v });
  };
  const field = (key: keyof typeof draft, text: string, area = false) => (
    <label>
      <span className={label}>{text}</span>
      {area ? (
        <textarea rows={3} value={draft[key]} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })} onBlur={() => save(key)} className={cn(inputStyles, "h-auto py-2")} />
      ) : (
        <input value={draft[key]} inputMode={key === "threshold" ? "decimal" : undefined} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })} onBlur={() => save(key)} className={inputStyles} />
      )}
    </label>
  );
  return (
    <div data-stair-sheet className="admin-scope flex flex-col gap-5 bg-transparent px-6 pb-6">
      <p className="flex items-center gap-2 text-body text-ink">
        <span aria-hidden className={cn("inline-block size-2 rounded-full", DOT[s.status])} />
        {L.sheet.status}: {s.keepsRunning ? L.status.keepsRunning : L.status[s.status]}
        <span className="text-muted">· {L.sheet.reachedAt}: {s.reachedAt ? day(s.reachedAt) : L.sheet.notYet}</span>
      </p>
      {field("name", L.sheet.name)}
      {field("doing", L.sheet.doing, true)}
      <div className="grid grid-cols-2 gap-3">
        {field("metricName", L.sheet.metricName)}
        {field("metricSource", L.sheet.metricSource)}
      </div>
      <div className="grid grid-cols-2 gap-3">
        {s.threshold !== null && field("threshold", L.sheet.threshold)}
        {field("next", L.sheet.next)}
      </div>
      {s.measure === "manual" && (
        <button
          type="button"
          role="checkbox"
          aria-checked={s.manualDone}
          onClick={() => actions.patchStair(s.no, s.manualDone ? { manualDone: false } : { manualDone: true, reachedAt: today })}
          className="adm-press flex items-center gap-3 rounded-lg px-1 py-1 text-left hover:bg-ink/4"
        >
          <span className={cn("inline-flex size-5 shrink-0 items-center justify-center rounded-md border-[1.5px]", s.manualDone ? "border-ink bg-ink text-inverse" : "border-ink/30")}>{s.manualDone && <Check className="size-3.5" strokeWidth={2.5} aria-hidden />}</span>
          <span className="text-body text-ink">{L.sheet.manual}</span>
        </button>
      )}
      {field("lesson", L.sheet.lesson, true)}
      {field("href", L.sheet.href)}
      <Link href={s.href} className="inline-flex items-center gap-1.5 text-small font-semibold text-ink hover:underline">
        {L.sheet.open}
        <ArrowUpRight className="size-3.5" aria-hidden />
      </Link>
    </div>
  );
}
