"use client";

// Admin › Owner › Saison (CLAUDE.md "Admin › Owner › Saison"): where and when places stand empty while crews want to go – so the team can
// speak to owners and steer crews. Mock data only (lib/data/seasons.ts). The chart: demand (crews) and free places over the next 12 months,
// bars only, the current month "running"; the region as a menu right. Below: Chancen (high demand, places free or missing – "Besitzer
// ansprechen" is a mock button) and the large places (6+ guests) by free months with the cheapest price per person and month. Forward-
// looking: the global period (running until today) does not apply here. No money goals.
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { biggestGap, cheapestPerPerson, freeMonths, HIGH_DEMAND, LARGE_GUESTS, nextMonths, SEASON_REGIONS, seasonChances, seasonNow, seasonPlaces, seasonRows, type SeasonPlace } from "@/lib/data/seasons";
import { useAdminInputs } from "@/lib/admin/useAdminInputs";
import { eur, month as monthShort, monthYear, num } from "@/lib/i18n/adminFormat";
import { useStore } from "@/lib/store";
import { AdminButton } from "./AdminButton";
import { ComboChart } from "./AdminCharts";
import { AdminSort } from "./AdminLayout";

/** The current month "YYYY-MM" from the admin's clock. */
function useCurrentMonth(): string {
  return useAdminInputs().today.slice(0, 7);
}

/** The season facts for the overview card (lib/data/seasons). */
export function useSeasonNumbers() {
  const store = useStore();
  const current = useCurrentMonth();
  return useMemo(() => {
    const list = seasonPlaces(store.places);
    const six = nextMonths(current, 6);
    return {
      offSeason: list.filter((p) => seasonNow(p, current) === "off").length,
      freeMonths6: list.reduce((s, p) => s + freeMonths(p, six).length, 0),
      biggestGap: biggestGap(list, six),
    };
  }, [store.places, current]);
}

const H2 = "text-h3 text-ink";
const TH = "py-2 pr-4 font-medium";

export function SeasonView() {
  const t = useTranslations("admin.ownerLeads.season");
  const store = useStore();
  const current = useCurrentMonth();
  const [region, setRegion] = useState<string>("all");
  const list = useMemo(() => seasonPlaces(store.places), [store.places]);
  const months = useMemo(() => nextMonths(current), [current]);
  const rows = seasonRows(list, months, region === "all" ? null : region);
  const chances = seasonChances(list, months).slice(0, 8);
  const large = list
    .filter((p) => p.maxGuests >= LARGE_GUESTS)
    .map((p) => ({ p, free: freeMonths(p, months) }))
    .filter((x) => x.free.length > 0)
    .toSorted((a, b) => b.free.length - a.free.length);
  const regionName = (id: string) => t(`regions.${id}` as "regions.bali");

  return (
    <div data-admin-season className="flex flex-col gap-(--adm-section)">
      <section className="flex flex-col gap-(--adm-inner)">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className={H2}>
            {t("chartTitle")} <span className="text-small font-normal text-muted">· {t("mock")}</span>
          </h2>
          <AdminSort label={t("region")} value={region} onChange={setRegion} options={[{ value: "all", label: t("all") }, ...SEASON_REGIONS.map((r) => ({ value: r.id, label: regionName(r.id) }))]} />
        </div>
        <ComboChart
          label={t("chartLabel")}
          height={280}
          format={(v) => num(v)}
          series={[
            { key: "demand", label: t("demand"), tone: "primary" },
            { key: "free", label: t("free"), tone: "chart-2" },
          ]}
          extra={[{ key: "gap", label: t("gap") }]}
          data={rows.map((r, i) => ({ label: monthShort(r.month), demand: r.demand, free: r.free, gap: r.gap, current: i === 0 ? ("running" as const) : null }))}
        />
      </section>

      <section className="flex flex-col gap-(--adm-inner)">
        <div>
          <h2 className={H2}>{t("chancesTitle")}</h2>
          <p className="mt-1 text-small text-muted">{t("chancesIntro", { min: HIGH_DEMAND })}</p>
        </div>
        {chances.length === 0 ? (
          <p className="text-body text-muted">{t("chancesEmpty")}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-body">
              <thead className="text-small text-muted">
                <tr className="border-b border-ink/8">
                  <th className={TH}>{t("region")}</th>
                  <th className={TH}>{t("month")}</th>
                  <th className={TH}>{t("demand")}</th>
                  <th className={TH}>{t("free")}</th>
                  <th className={TH}>{t("gap")}</th>
                  <th className="py-2" />
                </tr>
              </thead>
              <tbody>
                {chances.map((c) => (
                  <tr key={`${c.region.id}:${c.month}`} className="border-b border-ink/8">
                    <td className="py-3 pr-4 text-ink">{regionName(c.region.id)}</td>
                    <td className="py-3 pr-4 text-ink">{monthYear(c.month)}</td>
                    <td className="py-3 pr-4 tabular-nums text-ink">{num(c.demand)}</td>
                    <td className="py-3 pr-4 tabular-nums text-ink">
                      {num(c.free)} <span className="text-small text-muted">· {c.kind === "missing" ? t("kindMissing") : t("kindFree")}</span>
                    </td>
                    <td className="py-3 pr-4 tabular-nums font-semibold text-ink">{num(c.gap)}</td>
                    <td className="py-3 text-right">
                      <AdminButton data-tooltip-info={t("contactOwnerMock")}>{t("contactOwner")}</AdminButton>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="flex flex-col gap-(--adm-inner)">
        <div>
          <h2 className={H2}>{t("largeTitle")}</h2>
          <p className="mt-1 text-small text-muted">{t("largeIntro", { min: LARGE_GUESTS })}</p>
        </div>
        {large.length === 0 ? (
          <p className="text-body text-muted">{t("largeEmpty")}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-body">
              <thead className="text-small text-muted">
                <tr className="border-b border-ink/8">
                  <th className={TH}>{t("place")}</th>
                  <th className={TH}>{t("region")}</th>
                  <th className={TH}>{t("guests")}</th>
                  <th className={TH}>{t("freeMonths")}</th>
                  <th className={TH}>{t("cheapest")}</th>
                </tr>
              </thead>
              <tbody>
                {large.map(({ p, free }) => (
                  <LargeRow key={p.place.id} p={p} free={free} regionName={regionName} none={t("none")} />
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function LargeRow({ p, free, regionName, none }: { p: SeasonPlace; free: string[]; regionName: (id: string) => string; none: string }) {
  const price = cheapestPerPerson(p);
  return (
    <tr className="border-b border-ink/8 align-top">
      <td className="py-3 pr-4 font-medium text-ink">{p.place.name}</td>
      <td className="py-3 pr-4 text-ink">{p.region ? regionName(p.region.id) : none}</td>
      <td className="py-3 pr-4 tabular-nums text-ink">{num(p.maxGuests)}</td>
      <td className="py-3 pr-4 text-ink">
        <span className="tabular-nums">{num(free.length)}</span>
        <span className="block text-small text-muted">{free.map(monthShort).join(" · ")}</span>
      </td>
      <td className="py-3 pr-4 tabular-nums text-ink">{price === null ? none : eur(price)}</td>
    </tr>
  );
}
