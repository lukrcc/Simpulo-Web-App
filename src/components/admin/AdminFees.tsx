"use client";

// /admin/fees (CLAUDE.md "Admin › Gebühren"): the ground rule big on top, the tables Anbieter | Mitglieder, the fee steps as bars (10/8/5),
// four worked examples, the monthly billing with its open points, the open fee points, the monetisation timeline, the red rule "finding
// people is ALWAYS free" and the transparency note. Every number is read from lib/fees.ts (the same constants the app computes with);
// the German words in config/admin/fees.ts. Display only.
import { ArrowRight, TriangleAlert } from "lucide-react";
import { FEES_PAGE as P } from "@/config/admin/fees";
import { BILLING, DEMAND_FEE_TIERS, DEMAND_FEES, OPEN_FEES, SUPPLY_FEES, SUPPLY_TOOLS_FREE, feeForMonth, feePercentForMonth, type SupplyFee } from "@/lib/fees";
import { AdminShell } from "./AdminShell";

const H = "mb-3 text-small font-semibold uppercase tracking-wide text-(--adm-label)";
const TH = "pb-2 pr-4 text-left text-small font-semibold text-muted";
const TD = "border-t border-ink/8 py-3 pr-4 text-body text-ink";
const OPEN_BOX = "flex flex-wrap items-center gap-2 rounded-xl border border-adm-warning/40 bg-adm-warning/8 px-3 py-2.5";
const OPEN_PILL = "rounded-full bg-adm-warning/16 px-2 py-0.5 text-small font-semibold text-adm-warning";

const pct = (n: number) => `${n.toLocaleString("de-DE")} %`;
const eur = (n: number) => `${Math.round(n).toLocaleString("de-DE")} €`;

/** A provider's "später": forever, a percent, a range – or nothing planned. */
function later(f: SupplyFee): string {
  if (f.planned === null) return "–";
  const v = typeof f.planned === "number" ? pct(f.planned) : `${f.planned.min}–${pct(f.planned.max)}`;
  return f.forever ? `${v} ${P.anbieter.fuerImmer}` : v;
}

/** The fee over a stay of `months` at `monthlyShare` – each month at its step. */
const exampleFee = (monthlyShare: number, months: number) => Array.from({ length: months }, (_, i) => feeForMonth(i + 1, monthlyShare)).reduce((a, b) => a + b, 0);

export function AdminFees() {
  const steps = Array.from({ length: 7 }, (_, i) => i + 1);
  const top = Math.max(...steps.map(feePercentForMonth));
  return (
    <AdminShell title={P.title}>
      <div data-admin-fees className="flex max-w-[1100px] flex-col gap-(--adm-section)">
        <div className="flex flex-col gap-3">
          <p className="text-h2 text-ink">{P.grundregel}</p>
          <p className="w-fit rounded-xl border border-adm-critical/50 bg-adm-critical/10 px-3 py-2 text-body-lg font-semibold text-adm-critical">{P.regelKostenlos}</p>
          <p className="text-small text-muted">{P.quelle}</p>
        </div>

        {/* Anbieter | Mitglieder */}
        <div className="grid gap-(--adm-section) split:grid-cols-2">
          <section aria-label={P.anbieter.titel}>
            <h2 className={H}>{P.anbieter.titel}</h2>
            <table className="w-full">
              <thead>
                <tr>
                  <th className={TH}>{P.anbieter.spalten.wer}</th>
                  <th className={TH}>{P.anbieter.spalten.jetzt}</th>
                  <th className={TH}>{P.anbieter.spalten.spaeter}</th>
                </tr>
              </thead>
              <tbody>
                {(Object.keys(SUPPLY_FEES) as (keyof typeof SUPPLY_FEES)[]).map((k) => {
                  const f: SupplyFee = SUPPLY_FEES[k];
                  return (
                    <tr key={k}>
                      <td className={TD}>{P.anbieter.namen[k]}</td>
                      <td className={`${TD} font-semibold tabular-nums`}>{pct(f.current)}</td>
                      <td className={`${TD} tabular-nums text-muted`}>{later(f)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {SUPPLY_TOOLS_FREE && <p className="mt-2 text-small text-muted">{P.anbieter.werkzeuge}</p>}
          </section>

          <section aria-label={P.mitglieder.titel}>
            <h2 className={H}>{P.mitglieder.titel}</h2>
            <table className="w-full">
              <thead>
                <tr>
                  <th className={TH}>{P.mitglieder.wer}</th>
                  {DEMAND_FEE_TIERS.map((t) => (
                    <th key={t.fromMonth} className={TH}>{P.mitglieder.monat(t.fromMonth, t.toMonth)}</th>
                  ))}
                  <th className={TH}>{P.mitglieder.verdienst}</th>
                </tr>
              </thead>
              <tbody>
                {(Object.keys(DEMAND_FEES) as (keyof typeof DEMAND_FEES)[]).map((k) => (
                  <tr key={k}>
                    <td className={TD}>{P.mitglieder.namen[k]}</td>
                    {DEMAND_FEES[k].tiers.map((t) => (
                      <td key={t.fromMonth} className={`${TD} font-semibold tabular-nums`}>{pct(t.percent)}</td>
                    ))}
                    <td className={`${TD} tabular-nums`}>{DEMAND_FEES[k].onEarningsPercent > 0 ? pct(DEMAND_FEES[k].onEarningsPercent) : "–"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-small text-muted">{P.mitglieder.hinweis}</p>
          </section>
        </div>

        {/* Staffel as bars, and the four worked examples */}
        <div className="grid gap-(--adm-section) split:grid-cols-2">
          <section aria-label={P.staffel.titel}>
            <h2 className={H}>{P.staffel.titel}</h2>
            <ol className="flex h-40 items-end gap-2">
              {steps.map((m) => {
                const p = feePercentForMonth(m);
                return (
                  <li key={m} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                    <span className="text-small font-semibold tabular-nums text-ink">{pct(p)}</span>
                    <span className="w-full rounded-t-md border border-(--adm-page-color) bg-(--adm-page-color)/25" style={{ height: `${(p / top) * 100}%` }} />
                    <span className="text-small text-muted">{P.staffel.monat(m)}{m === steps.length ? "+" : ""}</span>
                  </li>
                );
              })}
            </ol>
          </section>

          <section aria-label={P.beispiele.titel}>
            <h2 className={H}>{P.beispiele.titel}</h2>
            <table className="w-full">
              <thead>
                <tr>
                  <th className={TH}>{P.beispiele.spalten.was}</th>
                  <th className={`${TH} text-right`}>{P.beispiele.spalten.miete}</th>
                  <th className={`${TH} text-right`}>{P.beispiele.spalten.dauer}</th>
                  <th className={`${TH} text-right`}>{P.beispiele.spalten.fee}</th>
                </tr>
              </thead>
              <tbody>
                {P.beispiele.liste.map((b) => (
                  <tr key={b.name}>
                    <td className={TD}>{b.name}</td>
                    <td className={`${TD} text-right tabular-nums`}>{eur(b.monthlyShare)}</td>
                    <td className={`${TD} text-right tabular-nums`}>{P.beispiele.monate(b.months)}</td>
                    <td className={`${TD} text-right font-semibold tabular-nums`}>{eur(exampleFee(b.monthlyShare, b.months))}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>

        {/* Monthly billing + its open points; the open fee points */}
        <div className="grid gap-(--adm-section) split:grid-cols-2">
          <section aria-label={P.abrechnung.titel}>
            <h2 className={H}>{P.abrechnung.titel}</h2>
            <p className="mb-3 text-body text-ink">{P.abrechnung.regel}</p>
            <ul className="flex flex-col gap-2">
              {(Object.keys(BILLING.open) as (keyof typeof BILLING.open)[]).map((k) => (
                <li key={k} className={OPEN_BOX}>
                  <span className={OPEN_PILL}>{BILLING.open[k].status}</span>
                  <span className="text-body font-semibold text-ink">{P.abrechnung.punkte[k]}</span>
                  <span className="text-small text-muted">{BILLING.open[k].proposal}</span>
                </li>
              ))}
            </ul>
          </section>
          <section aria-label={P.offen.titel}>
            <h2 className={H}>{P.offen.titel}</h2>
            <ul className="flex flex-col gap-2">
              {(Object.keys(OPEN_FEES) as (keyof typeof OPEN_FEES)[]).map((k) => (
                <li key={k} className={OPEN_BOX}>
                  <span className={OPEN_PILL}>{OPEN_FEES[k].status}</span>
                  <span className="text-body font-semibold text-ink">{P.offen.namen[k]}</span>
                  <span className="text-small text-muted">{OPEN_FEES[k].options.join(" · ")}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>

        {/* Monetisation timeline */}
        <section aria-label={P.zeitleiste.titel}>
          <h2 className={H}>{P.zeitleiste.titel}</h2>
          <ol className="flex flex-col gap-2 split:flex-row split:items-stretch">
            {P.zeitleiste.schritte.map((s, i) => (
              <li key={s.text} className="flex items-center gap-2 split:flex-1">
                <span className={`flex min-w-0 flex-1 flex-col gap-0.5 rounded-xl px-3 py-2.5 split:h-full ${i === 0 ? "border border-(--adm-page-color)/40 bg-(--adm-page-color)/8" : s.warnung ? "border border-adm-warning/40 bg-adm-warning/8" : "border border-ink/10"}`}>
                  <span className="text-small font-semibold text-muted">{s.phase}</span>
                  <span className="flex items-center gap-1.5 text-body font-semibold text-ink">
                    {s.text}
                    {s.warnung && <TriangleAlert aria-hidden className="size-4 text-adm-warning" />}
                  </span>
                  {s.warnung && <span className="text-small text-muted">{P.zeitleiste.warnungText}</span>}
                </span>
                {i < P.zeitleiste.schritte.length - 1 && <ArrowRight aria-hidden className="hidden size-4 shrink-0 text-muted split:block" />}
              </li>
            ))}
          </ol>
        </section>

        {/* Transparency */}
        <section aria-label={P.transparenz.titel}>
          <h2 className={H}>{P.transparenz.titel}</h2>
          <ul className="flex flex-col border-t border-ink/8">
            {P.transparenz.punkte.map((t) => (
              <li key={t} className="border-b border-ink/8 py-2.5 text-body text-ink">
                {t}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </AdminShell>
  );
}
