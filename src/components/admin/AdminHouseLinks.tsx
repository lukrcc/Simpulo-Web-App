"use client";

// Admin › Houses › Links (CLAUDE.md "Unterkunfts-Links"): every place link hosts brought – where, from which site, the crew size, the period,
// how often the same place was used and whether the House filled. On top a small card: the sources' share as bars. Sortable by "wie oft
// genutzt" and "voll geworden". No person anywhere – the links are about places, never who brought them.
import { useTranslations } from "next-intl";
import { useState } from "react";
import { LINK_SOURCES } from "@/lib/listings";
import { accommodationLinksOf, mockAccommodationLinks, usageOf } from "@/lib/data/accommodationLinks";
import { USES_MOCK_DATA } from "@/lib/appMode";
import { useAdminInputs } from "@/lib/admin/useAdminInputs";
import { day, num, share } from "@/lib/i18n/adminFormat";
import { AdminTabs } from "./AdminLayout";
import { linkStagesOf } from "@/lib/data/linkStages";
import { cn } from "@/lib/utils";

type Sort = "used" | "filled";

export function AdminHouseLinks() {
  const t = useTranslations("admin.houseLinks");
  const { stays, today } = useAdminInputs();
  const links = USES_MOCK_DATA ? mockAccommodationLinks(stays, today) : accommodationLinksOf(stays, today);
  const usage = usageOf(links);
  const [sort, setSort] = useState<Sort>("used");
  const rows = links.toSorted((a, b) =>
    sort === "used"
      ? (usage.get(b.normalizedUrl) ?? 0) - (usage.get(a.normalizedUrl) ?? 0) || Number(b.outcome.filled) - Number(a.outcome.filled)
      : Number(b.outcome.filled) - Number(a.outcome.filled) || (usage.get(b.normalizedUrl) ?? 0) - (usage.get(a.normalizedUrl) ?? 0),
  );
  const bySource = LINK_SOURCES.map((s) => ({ s, n: links.filter((l) => l.source === s).length })).filter((x) => x.n > 0).toSorted((a, b) => b.n - a.n);
  const max = Math.max(1, ...bySource.map((x) => x.n));
  const stages = linkStagesOf(links, stays, today);
  return (
    <div className="flex flex-col gap-4">
      {/* Ausbaustufen (CLAUDE.md "Unterkunfts-Links"): the road, so nothing is forgotten – status, trigger and, with a number, the progress. */}
      <section className="rounded-xl bg-(--adm-block) p-5">
        <h2 className="mb-4 text-h3 text-ink" data-tooltip-info={t("stagesInfo")}>
          {t("stages")}
        </h2>
        <ol className="flex flex-col gap-3">
          {stages.map((s) => {
            const status = s.ready ? "ready" : s.status;
            return (
              <li key={s.id} className="grid items-center gap-x-5 gap-y-1.5 rounded-lg bg-(--adm-row-on) px-4 py-3 split:grid-cols-[minmax(0,2fr)_minmax(0,1.4fr)_minmax(0,1fr)]">
                <span className="min-w-0">
                  <span className="block text-body font-semibold text-ink">
                    {t("stageNo", { no: s.no })} · {s.title}
                  </span>
                  <span className="block text-small text-muted">{s.text}</span>
                </span>
                <span className="min-w-0 text-small text-ink">
                  <span className="text-muted">{t("trigger")}: </span>
                  {t(`triggers.${s.trigger}`, { target: num(s.target) })}
                  {s.value !== null && s.status !== "done" && (
                    <span className="mt-1.5 flex items-center gap-2">
                      <span aria-hidden className="relative block h-2 flex-1 rounded-[4px] bg-adm-chart-track">
                        <span className="absolute inset-y-0 left-0 rounded-[4px] bg-adm-chart-primary" style={{ width: `${Math.min(1, s.value / Math.max(1, s.target)) * 100}%` }} />
                      </span>
                      <span className="shrink-0 tabular-nums text-muted">{t(`progress.${s.trigger}`, { value: num(s.value), target: num(s.target) })}</span>
                    </span>
                  )}
                </span>
                <span className={cn("justify-self-start text-small font-semibold split:justify-self-end", status === "ready" ? "text-(--adm-page-color)" : status === "done" ? "text-adm-good" : "text-muted")}>
                  {t(`status.${status}`)}
                </span>
              </li>
            );
          })}
        </ol>
      </section>
      <section className="rounded-xl bg-(--adm-block) p-5 split:max-w-[640px]">
        <h2 className="mb-4 text-h3 text-ink" data-tooltip-info={t("sourcesInfo")}>
          {t("sources")}
        </h2>
        <ul className="flex flex-col gap-2.5">
          {bySource.map(({ s, n }) => (
            <li key={s} className="grid grid-cols-[8rem_minmax(0,1fr)_5rem] items-center gap-3 text-small">
              <span className="text-ink">{t(`source.${s}`)}</span>
              <span aria-hidden className="relative block h-3 rounded-[4px] bg-adm-chart-track">
                <span className="absolute inset-y-0 left-0 rounded-[4px] border-[1.5px] border-adm-chart-primary bg-(--adm-chart-fill)" style={{ width: `${(n / max) * 100}%` }} />
              </span>
              <span className="text-right tabular-nums text-ink">
                {num(n)} · {share(n / links.length)}
              </span>
            </li>
          ))}
        </ul>
      </section>
      <section className="rounded-xl bg-(--adm-block) p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-h3 text-ink">{t("list", { count: links.length })}</h2>
          <AdminTabs label={t("sort")} level="sub" value={sort} onChange={setSort} tabs={[{ value: "used", label: t("sortUsed") }, { value: "filled", label: t("sortFilled") }]} />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-small">
            <thead>
              <tr className="text-left text-muted">
                {(["place", "source", "crew", "period", "used", "filled"] as const).map((k) => (
                  <th key={k} className="px-2 py-1.5 font-normal">{t(`col.${k}`)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((l) => (
                <tr key={l.id}>
                  <td className="px-2 py-1.5 text-ink">{[l.city, l.country].filter(Boolean).join(", ")}</td>
                  <td className="px-2 py-1.5 text-ink">{t(`source.${l.source}`)}</td>
                  <td className="px-2 py-1.5 tabular-nums text-ink">{num(l.crewSize)}</td>
                  <td className="px-2 py-1.5 tabular-nums text-ink">{day(l.startDate)} – {day(l.endDate)}</td>
                  <td className="px-2 py-1.5 tabular-nums text-ink">{t("usedTimes", { count: usage.get(l.normalizedUrl) ?? 1 })}</td>
                  <td className="px-2 py-1.5 text-ink">{l.outcome.filled ? t("yes") : t("no")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
