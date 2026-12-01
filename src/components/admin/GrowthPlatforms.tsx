"use client";

// Wachstum › Plattformen (CLAUDE.md "Wachstum › Plattformen"): the strategy "iOS as a native app, Android and desktop through the web app",
// measured anonymously (own counting, no Google Analytics) – the share of visits per platform, the funnel per platform with its drop-off,
// Android's install rate and push permission, iOS's install hint taken, and the card "Signal Android-App" with editable thresholds.
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { ANDROID_SIGNAL } from "@/config/admin/platforms";
import { useAdminActions } from "@/lib/admin/actions";
import { androidAppSignal, platformStats } from "@/lib/admin/metrics";
import { useAdminFocus, useAdminPeriod } from "@/lib/admin/period";
import { useAdminInputs } from "@/lib/admin/useAdminInputs";
import { rangesFor } from "@/lib/admin/metrics";
import { dec, num, share } from "@/lib/i18n/adminFormat";
import { useStore } from "@/lib/store";
import { inputStyles } from "@/components/ui/Input";
import { cn } from "@/lib/utils";

/** The page's platform numbers for the chosen period (and the signal) – shared by the capsule and Wachstum's overview card. */
export function usePlatformStats() {
  const { events } = useStore();
  const { today, admin } = useAdminInputs();
  const [period] = useAdminPeriod();
  const focus = useAdminFocus(today);
  const focusDay = focus?.from ?? null;
  return useMemo(() => {
    const within = focusDay ? rangesFor("day", focusDay, focusDay, today) : undefined;
    const stats = platformStats(events, period, today, within);
    const thresholds = admin.platformSignal ?? ANDROID_SIGNAL;
    return { stats, thresholds, signal: androidAppSignal(stats, thresholds.minSharePercent / 100, thresholds.factor) };
  }, [events, period, today, focusDay, admin.platformSignal]);
}

function Bar({ ratio, strong = false }: { ratio: number; strong?: boolean }) {
  return (
    <span aria-hidden className="relative block h-4 rounded-[4px] bg-adm-chart-track">
      <span className="absolute inset-y-0 left-0 rounded-[4px] border-[1.5px] border-adm-chart-primary" style={{ width: `${Math.min(1, Math.max(0, ratio)) * 100}%`, background: strong ? "var(--adm-chart-primary)" : "var(--adm-chart-fill)" }} />
    </span>
  );
}

function Threshold({ value, label, onSave, step = 1 }: { value: number; label: string; onSave: (v: number) => void; step?: number }) {
  const [text, setText] = useState(String(value));
  const [seen, setSeen] = useState(value);
  if (seen !== value) {
    setSeen(value);
    setText(String(value));
  }
  return (
    <input
      inputMode="decimal"
      value={text}
      aria-label={label}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => {
        const v = Math.round(Number(text.replace(",", ".")) / step) * step;
        if (Number.isFinite(v) && v > 0 && v !== value) onSave(Number(v.toFixed(2)));
        else setText(String(value));
      }}
      className={cn(inputStyles, "h-8! min-h-0! w-16! px-2 text-right text-small tabular-nums")}
    />
  );
}

export function GrowthPlatforms() {
  const t = useTranslations("admin.growthArea.platforms");
  const actions = useAdminActions();
  const { stats, thresholds, signal } = usePlatformStats();
  const head = "text-small font-semibold text-(--adm-label)";
  const maxFunnel = Math.max(1, ...stats.rows.map((r) => r.visits));
  return (
    <div data-growth-platforms className="flex flex-col gap-(--adm-section)">
      <div className="grid gap-(--adm-section) split:grid-cols-2">
        <section className="flex flex-col gap-3">
          <h2 className={head}>{t("share")}</h2>
          <ul className="flex flex-col gap-2">
            {stats.rows.map((r) => (
              <li key={r.platform} data-platform={r.platform} className="grid grid-cols-[minmax(0,10rem)_minmax(0,1fr)_3.5rem] items-center gap-3">
                <span className="truncate text-body text-ink">{t(`names.${r.platform}`)}</span>
                <Bar ratio={r.share} />
                <span className="text-right text-small tabular-nums text-ink">{share(r.share)}</span>
              </li>
            ))}
          </ul>
          <p className="text-small text-muted">{t("shareNote")}</p>
        </section>
        <section className="flex flex-col gap-3">
          <h2 className={head}>{t("signal.title")}</h2>
          <div data-android-signal={signal.check ? "check" : "no"} className="flex flex-col gap-3 rounded-xl bg-(--adm-block) p-5">
            <p className="text-h2 text-ink">{signal.check ? t("signal.check") : t("signal.notNeeded")}</p>
            <p className="flex items-baseline justify-between gap-3 text-body">
              <span className="text-muted">{t("signal.androidShare")}</span>
              <span className="font-semibold tabular-nums text-ink">{share(stats.android.share)}</span>
            </p>
            <p className="flex items-baseline justify-between gap-3 text-body">
              <span className="text-muted">{t("signal.ratio")}</span>
              <span className="font-semibold tabular-nums text-ink">{signal.ratio === null ? "–" : `${dec(Math.round(signal.ratio * 100) / 100)} ×`}</span>
            </p>
            <div className="flex flex-col gap-1.5 border-t border-ink/8 pt-3">
              <p className="flex items-center justify-between gap-3 text-body">
                <span className="text-muted">{t("signal.minShare")}</span>
                <span className="flex items-center gap-1.5 text-small text-muted">
                  <Threshold value={thresholds.minSharePercent} label={t("signal.minShare")} onSave={(v) => actions.setPlatformSignal({ ...thresholds, minSharePercent: Math.min(100, Math.round(v)) })} />%
                </span>
              </p>
              <p className="flex items-center justify-between gap-3 text-body">
                <span className="text-muted">{t("signal.minRatio")}</span>
                <span className="flex items-center gap-1.5 text-small text-muted">
                  <Threshold value={thresholds.factor} step={0.1} label={t("signal.minRatio")} onSave={(v) => actions.setPlatformSignal({ ...thresholds, factor: v })} />×
                </span>
              </p>
            </div>
            <p className="text-small text-muted">{t("signal.rule")}</p>
          </div>
        </section>
      </div>
      <section className="flex flex-col gap-3">
        <h2 className={head}>{t("funnel.title")}</h2>
        <div className="grid grid-cols-[minmax(0,10rem)_repeat(3,minmax(0,1fr))_5rem] items-center gap-x-4 gap-y-2 text-small">
          <span />
          <span className="text-(--adm-label)">{t("funnel.visits")}</span>
          <span className="text-(--adm-label)">{t("funnel.requests")}</span>
          <span className="text-(--adm-label)">{t("funnel.paid")}</span>
          <span className="text-right text-(--adm-label)">{t("funnel.drop")}</span>
          {stats.rows.map((r) => (
            <FunnelRow key={r.platform} name={t(`names.${r.platform}`)} visits={r.visits} requests={r.requests} paid={r.paid} drop={r.drop} max={maxFunnel} />
          ))}
        </div>
      </section>
      <div className="grid gap-(--adm-section) split:grid-cols-2">
        <section className="flex flex-col gap-2">
          <h2 className={head}>{t("android.title")}</h2>
          <Pair label={t("android.install")} value={share(stats.androidInstallRate)} />
          <Pair label={t("android.push")} value={share(stats.androidPushRate)} />
        </section>
        <section className="flex flex-col gap-2">
          <h2 className={head}>{t("ios.title")}</h2>
          <Pair label={t("ios.hint")} value={share(stats.iosHint.rate)} />
          <Pair label={t("ios.counts")} value={t("ios.countsValue", { taken: num(stats.iosHint.taken), shown: num(stats.iosHint.shown) })} />
        </section>
      </div>
    </div>
  );
}

function Pair({ label, value }: { label: string; value: string }) {
  return (
    <p className="flex items-baseline justify-between gap-3 border-t border-ink/8 py-2 text-body">
      <span className="text-muted">{label}</span>
      <span className="font-semibold tabular-nums text-ink">{value}</span>
    </p>
  );
}

function FunnelRow({ name, visits, requests, paid, drop, max }: { name: string; visits: number; requests: number; paid: number; drop: number | null; max: number }) {
  const cell = (n: number, of: number | null) => (
    <span className="flex flex-col gap-1">
      <Bar ratio={n / max} />
      <span className="tabular-nums text-ink">
        {num(n)}
        {of !== null && <span className="ml-1 text-muted">· {share(of ? n / of : null)}</span>}
      </span>
    </span>
  );
  return (
    <>
      <span className="truncate text-body text-ink">{name}</span>
      {cell(visits, null)}
      {cell(requests, visits)}
      {cell(paid, requests)}
      <span className="text-right tabular-nums text-ink">{share(drop)}</span>
    </>
  );
}
