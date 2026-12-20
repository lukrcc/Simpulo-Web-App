"use client";

// Admin › Marketing › Teilen (CLAUDE.md "Teilen aus der App"): the share rate per card and visitors and signups per shared link, the last
// 90 days (lib/admin/shareStats.ts). Only bars in the page colour and a plain table.
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { shareCardRows, SHARE_STATS_DAYS } from "@/lib/admin/shareStats";
import { num, pct } from "@/lib/i18n/adminFormat";
import { useStore } from "@/lib/store";
import { useNow } from "@/lib/useNow";

export function MarketingShare() {
  const t = useTranslations("admin.share");
  const store = useStore();
  const now = useNow();
  const rows = useMemo(() => (now === null ? [] : shareCardRows(store.events, now)), [store.events, now]);
  const top = Math.max(1, ...rows.map((r) => r.visitors));
  const dash = (v: number | null, f: (n: number) => string = num) => (v === null ? "–" : f(v));
  return (
    <div data-marketing-share className="flex flex-col gap-(--adm-grid-gap)">
      <section className="adm-tile rounded-2xl p-5">
        <p className="adm-page-title text-body font-semibold">{t("title")}</p>
        <p className="text-small text-muted">{t("summary", { days: SHARE_STATS_DAYS })}</p>
        <ul className="mt-4 flex flex-col gap-3">
          {rows.map((r) => (
            <li key={r.card} className="grid grid-cols-[8rem_1fr_auto] items-center gap-3">
              <span className="text-body text-ink">{t(`cards.${r.card}`)}</span>
              <span className="h-2 rounded-full bg-(--adm-chart-track)">
                <span className="block h-2 rounded-full bg-(--adm-page-color)" style={{ width: `${(r.visitors / top) * 100}%` }} />
              </span>
              <span className="text-small tabular-nums text-muted">{t("visitorsShort", { count: r.visitors })}</span>
            </li>
          ))}
        </ul>
      </section>
      <section className="adm-tile overflow-x-auto rounded-2xl p-5">
        <table className="w-full text-left text-small">
          <thead className="text-muted">
            <tr>
              <th className="py-2 pr-4 font-normal">{t("col.card")}</th>
              <th className="py-2 pr-4 text-right font-normal">{t("col.prompts")}</th>
              <th className="py-2 pr-4 text-right font-normal">{t("col.shares")}</th>
              <th className="py-2 pr-4 text-right font-normal">{t("col.rate")}</th>
              <th className="py-2 pr-4 text-right font-normal">{t("col.visitors")}</th>
              <th className="py-2 pr-4 text-right font-normal">{t("col.signups")}</th>
              <th className="py-2 pr-4 text-right font-normal">{t("col.visitorsPerLink")}</th>
              <th className="py-2 text-right font-normal">{t("col.signupsPerLink")}</th>
            </tr>
          </thead>
          <tbody className="tabular-nums text-ink">
            {rows.map((r) => (
              <tr key={r.card} className="border-t border-(--line)">
                <td className="py-2 pr-4">{t(`cards.${r.card}`)}</td>
                <td className="py-2 pr-4 text-right">{r.card === "friend" ? "–" : num(r.prompts)}</td>
                <td className="py-2 pr-4 text-right">{num(r.shares)}</td>
                <td className="py-2 pr-4 text-right">{dash(r.rate, pct)}</td>
                <td className="py-2 pr-4 text-right">{num(r.visitors)}</td>
                <td className="py-2 pr-4 text-right">{num(r.signups)}</td>
                <td className="py-2 pr-4 text-right">{dash(r.visitorsPerLink)}</td>
                <td className="py-2 text-right">{dash(r.signupsPerLink)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-3 text-small text-muted">{t("note")}</p>
      </section>
    </div>
  );
}
