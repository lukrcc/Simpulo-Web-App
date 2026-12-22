"use client";

import { offerOf } from "@/lib/houseModel";
import { CalendarClock, Check, Download, MapPin } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import Link from "next/link";
import { Fragment, useMemo, useState } from "react";

import { useStartOnboarding } from "@/components/payouts/PayoutSetup";
import { Button } from "@/components/ui/ActionButton";
import { Img } from "@/components/ui/Img";
import { CapsuleGroup } from "@/components/ui/CapsuleGroup";
import { placeImageOf } from "@/config/place-images";
import { cityPlaceIdOf } from "@/lib/data/places";
import { useFormat } from "@/i18n/format";
import { earningsCsv, type EarningRow, type Earnings } from "@/lib/earnings";
import { monthlySeries, type Series } from "@/lib/hostStats";
import { hostManageHref } from "@/lib/houseTasks";
import { usePayoutAccount } from "@/lib/payments/hooks";
import type { Currency } from "@/lib/types";
import { usePreferredCurrency } from "@/lib/usePreferredCurrency";
import { useFormatMoney } from "@/lib/formatMoney";
import { cn, housePhotos } from "@/lib/utils";

const CHART_HEIGHT = 200;

/** Amounts in EUR (the sums) or a House's own currency, shown in the viewer's. */
export function useMoney() {
  const f = useFormat();
  const viewer = usePreferredCurrency();
  const fm = useFormatMoney();
  return useMemo(() => {
    // One display currency (CLAUDE.md "Einheitliche Währung pro Nutzer"): formatMoney – "≈" when converted.
    return {
      viewer,
      eur: (amount: number) => fm.money(amount, "EUR"),
      of: (amount: number, from: Currency) => fm.money(amount, from),
      /** The House's own amount, when it isn't the viewer's currency ("IDR 16,800,000") */
      original: (amount: number, from: Currency) => (from === viewer ? null : f.price(Math.round(amount), from)),
    };
  }, [f, fm, viewer]);
}

/** C1: exactly one payout state, top right – ready: "Bank ••1234 · Edit"; missing: the button "Set up payouts"; action needed: an orange dot and
 *  "Verify identity"; while Stripe checks: one quiet line. */
export function AccountState({ onSetUp }: { onSetUp: () => void }) {
  const t = useTranslations("houses.earnings");
  const { status, last4 } = usePayoutAccount();
  const { start, busy } = useStartOnboarding();
  if (status === "none") {
    return (
      <Button variant="primary" size="sm" onClick={onSetUp}>
        {t("accountSetUp")}
      </Button>
    );
  }
  if (status === "action_required") {
    return (
      <button type="button" onClick={start} disabled={busy} className="inline-flex items-center gap-2 text-small font-semibold text-ink underline-offset-4 hover:underline">
        <span aria-hidden className="size-2 rounded-full bg-accent" />
        {t("strip.verify")}
      </button>
    );
  }
  if (status === "pending") return <p className="text-small text-muted">{t("strip.checking")}</p>;
  return (
    <p className="flex items-center gap-2 text-small text-muted">
      <span className="text-ink">{t("bank", { last4: last4 ?? "1234" })}</span>·
      <button type="button" onClick={start} disabled={busy} className="font-semibold text-ink underline-offset-4 hover:underline">
        {t("accountEdit")}
      </button>
    </p>
  );
}

/**
 * B2: per month, right on the page, the grid's full width. A pro host switches between Earnings (orange) and Rent passed on; a share host only
 * has the rent (neutral). The switches are capsule groups (ui/CapsuleGroup: the chosen one an ink outline capsule, no black fill). Bars with
 * an orange gradient, the current month full, empty months a thin line; they grow in staggered (40ms). 12 months · All time.
 */
export function MonthChart({ earnings, today, pro }: { earnings: Earnings; today: string; pro: boolean }) {
  const t = useTranslations("houses.earnings.chart");
  const formatter = useFormatter();
  const money = useMoney();
  const [series, setSeries] = useState<Series>(pro ? "earnings" : "rent");
  const [range, setRange] = useState<"year" | "all">("year");
  const shownSeries: Series = pro ? series : "rent";
  const months = useMemo(() => monthlySeries(earnings, today, shownSeries, range), [earnings, today, shownSeries, range]);
  const max = Math.max(1, ...months.map((m) => m.amount));
  const orange = shownSeries === "earnings";
  return (
    <section aria-labelledby="earnings-months">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="earnings-months" className="text-subhead text-ink">
          {t("title")}
        </h2>
        <div className="flex flex-wrap gap-2">
          {pro && (
            <CapsuleGroup
              label={t("series")}
              size="sm"
              value={series}
              onChange={setSeries}
              options={[
                { value: "earnings", content: t("earnings") },
                { value: "rent", content: t("rent") },
              ]}
            />
          )}
          <CapsuleGroup
            label={t("range")}
            size="sm"
            value={range}
            onChange={setRange}
            options={[
              { value: "year", content: t("year") },
              { value: "all", content: t("all") },
            ]}
          />
        </div>
      </div>
      {/* The key replays the growth when the series or the range changes. */}
      <div key={`${shownSeries}-${range}`} className="mt-6 flex items-end gap-1.5" style={{ height: CHART_HEIGHT }}>
        {months.map(({ month, amount, houses }, i) => {
          const date = new Date(`${month}-01T00:00:00Z`);
          const current = i === months.length - 1;
          const label = [formatter.dateTime(date, { month: "long", year: "numeric", timeZone: "UTC" }), money.eur(amount), houses.join(", ")].filter(Boolean).join(" · ");
          return (
            <button key={month} type="button" aria-label={label} data-tooltip={label} className="group flex h-full min-w-0 flex-1 items-end justify-center rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-(--focus-ring)">
              {amount > 0 ? (
                <span
                  className="bar-grow block w-full max-w-12 origin-bottom rounded-t-md transition-[filter] duration-150 group-hover:brightness-95"
                  style={{
                    height: Math.max(6, Math.round((amount / max) * CHART_HEIGHT)),
                    animationDelay: `${i * 40}ms`,
                    background: orange
                      ? current
                        ? "var(--text)"
                        : "linear-gradient(to bottom, var(--text), color-mix(in srgb, var(--text) 55%, transparent))"
                      : current
                        ? "var(--text)"
                        : "color-mix(in srgb, var(--text) 20%, transparent)",
                  }}
                />
              ) : (
                <span className="block h-0.5 w-full max-w-12 rounded-full bg-ink/12" />
              )}
            </button>
          );
        })}
      </div>
      <div className="mt-2 flex gap-1.5">
        {months.map(({ month }) => {
          const date = new Date(`${month}-01T00:00:00Z`);
          return (
            <span key={month} className="flex min-w-0 flex-1 flex-col items-center text-center">
              <span className="truncate text-small text-muted">{formatter.dateTime(date, { month: "short", timeZone: "UTC" })}</span>
              {month.endsWith("-01") && <span className="text-eyebrow text-ink/40">{month.slice(0, 4)}</span>}
            </span>
          );
        })}
      </div>
    </section>
  );
}

/** B3: the status in words, no capsules – Paid: muted with a check; Pending: an orange dot; Scheduled: muted with a clock. */
function StatusText({ status }: { status: EarningRow["status"] }) {
  const t = useTranslations("houses.earnings.status");
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap text-small", status === "pending" ? "font-semibold text-ink" : "text-muted")}>
      {status === "paid" && <Check aria-hidden className="size-3.5" strokeWidth={2.5} />}
      {status === "pending" && <span aria-hidden className="size-2 rounded-full bg-accent" />}
      {status === "scheduled" && <CalendarClock aria-hidden className="size-3.5" />}
      {t(status)}
    </span>
  );
}

/** A row's picture: the House's photo; without one the place's photo (config/place-images.ts, from the House's city or the title's place); else a pin. */
function RowPhoto({ row }: { row: EarningRow }) {
  const house = row.stay ? housePhotos(row.stay)[0] : undefined;
  const words = row.title.split(/\s+/);
  const fromTitle = words.map((_, i) => cityPlaceIdOf(words.slice(i).join(" "))).find(Boolean) ?? null;
  const placeId = row.stay ? cityPlaceIdOf(row.stay.location.city || row.stay.city || "") : fromTitle;
  const photo = house ?? (placeId ? placeImageOf(placeId) : null);
  return (
    <span className="relative flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-[10px] bg-ink/6 text-muted">
      {photo ? <Img src={photo} alt="" fill sizes="40px" className="object-cover" /> : <MapPin aria-hidden className="size-4" />}
    </span>
  );
}

/**
 * B3: the table right on the page (no card), row lines ink 8 %. Pro host: House · Dates · Guests · Host fee · Simpulo fee · Your earnings ·
 * Rent passed on · Paid on · Status. Share host: House · Dates · Guests · Rent passed on · Paid on · Status. Rows open the House; "Export CSV"
 * top right. Phones: a list instead of the table.
 */
export function PayoutsTable({ earnings, pro }: { earnings: Earnings; pro: boolean }) {
  const t = useTranslations("houses.earnings");
  const f = useFormat();
  const money = useMoney();

  function exportCsv() {
    const blob = new Blob([earningsCsv(earnings)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `simpulo-payouts-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  // The card's table (CLAUDE.md "Earnings-Seite als Karten-Raster"): House · Dates · Guests · Your earnings · Status; a row opens Host fee ·
  // Simpulo fee · Rent passed on · Paid on in place. A share host's "earnings" are the rent passed on.
  const columns = ["house", "dates", "guests", "yourEarnings", "status"] as const;
  const right = new Set<string>(["guests", "yourEarnings"]);
  const [open, setOpen] = useState<string | null>(null);
  /** An amount of the row in the viewer's currency – the House's own small under it when that's another one. */
  const amount = (value: number, row: EarningRow, strong = false, sign = "") => {
    const original = money.original(value, row.currency);
    return (
      <>
        <span className={cn("block", strong && "font-semibold")}>{value > 0 ? `${sign}${money.of(value, row.currency)}` : "—"}</span>
        {value > 0 && original && <span className="block text-small text-muted">{`${sign}${original}`}</span>}
      </>
    );
  };
  return (
    <>
      <div className="flex items-center justify-between gap-4">
        {/* On /money the section heading says "Payouts" – the table keeps its name only for screen readers. */}
        <h2 id="earnings-payouts" className="sr-only">
          {t("payouts")}
        </h2>
        <span />
        <Button variant="secondary" size="sm" onClick={exportCsv}>
          <Download aria-hidden />
          {t("export")}
        </Button>
      </div>
      {/* Phones: a list – photo, title, dates, the amount, the status. */}
      <ul className="mt-3 flex flex-col gap-1 md:hidden">
        {earnings.rows.map((row) => {
          const href = row.stay ? hostManageHref(row.stay) : null;
          const body = (
            <span className="flex items-center gap-3 py-2">
              <RowPhoto row={row} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-body font-semibold text-ink">{row.title}</span>
                <span className="block truncate text-small text-muted">{f.stayDatesLong({ startDate: row.startDate, endDate: row.endDate })}</span>
              </span>
              <span className="flex shrink-0 flex-col items-end gap-0.5 text-right tabular-nums">
                <span className="text-body font-semibold text-ink">{money.of(pro ? row.hostEarnings : row.rentPassed, row.currency)}</span>
                <StatusText status={row.status} />
              </span>
            </span>
          );
          return <li key={row.id}>{href ? <Link href={href}>{body}</Link> : body}</li>;
        })}
      </ul>
      <div className="mt-3 hidden overflow-x-auto md:block">
        <table className="w-full text-left">
          <thead>
            <tr className="text-small text-muted">
              {columns.map((key) => (
                <th key={key} scope="col" className={cn("pb-2 pr-4 font-medium last:pr-0", right.has(key) && "text-right")}>
                  {t(`columns.${key}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="text-body text-ink">
            {earnings.rows.map((row) => {
              const href = row.stay ? hostManageHref(row.stay) : null;
              const expanded = open === row.id;
              return (
                <Fragment key={row.id}>
                  <tr
                    onClick={() => setOpen(expanded ? null : row.id)}
                    onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), setOpen(expanded ? null : row.id))}
                    tabIndex={0}
                    aria-expanded={expanded}
                    aria-label={t("cards.details", { house: row.title })}
                    className={cn("cursor-pointer align-middle transition-colors duration-150 hover:bg-ink/3 [&>td]:py-2.5 [&>td]:pr-4 [&>td:last-child]:pr-0", expanded && "bg-ink/3")}
                  >
                    <td className="max-w-72">
                      <span className="flex min-w-0 items-center gap-3">
                        <RowPhoto row={row} />
                        {href ? (
                          <Link href={href} onClick={(e) => e.stopPropagation()} className="truncate font-semibold hover:underline">
                            {row.title}
                          </Link>
                        ) : (
                          <span className="truncate font-semibold">{row.title}</span>
                        )}
                      </span>
                    </td>
                    <td className="whitespace-nowrap text-muted">{f.stayDatesLong({ startDate: row.startDate, endDate: row.endDate })}</td>
                    <td className="text-right tabular-nums">{row.guests}</td>
                    <td className="text-right tabular-nums">{amount(pro ? row.hostEarnings : row.rentPassed, row, true)}</td>
                    <td>
                      <StatusText status={row.status} />
                    </td>
                  </tr>
                  {expanded && (
                    <tr className="bg-ink/3">
                      <td colSpan={columns.length} className="px-3 pb-3">
                        <dl className="grid grid-cols-4 gap-4 pl-13 text-small">
                          {pro && (
                            <div>
                              {/* The offer as the host named it (CLAUDE.md "Move-in-Blatt": emoji + name), else "Host fee". */}
                              <dt className="text-muted">{row.stay && offerOf(row.stay) ? `${offerOf(row.stay)!.emoji ?? "✨"} ${offerOf(row.stay)!.text}` : t("columns.hostFee")}</dt>
                              <dd className="tabular-nums text-ink">{amount(row.hostFee, row)}</dd>
                            </div>
                          )}
                          {pro && (
                            <div>
                              <dt className="text-muted">{t("columns.simpuloFee")}</dt>
                              <dd className="tabular-nums text-ink">{amount(row.fee, row, false, "−")}</dd>
                            </div>
                          )}
                          <div>
                            <dt className="text-muted">{t("columns.rentPassed")}</dt>
                            <dd className="tabular-nums text-ink">{amount(row.rentPassed, row)}</dd>
                          </div>
                          <div>
                            <dt className="text-muted">{t("columns.paidOn")}</dt>
                            <dd className="text-ink">{row.status === "pending" ? "—" : f.day(row.payoutDate)}</dd>
                          </div>
                        </dl>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
