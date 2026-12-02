"use client";

// /dev/money – the money simulator (CLAUDE.md "Geldsystem", dev only): one House from the mock data through every state of HouseMoney with
// the mock engine – the host says yes (a tier, the whole time or only the second half), someone leaves, "Book the place", the start check,
// moving in, the release 24 h later, the end, the host cancelling. The clock is moved by hand; the next call of an engine method can be
// made to fail. The ledger as a table, balances always from the ledger.
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { ROOM_TIERS, type RoomTier } from "@/config/houses";
import { useAdminData } from "@/lib/admin/store";
import { useRoomFactors } from "@/lib/houses/useRoomFactors";
import { HouseMoney, MockPaymentProvider, moneyPlanOf, startCheckDate, type MoneyEvent } from "@/lib/payments/money";
import type { MockOperation } from "@/lib/payments/money/mockProvider";
import { useStore } from "@/lib/store";
import { Button } from "@/components/ui/ActionButton";
import { PanelCapsule } from "@/components/ui/PanelCapsule";
import { cn } from "@/lib/utils";

const HOUR = 3_600_000;
const FAILS = ["createGuestPayment", "chargeSavedMethod", "refund", "releaseToHostBank"] as const satisfies readonly MockOperation[];

export function MoneySimulator() {
  const t = useTranslations("devMoney");
  const store = useStore();
  const factors = useRoomFactors();
  const depositPercent = useAdminData().depositPercent;
  const houses = useMemo(() => store.stays.filter((s) => !s.isExample && s.hostId && (s.pricePerPerson || s.budgetPerPerson)).slice(0, 40), [store.stays]);
  const [houseId, setHouseId] = useState(houses[0]?.id ?? "");
  const stay = houses.find((s) => s.id === houseId) ?? houses[0];
  const [sim, setSim] = useState(() => (stay ? fresh() : null));
  const [, setTick] = useState(0);
  const [tier, setTier] = useState<RoomTier>("standard");
  const [half, setHalf] = useState(false);
  const [last, setLast] = useState<string>("");
  const [busy, setBusy] = useState(false);

  function fresh() {
    const plan = moneyPlanOf(stay!, { factors, ...(depositPercent && { depositPercent }) });
    const provider = new MockPaymentProvider(150);
    // The clock starts a month before the start check.
    const now = new Date(Date.parse(`${startCheckDate(plan)}T09:00:00Z`) - 30 * 24 * HOUR).toISOString();
    return { money: new HouseMoney(plan, provider), provider, now, guests: 0 };
  }
  if (!stay || !sim) return <p className="p-8 text-body text-muted">{t("empty")}</p>;
  const { money, provider } = sim;
  const s = money.state;
  const summary = money.summary();
  const money$ = (n: number) => `${s.plan.currency} ${n.toLocaleString("en")}`;
  const rerender = () => setTick((n) => n + 1);
  const setNow = (iso: string) => setSim({ ...sim, now: iso });
  const step = async (fn: () => Promise<MoneyEvent> | MoneyEvent) => {
    setBusy(true);
    const r = await fn();
    setLast(r.ok ? r.note : `✕ ${r.reason}`);
    setBusy(false);
    rerender();
  };
  const accept = () => {
    const n = sim.guests + 1;
    setSim({ ...sim, guests: n });
    const from = half ? new Date((Date.parse(`${s.plan.startDate}T00:00:00Z`) + Date.parse(`${s.plan.endDate}T00:00:00Z`)) / 2).toISOString().slice(0, 10) : s.plan.startDate;
    void step(() => money.accept({ userId: `guest-${n}`, tier, from, to: s.plan.endDate }, sim.now));
  };
  return (
    <div className="page-container explore-width flex flex-col gap-8 py-8">
      <header>
        <h1 className="text-h1 text-ink">{t("title")}</h1>
        <p className="mt-2 max-w-[720px] text-body text-muted">{t("intro")}</p>
      </header>

      <section className="flex flex-wrap items-end gap-6">
        <label className="flex flex-col gap-1.5">
          <span className="text-small font-semibold text-ink">{t("house")}</span>
          <select
            value={stay.id}
            onChange={(e) => {
              setHouseId(e.target.value);
              setSim(null);
              setTimeout(() => setSim(fresh()), 0);
            }}
            className="h-10 rounded-full bg-(--fill) px-4 text-body text-ink"
          >
            {houses.map((h) => (
              <option key={h.id} value={h.id}>
                {h.title}
              </option>
            ))}
          </select>
        </label>
        <div className="flex flex-col gap-1.5">
          <span className="text-small font-semibold text-ink">
            {t("clock")} · <span className="font-normal tabular-nums">{sim.now.slice(0, 16).replace("T", " ")}</span>
          </span>
          <div className="flex flex-wrap gap-2">
            <PanelCapsule onClick={() => setNow(new Date(Date.parse(sim.now) + HOUR).toISOString())}>{t("plus1h")}</PanelCapsule>
            <PanelCapsule onClick={() => setNow(new Date(Date.parse(sim.now) + 48 * HOUR).toISOString())}>{t("plus2d")}</PanelCapsule>
            <PanelCapsule onClick={() => setNow(`${startCheckDate(s.plan)}T09:00:00.000Z`)}>{t("toStartCheck")}</PanelCapsule>
            <PanelCapsule onClick={() => setNow(`${s.plan.startDate}T15:00:00.000Z`)}>{t("toStart")}</PanelCapsule>
          </div>
        </div>
      </section>

      <section className="flex flex-col gap-2 rounded-3xl bg-surface p-6">
        <p className="text-small text-muted">
          {t("status")} · <span className="font-semibold text-ink">{s.status}</span>
          {s.cancelledAt ? ` · ${t("cancelled")}` : ""}
        </p>
        <p className="text-small text-muted">{t("planLine", { rent: money$(s.plan.rentTotal), days: summary.days, deposit: s.plan.depositPercent, startCheck: s.plan.startCheckDays, minCrew: s.plan.minCrew, hostFee: money$(s.plan.hostFeePerPerson) })}</p>
        <p className="text-body font-semibold text-ink">{t("balances", { held: money$(summary.held), released: money$(summary.released), fees: money$(summary.fees) })}</p>
        {last && <p className="text-small text-ink">{t("last", { note: last })}</p>}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-h3 text-ink">{t("actions")}</h2>
        <div className="flex flex-wrap items-center gap-2">
          {ROOM_TIERS.map((x) => (
            <PanelCapsule key={x} on={tier === x} aria-pressed={tier === x} onClick={() => setTier(x)}>
              {x}
            </PanelCapsule>
          ))}
          <PanelCapsule on={half} aria-pressed={half} onClick={() => setHalf(!half)}>
            {t("lateHalf")}
          </PanelCapsule>
          <Button size="sm" disabled={busy} onClick={accept}>
            {t("accept")}
          </Button>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" disabled={busy} onClick={() => void step(() => money.bookPlace("booking-proof.pdf", sim.now))}>
            {t("bookPlace")}
          </Button>
          <Button size="sm" variant="secondary" disabled={busy} onClick={() => void step(() => money.startCheck(sim.now))}>
            {t("startCheck")}
          </Button>
          <Button size="sm" variant="secondary" disabled={busy} onClick={() => void step(() => money.moveIn(sim.now))}>
            {t("moveIn")}
          </Button>
          <Button size="sm" variant="secondary" disabled={busy} onClick={() => void step(() => money.releaseAfterMoveIn(sim.now))}>
            {t("release")}
          </Button>
          <Button size="sm" variant="secondary" disabled={busy} onClick={() => void step(() => money.end(sim.now))}>
            {t("end")}
          </Button>
          <Button size="sm" variant="secondary" disabled={busy} onClick={() => void step(() => money.hostCancel(sim.now))}>
            {t("hostCancel")}
          </Button>
          <Button size="sm" variant="tertiary" onClick={() => (setSim(fresh()), setLast(""))}>
            {t("reset")}
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-small text-muted">{t("failures")}</span>
          {FAILS.map((op) => (
            <PanelCapsule
              key={op}
              onClick={() => {
                provider.failNext(op);
                setLast(t("failArmed", { op: t(`fail.${op}`) }));
              }}
            >
              {t(`fail.${op}`)}
            </PanelCapsule>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-h3 text-ink">{t("members")}</h2>
        {summary.people.length === 0 ? (
          <p className="text-body text-muted">{t("empty")}</p>
        ) : (
          <ul className="flex flex-col">
            {summary.people.map((p) => (
              <li key={p.userId} className="flex flex-wrap items-center justify-between gap-3 border-t border-line py-2">
                <span className={cn("text-body", p.status === "in" ? "text-ink" : "text-muted line-through")}>
                  {p.userId} · {p.tier} · {p.from} → {p.to}
                  {p.actionNeeded && <span className="ml-2 rounded-full bg-(--brand-action) px-2 py-0.5 text-small text-on-signal">{t("actionNeeded")}</span>}
                </span>
                <span className="text-small tabular-nums text-muted">{t("personLine", { rent: money$(p.rent), hostFee: money$(p.hostFee), fees: money$(p.fees) })}</span>
                <span className="flex gap-2">
                  {p.actionNeeded && (
                    <PanelCapsule onClick={() => void step(() => money.payRest(p.userId, sim.now))}>{t("payRest")}</PanelCapsule>
                  )}
                  {p.status === "in" && <PanelCapsule onClick={() => void step(() => money.withdraw(p.userId, sim.now))}>{t("withdraw")}</PanelCapsule>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-h3 text-ink">{t("ledger")}</h2>
        <div className="min-w-0 overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-small">
            <thead className="text-muted">
              <tr>
                {(["at", "type", "person", "amount", "status", "ref"] as const).map((c) => (
                  <th key={c} className="py-1.5 pr-3 font-normal">
                    {t(`col.${c}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {s.ledger.map((e) => (
                <tr key={e.id} className="border-t border-line">
                  <td className="py-1.5 pr-3 tabular-nums text-muted">{e.at.slice(5, 16).replace("T", " ")}</td>
                  <td className="py-1.5 pr-3 text-ink">{e.type}</td>
                  <td className="py-1.5 pr-3 text-ink">{e.userId}</td>
                  <td className="py-1.5 pr-3 tabular-nums text-ink">{money$(e.amount)}</td>
                  <td className={cn("py-1.5 pr-3", e.status === "failed" ? "text-danger" : "text-ink")}>{e.status}</td>
                  <td className="py-1.5 pr-3 text-muted">{e.providerRef ?? e.note ?? ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
