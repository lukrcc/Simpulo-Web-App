"use client";

// /money – money in one place (CLAUDE.md "Geld an einem Ort"): what you still pay, what you paid, what you earn and get paid out, and the
// accounts – one scrollable page on the page grid. It replaces Your houses › Payouts/Earnings and Settings › Payments & payouts (both
// redirect here). Every amount in the viewer's display currency (their setting, default €), another currency small behind ("≈ IDR …").
import { ChevronRight, CreditCard, Plus, Wallet } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { RequireLogin } from "@/components/auth/RequireLogin";
import { HostPayoutsCard, HostPayoutTotals } from "@/components/payments/HostMoney";
import { PayoutSetupSheet } from "@/components/payouts/PayoutSetup";
import { CARD } from "@/components/profile/ProfileCards";
import { HostDuties } from "@/components/settings/HostDuties";
import { BackText } from "@/components/ui/BackButton";
import { CardIcon } from "@/components/ui/CardIcon";
import { useToast } from "@/components/ui/Toast";
import { MonthChart, PayoutsTable, useMoney } from "@/components/views/Payouts";
import { HOST_POLICY } from "@/config/policies";
import { useFormat } from "@/i18n/format";
import { checkoutHref, checkoutQuote } from "@/lib/checkout";
import { earningsFor } from "@/lib/earnings";
import { useFeatureFlag } from "@/lib/featureFlags";
import { hostStatsFor } from "@/lib/hostStats";
import { useCardTask } from "@/lib/needsYou";
import { shortNameOf } from "@/lib/shortName";
import { getCurrentUser, getMyPayment, useStore } from "@/lib/store";
import type { Currency, Payment, Stay } from "@/lib/types";
import { cn } from "@/lib/utils";
import { convertApprox } from "@/lib/rates";

const noSubscribe = () => () => {};

export function MoneyPage() {
  const t = useTranslations("moneyPage");
  return (
    <RequireLogin title={t("loginTitle")}>
      <MoneyContent />
    </RequireLogin>
  );
}

export interface Line {
  key: string;
  stayId: string;
  title: string;
  sub: string;
  amount: number;
  currency: Currency;
  href: string;
}
export interface HistoryLine {
  key: string;
  stayId: string;
  at: string;
  title: string;
  kind: "deposit" | "rest" | "full" | "refund" | "cost";
  amount: number;
  currency: Currency;
  status: "paid" | "refunded" | "open";
}


/** What you still pay (open shares and your part of shared costs) and your payment history – over every House, each line with its House
 *  (/money and /houses/costs read the same). */
export function useMoneyLines(today: string): { toPay: Line[]; history: HistoryLine[] } {
  const t = useTranslations("moneyPage");
  const store = useStore();
  const me = getCurrentUser(store)!;
  const f = useFormat();
  const taskOf = useCardTask();
  const now = new Date(`${today}T12:00:00Z`).toISOString();
  // To pay: the open shares (a House's "Pay" – the deposit, or the rest after the start check) and your part of shared costs.
  const toPay: Line[] = [];
  const accepted = store.joinRequests.filter((r) => r.userId === me.id && r.status === "accepted").map((r) => store.stays.find((s) => s.id === r.stayId)).filter((s): s is Stay => Boolean(s));
  for (const stay of accepted) {
    const task = taskOf(stay, now);
    if (!task || task.kind !== "pay") continue;
    const mine = getMyPayment(store, stay.id);
    const amount = task.rest && mine?.checkout ? (mine.checkout.rest ?? mine.checkout.total - mine.checkout.deposit) : (mine?.total ?? checkoutQuote(stay, null, today).total);
    toPay.push({ key: `pay-${stay.id}`, stayId: stay.id, title: task.rest ? t("toPay.rest", { house: shortNameOf(stay) }) : t("toPay.share", { house: shortNameOf(stay) }), sub: task.date ? t("toPay.due", { date: f.day(task.date) }) : t("toPay.now"), amount, currency: stay.currency, href: checkoutHref(stay, task.rest) });
  }
  const history: HistoryLine[] = [];
  for (const thread of store.threads) {
    const stay = thread.type === "house" ? store.stays.find((s) => s.id === thread.houseId) : undefined;
    if (!stay) continue;
    for (const m of thread.messages) {
      const c = m.card;
      if (c?.kind !== "cost" || c.paidBy === me.id) continue;
      const part = c.split.find((x) => x.userId === me.id);
      if (!part) continue;
      const settled = c.settled.includes(me.id);
      if (!settled) toPay.push({ key: `cost-${m.id}`, stayId: stay.id, title: t("toPay.cost", { what: c.title }), sub: shortNameOf(stay), amount: part.amount, currency: c.currency as Currency, href: `/messages?id=${thread.id}` });
      history.push({ key: `h-cost-${m.id}`, stayId: stay.id, at: m.createdAt, title: `${c.title} · ${shortNameOf(stay)}`, kind: "cost", amount: part.amount, currency: c.currency as Currency, status: settled ? "paid" : "open" });
    }
  }

  // The payment history: deposits, rests, full payments, refunds.
  const mine = store.payments.filter((p) => p.userId === me.id && p.status !== "pending");
  const stayOf = (p: Payment) => store.stays.find((s) => s.id === p.stayId);
  for (const p of mine) {
    const stay = stayOf(p);
    if (!stay) continue;
    const name = shortNameOf(stay);
    if (p.checkout) {
      history.push({ key: `h-dep-${p.id}`, stayId: stay.id, at: p.checkout.depositPaidAt, title: name, kind: "deposit", amount: p.checkout.deposit, currency: stay.currency, status: "paid" });
      if (p.checkout.restPaidAt) history.push({ key: `h-rest-${p.id}`, stayId: stay.id, at: p.checkout.restPaidAt, title: name, kind: "rest", amount: p.checkout.rest ?? p.checkout.total - p.checkout.deposit, currency: stay.currency, status: "paid" });
    } else if (p.paidAt) history.push({ key: `h-full-${p.id}`, stayId: stay.id, at: p.paidAt, title: name, kind: "full", amount: p.total, currency: stay.currency, status: p.status === "refunded" ? "refunded" : "paid" });
    if (p.status === "refunded") history.push({ key: `h-ref-${p.id}`, stayId: stay.id, at: p.paidAt ?? today, title: name, kind: "refund", amount: p.refundedAmount ?? p.total, currency: stay.currency, status: "refunded" });
  }
  history.sort((a, b) => b.at.localeCompare(a.at));
  return { toPay, history };
}

function MoneyContent() {
  const t = useTranslations("moneyPage");
  const store = useStore();
  const me = getCurrentUser(store)!;
  const money = useMoney();
  const f = useFormat();
  const shareScenario = useFeatureFlag("simulateShareHost");
  const [today] = useState(() => new Date().toISOString().slice(0, 10));
  const year = today.slice(0, 4);
  const earnings = useMemo(() => earningsFor(store, me.id, today, { withoutHostFees: shareScenario }), [store, me.id, today, shareScenario]);
  const stats = useMemo(() => hostStatsFor(store, earnings, me.id, today, shareScenario), [store, earnings, me.id, today, shareScenario]);
  // Hosts earn nothing (CLAUDE.md "Costs statt Money"): earnings, payouts and the payout account only behind the flag "payouts" (off).
  const payoutsOn = useFeatureFlag("payouts");
  const host = payoutsOn && (store.stays.some((s) => s.hostId === me.id && !s.isExample) || earnings.any);
  const pro = stats.type === "pro";

  const { toPay, history } = useMoneyLines(today);
  const stillToPay = Math.round(toPay.reduce((n, l) => n + convertApprox(l.amount, l.currency, money.viewer), 0));
  const paidYear = history.filter((h) => h.status === "paid" && h.kind !== "cost" && h.at.startsWith(year)).reduce((n, h) => n + convertApprox(h.amount, h.currency, money.viewer), 0);

  // The payout account: the set-up window (?setup=payouts from older links opens it once).
  const setupParam = useSyncExternalStore(noSubscribe, () => new URLSearchParams(window.location.search).get("setup") === "payouts", () => false);
  const [setup, setSetup] = useState(false);
  const [setupRead, setSetupRead] = useState(false);
  if (setupParam && !setupRead) {
    setSetupRead(true);
    setSetup(true);
  }
  const yearEarned = pro ? stats.earningsThisYear : earnings.thisYear;
  const viewer = money.viewer;
  const tiles: { key: string; label: string; value: string; zero: boolean; sub?: string }[] = [
    { key: "toPay", label: t("tiles.toPay"), value: f.price(stillToPay, viewer), zero: stillToPay === 0, sub: toPay.length ? t("tiles.open", { count: toPay.length }) : t("tiles.nothingOpen") },
    { key: "paid", label: t("tiles.paid", { year }), value: f.price(Math.round(paidYear), viewer), zero: Math.round(paidYear) === 0 },
    ...(host
      ? [
          { key: "earned", label: t("tiles.earned", { year }), value: money.eur(yearEarned), zero: Math.round(yearEarned) === 0, sub: t("tiles.houses", { count: earnings.housesThisYear }) },
          { key: "next", label: t("tiles.next"), value: money.eur(earnings.next?.amount ?? 0), zero: !earnings.next, sub: earnings.next ? f.day(earnings.next.date) : t("tiles.noneScheduled") },
        ]
      : []),
  ];
  const done = Math.min(HOST_POLICY.topHostFullHouses, stats.fullThisYear);
  const goal = HOST_POLICY.topHostFullHouses;

  return (
    <div data-money-page className="page-grid flex flex-col gap-(--section-gap) pb-16 pt-6 md:pt-8">
      <header className="flex flex-col gap-2">
        <BackText fallback="/you" />
        <h1 className="text-h1 text-ink">{t("title")}</h1>
      </header>

      {/* Four small cards of one height (guests two): Still to pay · Paid {year} · Earned {year} · Next payout. */}
      <div data-money-tiles className={cn("grid gap-(--card-gap)", host ? "grid-cols-2 split:grid-cols-4" : "grid-cols-2")}>
        {tiles.map((tile) => (
          <div key={tile.key} data-money-tile={tile.key} className={cn(CARD, "flex flex-col gap-1")}>
            <span className="text-small text-muted">{tile.label}</span>
            <span className={cn("text-h2 tabular-nums", tile.zero ? "text-muted" : "text-ink")}>{tile.value}</span>
            {tile.sub && <span className="text-small text-muted">{tile.sub}</span>}
          </div>
        ))}
      </div>

      {toPay.length > 0 && (
        <Section id="to-pay" title={t("sections.toPay")}>
          <ul className="flex flex-col">
            {toPay.map((line) => (
              <li key={line.key}>
                <Link href={line.href} className="-mx-3 flex h-14 items-center gap-3 rounded-[14px] px-3 transition-colors duration-150 hover:bg-(--fill)">
                  <CardIcon icon={CreditCard} tone="green" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-body text-ink">{line.title}</span>
                    <span className="block truncate text-small text-muted">{line.sub}</span>
                  </span>
                  <Amount amount={line.amount} currency={line.currency} />
                  <ChevronRight aria-hidden className="size-4 shrink-0 text-muted" />
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {history.length > 0 && (
        <Section id="history" title={t("sections.history")}>
          <ul className="flex flex-col">
            {history.map((h) => (
              <li key={h.key} className="flex h-14 items-center gap-3">
                <span className="w-24 shrink-0 text-small tabular-nums text-muted">{f.day(h.at)}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-body text-ink">{h.title}</span>
                  <span className="block truncate text-small text-muted">{t(`kinds.${h.kind}`)}</span>
                </span>
                <span className={cn("shrink-0 text-small", h.status === "open" ? "text-ink" : "text-muted")}>{t(`status.${h.status}`)}</span>
                <Amount amount={h.amount} currency={h.currency} sign={h.kind === "refund" ? "+" : ""} />
              </li>
            ))}
          </ul>
        </Section>
      )}

      {host && earnings.rows.length > 0 && (
        <Section id="earnings" title={t("sections.earnings")}>
          <div className={CARD}>
            <MonthChart earnings={earnings} today={today} pro={pro} />
          </div>
          <p data-host-level className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-body text-muted">
            {t("hostLevel")}
            <span className="inline-flex gap-1" role="img" aria-label={t("levelDots", { done, goal })}>
              {Array.from({ length: goal }, (_, i) => (
                <span key={i} className={cn("size-2 rounded-full", i < done ? "bg-ink" : "bg-ink/15")} />
              ))}
            </span>
            <span aria-hidden>·</span>
            <span>{goal - done > 0 ? t("toTopHost", { count: goal - done }) : t("topHost")}</span>
            <span aria-hidden>·</span>
            <span>{t("fillRate", { percent: Math.round(stats.fillRate * 100) })}</span>
            <span aria-hidden>·</span>
            <span>{t("repeat", { count: stats.repeatGuests ?? 0 })}</span>
          </p>
        </Section>
      )}

      {host && earnings.rows.length > 0 && (
        <Section id="payouts" title={t("sections.payouts")} aside={<HostPayoutTotals hostId={me.id} />}>
          <div className={CARD}>
            <PayoutsTable earnings={earnings} pro={pro} />
          </div>
          <p className="mt-3 text-small text-muted">{t("taxNote")}</p>
        </Section>
      )}

      <Section id="accounts" title={t("sections.accounts")}>
        {/* Two compact groups of rows side by side, no card (CLAUDE.md "/money ohne Doppelungen") – the payouts themselves only in "Payouts". */}
        <div className="grid gap-x-16 gap-y-8 md:grid-cols-2">
          <PayingWith />
          {host ? (
            <HostPayoutsCard hostId={me.id} compact />
          ) : (
            <div className="flex flex-col">
              <span className="text-small text-muted">{t("accounts.payoutsTo")}</span>
              <span className="flex min-h-12 items-center text-body text-muted">{t("accounts.hostsOnly")}</span>
            </div>
          )}
        </div>
        {host && (
          <div className="mt-(--card-gap)">
            <HostDuties me={me} onSaved={() => undefined} />
          </div>
        )}
      </Section>
      <PayoutSetupSheet open={setup} onClose={() => setSetup(false)} />
    </div>
  );
}

/** A section: the heading like "Going", 16px below it the content. */
function Section({ id, title, children, aside }: { id: string; title: string; children: ReactNode; /** Right of the heading, on its line (Payouts: the totals) */ aside?: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-24">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 id={`${id}-title`} className="text-row text-ink">
          {title}
        </h2>
        {aside}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** An amount in the viewer's display currency; another currency small behind it ("≈ IDR 1,731,959"). */
function Amount({ amount, currency, sign = "" }: { amount: number; currency: Currency; sign?: string }) {
  const money = useMoney();
  const original = money.original(amount, currency);
  return (
    <span className="shrink-0 text-right">
      <span className="block text-body font-semibold tabular-nums text-ink">
        {sign}
        {money.of(amount, currency)}
      </span>
      {original && <span className="block text-small tabular-nums text-muted">≈ {original}</span>}
    </span>
  );
}

/** Paying with: the saved card(s), Apple Pay, "+ Add" (mock). */
function PayingWith() {
  const t = useTranslations("moneyPage.accounts");
  const showToast = useToast();
  return (
    <div className="flex min-w-0 flex-col">
      <span className="text-small text-muted">{t("payingWith")}</span>
      <p className="flex min-h-12 items-center gap-2.5 text-body text-ink">
        <CreditCard aria-hidden className="size-4 text-muted" />
        {t("card", { brand: "Visa", last4: "4242" })}
        <span className="text-small text-muted">· {t("default")}</span>
      </p>
      <p className="flex min-h-12 items-center gap-2.5 border-t border-ink/6 text-body text-ink">
        <Wallet aria-hidden className="size-4 text-muted" />
        {t("applePay")}
      </p>
      <button type="button" onClick={() => showToast(t("addSoon"))} className="flex min-h-12 w-full items-center gap-2 border-t border-ink/6 text-body font-semibold text-ink underline-offset-4 hover:underline">
        <Plus aria-hidden className="size-4" />
        {t("add")}
      </button>
    </div>
  );
}

/**
 * /houses/costs (CLAUDE.md "You-Tab → Houses"): the Houses tab's money, over every House – To pay (each with Pay), Received as host (per
 * House), Payouts (the next and the history); a filter by House on top. No money goals.
 */
export function HousesCostsPage() {
  const t = useTranslations("moneyPage");
  return (
    <RequireLogin title={t("loginTitle")}>
      <HousesCostsContent />
    </RequireLogin>
  );
}

/** The Houses tab's Costs (CLAUDE.md "Costs statt Money"): one's own open and paid shares over all Houses; host earnings and payouts only
 *  behind the flag "payouts" (off). */
function HousesCostsContent() {
  const t = useTranslations("moneyPage");
  const tH = useTranslations("housesMoney");
  const store = useStore();
  const me = getCurrentUser(store)!;
  const f = useFormat();
  const money = useMoney();
  const shareScenario = useFeatureFlag("simulateShareHost");
  const [today] = useState(() => new Date().toISOString().slice(0, 10));
  const { toPay } = useMoneyLines(today);
  const payoutsOn = useFeatureFlag("payouts");
  const paidShares = store.payments.filter((p) => p.userId === me.id && p.status === "paid");
  const earnings = useMemo(() => earningsFor(store, me.id, today, { withoutHostFees: shareScenario }), [store, me.id, today, shareScenario]);
  const [house, setHouse] = useState<string | null>(null);
  // The Houses on the page: every one a line or a payout belongs to.
  const houseIds = [...new Set([...toPay.map((l) => l.stayId), ...paidShares.map((p) => p.stayId), ...(payoutsOn ? earnings.rows.flatMap((r) => (r.stay ? [r.stay.id] : [])) : [])])];
  const houses = houseIds.flatMap((id) => store.stays.find((s) => s.id === id) ?? []);
  const keep = (stayId?: string) => house === null || stayId === house;
  const pay = toPay.filter((l) => keep(l.stayId));
  const rows = earnings.rows.filter((r) => keep(r.stay?.id));
  const received = rows.filter((r) => r.status === "paid");
  const upcoming = rows.filter((r) => r.status !== "paid").toSorted((a, b) => a.payoutDate.localeCompare(b.payoutDate));
  const next = upcoming[0];
  const capsule = (on: boolean) => cn("inline-flex h-9 shrink-0 items-center rounded-full border px-4 text-nav font-medium transition-colors", on ? "border-transparent bg-ink text-(--text-inverse)" : "border-(--line) text-ink hover:border-ink/30");
  return (
    <div data-houses-money className="page-grid flex flex-col gap-(--section-gap) pb-16 pt-6 md:pt-8">
      <header className="flex flex-col gap-2">
        <BackText fallback="/you" />
        <h1 className="text-h1 text-ink">{tH("title")}</h1>
      </header>
      {houses.length > 1 && (
        <div role="group" aria-label={tH("filter")} className="tab-scroll flex flex-nowrap gap-2">
          <button type="button" aria-pressed={house === null} onClick={() => setHouse(null)} className={capsule(house === null)}>
            {tH("allHouses")}
          </button>
          {houses.map((s) => (
            <button key={s.id} type="button" aria-pressed={house === s.id} onClick={() => setHouse(s.id)} className={capsule(house === s.id)}>
              {shortNameOf(s)}
            </button>
          ))}
        </div>
      )}
      <Section id="to-pay" title={t("sections.toPay")}>
        {pay.length === 0 ? (
          <p className="text-body text-muted">{tH("nothingToPay")}</p>
        ) : (
          <ul className="flex flex-col">
            {pay.map((line) => (
              <li key={line.key} className="flex h-14 items-center gap-3">
                <CardIcon icon={CreditCard} tone="green" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-body text-ink">{line.title}</span>
                  <span className="block truncate text-small text-muted">{line.sub}</span>
                </span>
                <Amount amount={line.amount} currency={line.currency} />
                <Link href={line.href} className="inline-flex h-9 shrink-0 items-center rounded-full bg-ink px-4 text-nav font-semibold text-(--text-inverse) hover:opacity-90">
                  {tH("pay")}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Section id="paid" title={tH("paid")}>
        {paidShares.filter((p) => keep(p.stayId)).length === 0 ? (
          <p className="text-body text-muted">{tH("nothingPaid")}</p>
        ) : (
          <ul className="flex flex-col">
            {paidShares
              .filter((p) => keep(p.stayId))
              .map((p) => {
                const s = store.stays.find((x) => x.id === p.stayId);
                return (
                  <li key={p.id} className="flex h-14 items-center gap-3">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-body text-ink">{s ? shortNameOf(s) : ""}</span>
                      <span className="block truncate text-small text-muted">{tH("shareAndFee", { share: money.of(p.share, s?.currency ?? "EUR"), fee: money.of(p.fee, s?.currency ?? "EUR") })}{p.paidAt ? ` · ${f.day(p.paidAt.slice(0, 10))}` : ""}</span>
                    </span>
                    <Amount amount={p.total} currency={s?.currency ?? "EUR"} />
                  </li>
                );
              })}
          </ul>
        )}
      </Section>
      {payoutsOn && earnings.rows.length > 0 && (
        <Section id="received" title={tH("received")}>
          {received.length === 0 ? (
            <p className="text-body text-muted">{tH("nothingReceived")}</p>
          ) : (
            <ul className="flex flex-col">
              {received.map((r) => (
                <li key={r.id} className="flex h-14 items-center gap-3">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-body text-ink">{r.stay ? shortNameOf(r.stay) : r.title}</span>
                    <span className="block truncate text-small text-muted">{tH("guests", { count: r.guests })} · {f.day(r.payoutDate)}</span>
                  </span>
                  <Amount amount={r.payout} currency={r.currency} />
                </li>
              ))}
            </ul>
          )}
        </Section>
      )}
      {payoutsOn && earnings.rows.length > 0 && (
        <Section id="payouts" title={t("sections.payouts")}>
          {next ? (
            <p data-next-payout className="mb-4 text-body text-ink">
              {tH("next", { amount: money.of(next.payout, next.currency), date: f.day(next.payoutDate), house: next.stay ? shortNameOf(next.stay) : next.title })}
            </p>
          ) : (
            <p className="mb-4 text-body text-muted">{t("tiles.noneScheduled")}</p>
          )}
          {house === null && (
            <div className={CARD}>
              <PayoutsTable earnings={earnings} pro={false} />
            </div>
          )}
        </Section>
      )}
    </div>
  );
}
