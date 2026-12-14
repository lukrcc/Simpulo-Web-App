"use client";

// Admin › Markt: the market sizing on one page – six cards in the admin's calm card style (neutral surfaces, the page's colour only in the
// titles and the bars). All numbers and words come from lib/data/market.ts; this page only renders them. A number that's an assumption
// carries the small label „Annahme“, a number with a source „Quelle“ + its text.
import { useState, type ReactNode } from "react";
import { AdminShell } from "./AdminShell";
import { useTranslations } from "next-intl";
import {
  CITIES,
  GOAL_BREAKDOWN,
  MARKET_LABELS,
  REGIONS,
  RENT_SENSITIVITY,
  SCENARIOS,
  STAIRS,
  type Basis,
  type Fit,
} from "@/lib/data/market";
import { num } from "@/lib/i18n/adminFormat";
import { cn } from "@/lib/utils";

const CARD = "adm-tile flex min-w-0 flex-col gap-4 rounded-2xl p-5";
const TITLE = "adm-page-title text-body-lg font-semibold";
const BAR = "h-2 rounded-full bg-(--adm-page-color)";

/** „Annahme“ or „Quelle: …“ – small, grey, never a colour. */
function BasisTag({ basis }: { basis: Basis }) {
  if (basis.assumption)
    return <span className="inline-flex h-5 shrink-0 items-center rounded-full border border-(--line) px-2 text-badge font-medium text-muted">{MARKET_LABELS.assumption}</span>;
  if (basis.source)
    return (
      <span className="text-small text-muted">
        <span className="mr-1 inline-flex h-5 items-center rounded-full border border-(--line) px-2 text-badge font-medium">{MARKET_LABELS.source}</span>
        {basis.source}
      </span>
    );
  return null;
}

function Card({ id, title, children, className }: { id: string; title: string; children: ReactNode; className?: string }) {
  return (
    <section aria-labelledby={`market-${id}`} className={cn(CARD, className)}>
      <h2 id={`market-${id}`} className={TITLE}>
        {title}
      </h2>
      {children}
    </section>
  );
}

const FIT_DOT: Record<Fit, string> = {
  hoch: "bg-adm-good",
  mittel: "bg-adm-warning",
  niedrig: "bg-adm-critical",
  beobachten: "bg-(--text-muted)",
};
function FitMark({ fit, text }: { fit: Fit; text?: string }) {
  return (
    <span className="inline-flex items-start gap-2">
      <span aria-hidden className={cn("mt-[0.45em] size-2 shrink-0 rounded-full", FIT_DOT[fit])} />
      <span>{text ?? fit}</span>
    </span>
  );
}

function Stairs() {
  const widths = ["100%", "80%", "60%", "42%"];
  return (
    <Card id="stairs" title={STAIRS.title}>
      <ol className="flex flex-col items-center gap-2">
        {STAIRS.steps.map((s, i) => (
          <li key={s.id} style={{ width: widths[i] ?? "40%" }} className="flex min-w-[min(100%,260px)] flex-col items-center gap-1 rounded-xl bg-(--fill) px-4 py-3 text-center">
            <span className="text-small text-muted">{s.label}</span>
            <span className="text-h3 text-ink">{s.value}</span>
            <span className="text-small text-muted">{s.text}</span>
            <BasisTag basis={s.basis} />
          </li>
        ))}
      </ol>
    </Card>
  );
}

function Breakdown() {
  const f = GOAL_BREAKDOWN.formula;
  return (
    <Card id="goal" title={GOAL_BREAKDOWN.title}>
      <p className="flex flex-wrap items-center gap-2 text-body text-ink">
        <span>{f.people}</span>
        <span className="text-muted">÷</span>
        <span>{f.perHouse}</span>
        <span className="text-muted">=</span>
        <span className="font-semibold">{f.houses}</span>
        <BasisTag basis={f.basis} />
      </p>
      <dl className="grid grid-cols-3 gap-3">
        {GOAL_BREAKDOWN.rates.map((r) => (
          <div key={r.label} className="flex flex-col gap-0.5">
            <dt className="text-small text-muted">{r.label}</dt>
            <dd className="text-h3 text-ink">{r.value}</dd>
          </div>
        ))}
      </dl>
      <p className="text-small text-muted">{GOAL_BREAKDOWN.note}</p>
    </Card>
  );
}

function Scenarios() {
  return (
    <Card id="scenarios" title={SCENARIOS.title} className="split:col-span-2">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-small">
          <thead>
            <tr className="text-muted">
              {SCENARIOS.columns.map((c) => (
                <th key={c} className="pb-2 pr-4 font-normal">
                  {c}
                </th>
              ))}
              <th className="pb-2 font-normal" aria-hidden />
            </tr>
          </thead>
          <tbody>
            {SCENARIOS.rows.map((r) => (
              <tr key={r.name} className="text-ink">
                <td className="py-1.5 pr-4 font-semibold">{r.name}</td>
                <td className="py-1.5 pr-4 tabular-nums">{Math.round(r.share * 100)} %</td>
                <td className="py-1.5 pr-4 tabular-nums">{r.houses}</td>
                <td className="py-1.5 pr-4 tabular-nums">{r.people}</td>
                <td className="py-1.5 pr-4 tabular-nums">{r.month}</td>
                <td className="py-1.5 pr-4 tabular-nums">{r.year}</td>
                <td className="w-[28%] py-1.5">
                  <div className="h-2 rounded-full bg-(--adm-chart-track)">
                    <div className={BAR} style={{ width: `${r.share * 100}%` }} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="flex flex-wrap items-center gap-2 text-small text-muted">
        {SCENARIOS.assumptions.text}
        <BasisTag basis={SCENARIOS.assumptions.basis} />
      </p>
      <p className="rounded-xl bg-(--fill) px-4 py-3 text-body font-semibold text-ink">{SCENARIOS.rule}</p>
      <div>
        <p className="text-small text-muted">{SCENARIOS.openTitle}</p>
        <ul className="mt-1 flex flex-col gap-0.5 text-small text-ink">
          {SCENARIOS.open.map((o) => (
            <li key={o}>· {o}</li>
          ))}
        </ul>
      </div>
    </Card>
  );
}

function Sensitivity() {
  const s = RENT_SENSITIVITY;
  return (
    <Card id="rent" title={s.title}>
      <table className="w-full text-left text-small">
        <thead>
          <tr className="text-muted">
            {s.columns.map((c) => (
              <th key={c} className="pb-2 pr-3 align-bottom font-normal">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {s.rows.map((r) => (
            <tr key={r.rent} className="text-ink tabular-nums">
              <td className="py-1.5 pr-3">{r.rent}</td>
              <td className="py-1.5 pr-3">{r.fee}</td>
              <td className="py-1.5 pr-3">{r.month}</td>
              <td className="py-1.5">{r.year}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <BasisTag basis={s.basis} />
    </Card>
  );
}

function Regions() {
  const max = Math.max(...REGIONS.rows.map((r) => r.share ?? 0));
  return (
    <Card id="regions" title={REGIONS.title}>
      <p className="-mt-2 text-small text-muted">{REGIONS.subtitle}</p>
      <ul className="flex flex-col gap-3">
        {REGIONS.rows.map((r) => (
          <li key={r.name} className="flex flex-col gap-1">
            <div className="flex items-baseline justify-between gap-3 text-body">
              <span className="text-ink">{r.name}</span>
              <span className="text-small tabular-nums text-muted">{r.share === null ? r.people : `${r.share} % · ${r.people}`}</span>
            </div>
            <div className="h-2 rounded-full bg-(--adm-chart-track)">{r.share !== null && <div className={BAR} style={{ width: `${(r.share / max) * 100}%` }} />}</div>
            {r.fit && r.fitText && (
              <span className="text-small text-muted">
                {REGIONS.fitLabel}: <FitMark fit={r.fit} text={r.fitText} />
              </span>
            )}
          </li>
        ))}
      </ul>
      <BasisTag basis={REGIONS.basis} />
    </Card>
  );
}

function Cities() {
  const [sort, setSort] = useState<"region" | "count">("region");
  const flat = CITIES.groups.flatMap((g) => g.cities.map((c) => ({ ...c, region: g.region })));
  const groups = sort === "region" ? CITIES.groups : [{ region: null, cities: flat.toSorted((a, b) => (b.count ?? -1) - (a.count ?? -1)) }];
  const row = (c: (typeof flat)[number]) => (
    <tr key={c.city} className="text-ink">
      <td className="py-1.5 pr-4">{c.city}</td>
      <td className="py-1.5 pr-4 text-muted">{c.country}</td>
      <td className="py-1.5 pr-4 tabular-nums">{c.count === null ? (c.note ?? "–") : num(c.count)}</td>
      <td className="py-1.5">
        <FitMark fit={c.fit} />
      </td>
    </tr>
  );
  return (
    <Card id="cities" title={CITIES.title} className="split:col-span-2">
      <div role="group" aria-label={CITIES.title} className="flex gap-(--adm-cap-gap)">
        {(["region", "count"] as const).map((k) => (
          <button key={k} type="button" aria-pressed={sort === k} data-on={sort === k || undefined} onClick={() => setSort(k)} className="adm-cap">
            {CITIES.sortLabels[k]}
          </button>
        ))}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-left text-small">
          <thead>
            <tr className="text-muted">
              {CITIES.columns.map((c) => (
                <th key={c} className="pb-2 pr-4 font-normal">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          {groups.map((g) => (
            <tbody key={g.region ?? "all"}>
              {g.region && (
                <tr>
                  <th colSpan={4} className="pb-1 pt-3 font-semibold text-ink">
                    {g.region}
                  </th>
                </tr>
              )}
              {g.cities.map((c) => row({ ...c, region: g.region ?? "" } as (typeof flat)[number]))}
            </tbody>
          ))}
        </table>
      </div>
      <BasisTag basis={CITIES.basis} />
      <p className="rounded-xl bg-(--fill) px-4 py-3 text-body text-ink">{CITIES.note}</p>
    </Card>
  );
}

export function AdminMarket() {
  const t = useTranslations("admin.nav");
  return (
    <AdminShell title={t("market")}>
      <div className="grid gap-(--adm-grid-gap) split:grid-cols-2">
        <Stairs />
        <Breakdown />
        <Scenarios />
        <Sensitivity />
        <Regions />
        <Cities />
      </div>
    </AdminShell>
  );
}
