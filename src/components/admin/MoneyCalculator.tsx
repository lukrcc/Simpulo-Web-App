"use client";

// Admin › Geld › Rechner (CLAUDE.md "Geld › Rechner"): left the assumptions (steppers "− x +", remembered per admin), right the results,
// computed live; below the fill-rate scenarios and the real values of today with "Echte Werte übernehmen". A simulation – no targets, no
// progress against money, nothing saved as a goal.
import { Minus, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { CALCULATOR_FIELDS, FILL_SCENARIOS, PAYMENT_FEE_BEARERS, type CalculatorField, type PaymentFeeBearer } from "@/config/admin/calculator";
import { clampField, housesNeeded, simulate, useCalculator } from "@/lib/admin/calculator";
import { calculatorRealValues } from "@/lib/admin/metrics";
import { useAdminInputs } from "@/lib/admin/useAdminInputs";
import { dec, eur, num } from "@/lib/i18n/adminFormat";
import { cn } from "@/lib/utils";
import { AdminButton } from "./AdminButton";
import { AdminSubTabs } from "./AdminLayout";

const show = (f: CalculatorField, v: number) => (f.unit === "eur" ? eur(v) : f.unit === "percent" ? `${f.step < 1 ? dec(v) : num(v)} %` : num(v));

function Stepper({ field, value, onChange, label }: { field: CalculatorField; value: number; onChange: (v: number) => void; label: string }) {
  const t = useTranslations("admin.money.calculator");
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <span className="text-body text-ink">{label}</span>
      <span className="flex shrink-0 items-center gap-2">
        <button type="button" aria-label={`${label}: ${t("less")}`} onClick={() => onChange(clampField(field.key, value - field.step))} disabled={value <= field.min} className="adm-press grid size-8 place-items-center rounded-full bg-ink/6 text-ink hover:bg-ink/10 disabled:opacity-35">
          <Minus aria-hidden className="size-4" strokeWidth={1.75} />
        </button>
        <output aria-live="polite" className="min-w-24 text-center text-body font-semibold tabular-nums text-ink">{show(field, value)}</output>
        <button type="button" aria-label={`${label}: ${t("more")}`} onClick={() => onChange(clampField(field.key, value + field.step))} disabled={value >= field.max} className="adm-press grid size-8 place-items-center rounded-full bg-ink/6 text-ink hover:bg-ink/10 disabled:opacity-35">
          <Plus aria-hidden className="size-4" strokeWidth={1.75} />
        </button>
      </span>
    </div>
  );
}

function Row({ label, value, muted, note, strong }: { label: string; value: string; muted?: boolean; note?: string; strong?: boolean }) {
  return (
    <div className={cn("flex items-baseline justify-between gap-4 border-t border-ink/8 py-2.5", muted && "text-muted")}>
      <span className={cn("text-body", muted ? "text-muted" : "text-ink")}>
        {label}
        {note && <span className="ml-2 text-small text-muted">{note}</span>}
      </span>
      <span className={cn("text-body tabular-nums", muted ? "text-muted" : "text-ink", strong && "font-semibold")}>{value}</span>
    </div>
  );
}

export function MoneyCalculator() {
  const t = useTranslations("admin.money.calculator");
  const [v, set] = useCalculator();
  const r = simulate(v);
  const inputs = useAdminInputs();
  const real = useMemo(() => calculatorRealValues(inputs), [inputs]);
  const scenarios = FILL_SCENARIOS.map((rate) => ({ rate, needed: housesNeeded(v.fullHouses, rate) }));
  const max = Math.max(1, ...scenarios.map((s) => s.needed));
  const realList = [
    { key: "fillRate", value: real.fillRate === null ? null : `${num(Math.round(real.fillRate * 100))} %` },
    { key: "price", value: real.price === null ? null : eur(Math.round(real.price)) },
    { key: "people", value: real.people === null ? null : dec(Math.round(real.people * 10) / 10) },
    { key: "fullLastMonth", value: real.fullLastMonth === null ? null : num(real.fullLastMonth) },
  ] as const;
  const adopt = () =>
    set({
      ...(real.fillRate !== null ? { fillRate: clampField("fillRate", real.fillRate * 100) } : {}),
      ...(real.price !== null ? { price: clampField("price", real.price) } : {}),
      ...(real.people !== null ? { people: clampField("people", real.people) } : {}),
      ...(real.fullLastMonth !== null ? { fullHouses: clampField("fullHouses", real.fullLastMonth) } : {}),
    });
  return (
    <section data-money-calculator aria-label={t("title")} className="flex flex-col gap-(--adm-section)">
      <div className="grid gap-(--adm-section) lg:grid-cols-2">
        <div>
          <h2 className="text-small font-semibold text-(--adm-label)">{t("assumptions")}</h2>
          <div className="mt-2 flex flex-col">
            {CALCULATOR_FIELDS.map((f) => (
              <Stepper key={f.key} field={f} value={v[f.key]} label={t(`fields.${f.key}`)} onChange={(x) => set({ [f.key]: x })} />
            ))}
            <div className="flex items-center justify-between gap-4 py-2.5">
              <span className="text-body text-ink">{t("bearer")}</span>
              <AdminSubTabs label={t("bearer")} value={v.bearer} onChange={(b: PaymentFeeBearer) => set({ bearer: b })} tabs={PAYMENT_FEE_BEARERS.map((b) => ({ value: b, label: t(`bearers.${b}`) }))} />
            </div>
          </div>
        </div>
        <div>
          <h2 className="text-small font-semibold text-(--adm-label)">{t("result")}</h2>
          <p className="mt-2 text-small text-muted">{t("needed")}</p>
          <p data-calc-needed className="adm-card-big text-ink"><span className="adm-tile-value tabular-nums">{num(r.needed)}</span></p>
          <p className="text-small text-muted">{t("neededLine", { full: num(v.fullHouses), rate: num(v.fillRate) })}</p>
          <div className="mt-4 flex flex-col">
            <Row label={t("rows.volume")} value={eur(Math.round(r.volume))} />
            <Row label={t("rows.revenue")} value={eur(Math.round(r.revenue))} />
            <Row label={t("rows.paymentFees")} value={eur(Math.round(r.paymentFees))} muted={v.bearer === "guest"} note={v.bearer === "guest" ? t("guestCarries") : undefined} />
            <Row label={t("rows.costs")} value={eur(v.costs)} />
            <Row label={t("rows.beforeTax")} value={eur(Math.round(r.beforeTax))} strong />
            <Row label={t("rows.perYear")} value={eur(Math.round(r.perYear))} strong />
          </div>
          <p className="mt-2 text-small text-muted">{t("simulation")}</p>
        </div>
      </div>
      <div>
        <h2 className="text-small font-semibold text-(--adm-label)">{t("scenarios")}</h2>
        <ul className="mt-3 flex flex-col gap-2">
          {scenarios.map((s) => {
            const on = s.rate === v.fillRate;
            return (
              <li key={s.rate} data-scenario={s.rate} data-on={on || undefined} className="grid grid-cols-[minmax(0,7rem)_1fr_minmax(0,9rem)] items-center gap-3">
                <span className={cn("text-small tabular-nums", on ? "font-semibold text-ink" : "text-muted")}>{t("scenarioRate", { rate: num(s.rate) })}</span>
                <span className="h-5 rounded-sm bg-(--adm-chart-track)">
                  <span className="block h-full rounded-sm border-[1.5px] border-(--adm-chart-primary)" style={{ width: `${Math.max(2, (s.needed / max) * 100)}%`, background: on ? "var(--adm-chart-primary)" : "var(--adm-chart-fill)" }} />
                </span>
                <span className={cn("text-small tabular-nums", on ? "font-semibold text-ink" : "text-muted")}>{t("scenarioNeeded", { count: s.needed })}</span>
              </li>
            );
          })}
        </ul>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 border-t border-ink/8 pt-4">
        <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
          <span className="text-small font-semibold text-(--adm-label)">{t("real")}</span>
          {realList.map((x) => (
            <span key={x.key} className="text-small text-muted">
              {t(`realValues.${x.key}`)} <span className="font-semibold tabular-nums text-ink">{x.value ?? "–"}</span>
            </span>
          ))}
        </div>
        <AdminButton onClick={adopt}>{t("adopt")}</AdminButton>
      </div>
    </section>
  );
}
