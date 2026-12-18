"use client";

// The preference fields of Find people and Start a House (CLAUDE.md "Find people – Budget, Sprache, Zeitzone, Women only"): ONE set of
// components for both flows – the monthly budget (a two-thumb slider + "Flexible"), the languages (capsules, "+ Add"), "Women only House"
// (a switch – only for people whose profile says woman), the work hours (Remote workers) and the sports (Active). Full width on phones.
import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { PanelCapsule } from "@/components/ui/PanelCapsule";
import { Switch } from "@/components/ui/Switch";
import { usePlacePrice } from "@/components/places/PlaceCard";
import { COMMON_LANGUAGES, MONTHLY_BUDGET, MORE_LANGUAGES, SPORTS, WORK_HOURS, type MonthlyBudget, type Sport, type WorkHours } from "@/lib/findPrefs";
import { cn } from "@/lib/utils";

const B = MONTHLY_BUDGET;

/** The budget a person a month: two thumbs €300 – €2,000+ in €50 steps, and "Flexible" (value null). */
export function BudgetField({ value, onChange, shortStay = false }: { value: MonthlyBudget | null; onChange: (v: MonthlyBudget | null) => void; /** A stay under a month: the note that it's worked out from the monthly value */ shortStay?: boolean }) {
  const t = useTranslations("findPrefs.budget");
  const price = usePlacePrice();
  // The thumbs show the last range even while "Flexible" is on, so switching back keeps it.
  const [range, setRange] = useState<{ lo: number; hi: number }>(() => ({ lo: value?.min ?? 500, hi: value?.max ?? 1500 }));
  const flexible = value === null;
  const set = (lo: number, hi: number) => {
    setRange({ lo, hi });
    onChange({ min: lo, max: hi >= B.max ? null : hi });
  };
  const pct = (n: number) => ((n - B.min) / (B.max - B.min)) * 100;
  const text = flexible ? t("flexible") : range.hi >= B.max ? t("from", { price: price(range.lo, "EUR") }) : t("range", { from: price(range.lo, "EUR"), to: price(range.hi, "EUR") });
  return (
    <div className="flex w-full flex-col gap-4">
      <p className="text-center text-h2 tabular-nums text-ink">{text}</p>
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
      {shortStay && <p className="text-center text-small text-muted">{t("shortNote")}</p>}
    </div>
  );
}

/** Languages as capsules (several), the common ones first; "+ Add" shows the rest. */
export function LanguagesField({ value, onChange }: { value: readonly string[]; onChange: (v: string[]) => void }) {
  const t = useTranslations("findPrefs");
  const [more, setMore] = useState(false);
  const shown = [...COMMON_LANGUAGES, ...value.filter((l) => !(COMMON_LANGUAGES as readonly string[]).includes(l)), ...(more ? MORE_LANGUAGES.filter((l) => !value.includes(l)) : [])];
  const toggle = (l: string) => onChange(value.includes(l) ? value.filter((x) => x !== l) : [...value, l]);
  return (
    <div className="flex flex-col gap-2">
      <span className="text-small text-muted">{t("languages")}</span>
      <div className="flex flex-wrap gap-2">
        {[...new Set(shown)].map((l) => (
          <PanelCapsule key={l} on={value.includes(l)} onClick={() => toggle(l)} aria-pressed={value.includes(l)}>
            {l}
          </PanelCapsule>
        ))}
        {!more && (
          <PanelCapsule onClick={() => setMore(true)}>
            <Plus aria-hidden className="size-4" />
            {t("addLanguage")}
          </PanelCapsule>
        )}
      </div>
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
