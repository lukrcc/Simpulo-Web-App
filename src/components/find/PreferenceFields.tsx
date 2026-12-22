"use client";

// The preference fields of Find people and Start a House (CLAUDE.md "Find people – Budget, Sprache, Zeitzone, Women only"): ONE set of
// components for both flows – the monthly budget (a two-thumb slider + "Flexible"), the languages (capsules, "+ Add"), "Women only House"
// (a switch – only for people whose profile says woman), the work hours (Remote workers) and the sports (Active). Full width on phones.
import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { PanelCapsule } from "@/components/ui/PanelCapsule";
import { Switch } from "@/components/ui/Switch";
import { useFormatMoney } from "@/lib/formatMoney";
import { COMMON_LANGUAGES, MONTHLY_BUDGET, MORE_LANGUAGES, SPORTS, WORK_HOURS, type MonthlyBudget, type Sport, type WorkHours } from "@/lib/findPrefs";
import { cn } from "@/lib/utils";

const B = MONTHLY_BUDGET;

/** The budget a person a month: two thumbs €300 – €2,000+ in €50 steps, and "Flexible" (value null). */
export function BudgetField({ value, onChange, shortStay = false, stay, prices, histogramMin = Infinity }: { value: MonthlyBudget | null; onChange: (v: MonthlyBudget | null) => void; /** A stay under a month: the note that it's worked out from the monthly value */ shortStay?: boolean; /** Find people: every House's all-in price a person a month in EUR (priceForMember) – the histogram over the slider; shown only from `histogramMin` values */ prices?: readonly number[]; histogramMin?: number; /** The stay picked (Find people): live under the slider "≈ €1,200–1,600 for 2 months" – under a month pro rata */ stay?: { months: number; length: string } }) {
  const t = useTranslations("findPrefs.budget");
  // Budgets are kept in EUR, shown in the viewer's one currency (CLAUDE.md "Einheitliche Währung pro Nutzer"): "≈" once, before the line.
  const fm = useFormatMoney();
  const approx = fm.converts("EUR") ? "≈ " : "";
  const price = (n: number, from: "EUR") => fm.money(n, from).replace(/^≈ /, "");
  // The thumbs show the last range even while "Flexible" is on, so switching back keeps it.
  const [range, setRange] = useState<{ lo: number; hi: number }>(() => ({ lo: value?.min ?? 500, hi: value?.max ?? 1500 }));
  const flexible = value === null;
  const set = (lo: number, hi: number) => {
    setRange({ lo, hi });
    onChange({ min: lo, max: hi >= B.max ? null : hi });
  };
  const pct = (n: number) => ((n - B.min) / (B.max - B.min)) * 100;
  const text = flexible ? t("flexible") : approx + (range.hi >= B.max ? t("from", { price: price(range.lo, "EUR") }) : t("range", { from: price(range.lo, "EUR"), to: price(range.hi, "EUR") }));
  return (
    <div className="flex w-full flex-col gap-4">
      <p className="text-center text-h2 tabular-nums text-ink">{text}</p>
      {prices && prices.length >= histogramMin && <BudgetHistogram prices={prices} lo={range.lo} hi={range.hi} dim={flexible} />}
      <div className={cn("range-dual", flexible && "opacity-40")}>
        <span aria-hidden className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-ink/12" />
        <span aria-hidden className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-ink" style={{ left: `${pct(range.lo)}%`, right: `${100 - pct(range.hi)}%` }} />
        <input type="range" aria-label={t("min")} min={B.min} max={B.max} step={B.step} value={range.lo} onChange={(e) => set(Math.min(Number(e.target.value), range.hi - B.step), range.hi)} />
        <input type="range" aria-label={t("max")} min={B.min} max={B.max} step={B.step} value={range.hi} onChange={(e) => set(range.lo, Math.max(Number(e.target.value), range.lo + B.step))} />
      </div>
      <div className="flex justify-between text-small text-muted tabular-nums">
        <span>{price(B.min, "EUR")}</span>
        <span>{t("top", { price: price(B.max, "EUR") })}</span>
      </div>
      <div className="flex justify-center">
        <PanelCapsule on={flexible} onClick={() => (flexible ? onChange({ min: range.lo, max: range.hi >= B.max ? null : range.hi }) : onChange(null))}>
          {t("flexible")}
        </PanelCapsule>
      </div>
      {stay && !flexible && (
        <p data-budget-total className="text-center text-body tabular-nums text-ink">
          {range.hi >= B.max ? t("totalFrom", { from: price(Math.round((range.lo * stay.months) / 10) * 10, "EUR"), length: stay.length }) : t("total", { from: price(Math.round((range.lo * stay.months) / 10) * 10, "EUR"), to: price(Math.round((range.hi * stay.months) / 10) * 10, "EUR"), length: stay.length })}
        </p>
      )}
      {shortStay && <p className="text-center text-small text-muted">{t("shortNote")}</p>}
    </div>
  );
}

/** The histogram over the budget slider (CLAUDE.md "Find people – Ergebnis und Budget"): one bar per €50 step, its height the Houses at that
 *  all-in price a person a month (above the top in the last bar); the bars inside the picked range in the text colour, the rest dimmed. */
function BudgetHistogram({ prices, lo, hi, dim }: { prices: readonly number[]; lo: number; hi: number; dim: boolean }) {
  const buckets = Array.from({ length: Math.round((B.max - B.min) / B.step) + 1 }, () => 0);
  for (const p of prices) buckets[Math.min(buckets.length - 1, Math.max(0, Math.floor((p - B.min) / B.step)))] += 1;
  const top = Math.max(1, ...buckets);
  return (
    <div aria-hidden data-budget-histogram className="flex h-14 items-end gap-[2px] px-[10px]">
      {buckets.map((n, i) => {
        const at = B.min + i * B.step;
        const inside = !dim && at >= lo && (hi >= B.max ? true : at <= hi);
        return <span key={i} className={cn("min-w-0 flex-1 rounded-t-[2px] transition-colors duration-150", inside ? "bg-ink" : "bg-ink/18")} style={{ height: n ? `${Math.max(6, (n / top) * 100)}%` : "2px" }} />;
      })}
    </div>
  );
}

/** Languages as capsules (several) – they stay visible (the common ones and every picked one); "+ Add language" opens a small search list
 *  (CLAUDE.md "Find people – Flow überarbeitet"). */
export function LanguagesField({ value, onChange }: { value: readonly string[]; onChange: (v: string[]) => void }) {
  const t = useTranslations("findPrefs");
  const [adding, setAdding] = useState(false);
  const [query, setQuery] = useState("");
  const shown = [...new Set([...COMMON_LANGUAGES, ...value])];
  const toggle = (l: string) => onChange(value.includes(l) ? value.filter((x) => x !== l) : [...value, l]);
  const q = query.trim().toLowerCase();
  const hits = [...COMMON_LANGUAGES, ...MORE_LANGUAGES].filter((l) => !shown.includes(l) && (!q || l.toLowerCase().includes(q))).slice(0, 6);
  return (
    <div className="flex flex-col gap-2">
      <span className="text-small text-muted">{t("languages")}</span>
      <div className="flex flex-wrap gap-2">
        {shown.map((l) => (
          <PanelCapsule key={l} on={value.includes(l)} onClick={() => toggle(l)} aria-pressed={value.includes(l)}>
            {l}
          </PanelCapsule>
        ))}
        {!adding && (
          <PanelCapsule onClick={() => setAdding(true)}>
            <Plus aria-hidden className="size-4" />
            {t("addLanguage")}
          </PanelCapsule>
        )}
      </div>
      {adding && (
        <div data-language-search className="flex w-full max-w-[22rem] flex-col gap-1 rounded-2xl bg-(--surface) p-1.5 shadow-(--shadow-card)">
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") setAdding(false);
              if (e.key === "Enter" && hits[0]) {
                e.preventDefault();
                toggle(hits[0]);
                setQuery("");
                setAdding(false);
              }
            }}
            placeholder={t("searchLanguage")}
            aria-label={t("searchLanguage")}
            className="h-10 rounded-xl bg-(--fill) px-3 text-body text-ink outline-none placeholder:text-muted"
          />
          {hits.length === 0 ? (
            <p className="px-3 py-2 text-small text-muted">{t("noLanguage", { query: query.trim() })}</p>
          ) : (
            hits.map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => {
                  toggle(l);
                  setQuery("");
                  setAdding(false);
                }}
                className="flex h-10 items-center rounded-xl px-3 text-left text-body text-ink hover:bg-ink/5"
              >
                {l}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

/** "Women only House" – the caller shows it only when the profile says woman. */
export function WomenOnlyField({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  const t = useTranslations("findPrefs");
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="flex flex-col">
        <span className="text-body text-ink">{t("womenOnly")}</span>
        <span className="text-small text-muted">{t("womenOnlySub")}</span>
      </span>
      <Switch on={value} label={t("womenOnly")} onChange={onChange} noTooltip />
    </div>
  );
}

/** Remote workers: when they work, in their own time zone (shown, taken from the browser). */
export function WorkHoursField({ value, onChange, timeZone }: { value: readonly WorkHours[]; onChange: (v: WorkHours[]) => void; timeZone: string }) {
  const t = useTranslations("findPrefs");
  return (
    <div className="flex flex-col gap-2">
      <span className="text-small text-muted">{timeZone ? t("workHoursIn", { zone: timeZone.replace(/_/g, " ") }) : t("workHours")}</span>
      <div className="flex flex-wrap gap-2">
        {WORK_HOURS.map((h) => (
          <PanelCapsule key={h} on={value.includes(h)} aria-pressed={value.includes(h)} onClick={() => onChange(value.includes(h) ? value.filter((x) => x !== h) : [...value, h])}>
            {t(`hours.${h}`)}
          </PanelCapsule>
        ))}
      </div>
    </div>
  );
}

/** Active: the sports (several). */
export function SportsField({ value, onChange }: { value: readonly Sport[]; onChange: (v: Sport[]) => void }) {
  const t = useTranslations("findPrefs.sports");
  return (
    <div className="flex flex-wrap justify-center gap-2">
      {SPORTS.map((s) => (
        <PanelCapsule key={s} on={value.includes(s)} aria-pressed={value.includes(s)} onClick={() => onChange(value.includes(s) ? value.filter((x) => x !== s) : [...value, s])}>
          {t(s)}
        </PanelCapsule>
      ))}
    </div>
  );
}
