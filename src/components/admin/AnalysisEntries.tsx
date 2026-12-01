"use client";

// Admin › Analyse › Einstiege (CLAUDE.md "Einstiege in Open a House"): which entry into Open a House brings Houses – bars of the Houses
// per entry, under them the table (opened · Houses · share). Follows the admin's period. Numbers: lib/admin/entries.ts.
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { ENTRY_LETTER } from "@/config/open-house-entries";
import { entryRows } from "@/lib/admin/entries";
import { periodRanges } from "@/lib/admin/metrics";
import { useAdminFocus, useAdminPeriod } from "@/lib/admin/period";
import { useAdminInputs } from "@/lib/admin/useAdminInputs";
import { num, share } from "@/lib/i18n/adminFormat";
import { useStore } from "@/lib/store";
import { BarList } from "./AdminCharts";

export function useEntries() {
  const inputs = useAdminInputs();
  const { events } = useStore();
  const [period] = useAdminPeriod();
  const focus = useAdminFocus(inputs.today);
  return useMemo(() => {
    const range = focus ? { from: focus.from, to: focus.from } : periodRanges(inputs.today, period).current;
    return entryRows(events, range);
  }, [inputs, events, period, focus]);
}

export function EntriesView() {
  const t = useTranslations("admin.analysis.entries");
  const rows = useEntries();
  const label = (entry: (typeof rows)[number]["entry"]) => `${ENTRY_LETTER[entry]} · ${t(`names.${entry}`)}`;
  if (rows.every((r) => r.opened === 0)) return <p className="text-body text-muted">{t("empty")}</p>;
  return (
    <div className="grid gap-(--adm-grid-gap) split:grid-cols-2">
      <section className="adm-tile flex min-w-0 flex-col gap-3 rounded-2xl p-5">
        <h3 className="adm-page-title text-body font-semibold" data-tooltip-info={t("info")}>
          {t("bars")}
        </h3>
        <BarList rows={rows.map((r) => ({ key: r.entry, label: label(r.entry), value: r.houses, display: num(r.houses) }))} />
      </section>
      <section className="adm-tile min-w-0 rounded-2xl p-5">
        <table className="w-full text-body">
          <thead>
            <tr className="text-left text-small text-muted">
              <th className="pb-2 font-normal">{t("entry")}</th>
              <th className="pb-2 text-right font-normal">{t("opened")}</th>
              <th className="pb-2 text-right font-normal">{t("houses")}</th>
              <th className="pb-2 text-right font-normal">{t("rate")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.entry} className="border-t border-line">
                <td className="py-2 text-ink">{label(r.entry)}</td>
                <td className="py-2 text-right tabular-nums text-muted">{num(r.opened)}</td>
                <td className="py-2 text-right tabular-nums text-ink">{num(r.houses)}</td>
                <td className="py-2 text-right tabular-nums text-muted">{r.rate === null ? "–" : share(r.rate)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
