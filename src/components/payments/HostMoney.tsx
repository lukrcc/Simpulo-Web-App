"use client";

// The host's money (CLAUDE.md "Geld-Oberflächen"), all from HouseMoney's ledger – Simpulo's own pieces; only the onboarding and the
// provider's notices sit in slots (Slots.tsx):
//   · HostPayoutsCard – the payout account (Set up · In review · Ready · Needs info), asked for only once the first deposit is in; the
//     balance paid out, what waits until move-in, the next payout, the payouts so far. In Manage of a House and in Settings.
//   · BookPlaceCard – "Book the place": the minimum crew ✓, the deposits ✓, the booking proof; then the deposits go to the host.
//   · HouseMoneyOverview – one House: paid in, paid out to the bank, waiting until move-in, Simpulo's fee (Hosted: the host fee).
import { Check, Circle, FileUp } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/ActionButton";
import { Sheet } from "@/components/ui/Sheet";
import { useFormat } from "@/i18n/format";
import { clockNow } from "@/lib/clock";
import { useFeatureFlag } from "@/lib/featureFlags";
import { finishHostOnboarding, hostAccountOf, moneyAct, resolveHostAccount } from "@/lib/payments/money/client";
import { estimatedShare, type HouseMoney } from "@/lib/payments/money";
import { FEE_MODEL } from "@/config/policies";
import { useHouseMoney, useHouseMoneyCtx } from "@/lib/payments/money/useHouseMoney";
import { findUser, useStore } from "@/lib/store";
import type { Currency, Stay } from "@/lib/types";
import { convertApprox } from "@/lib/rates";
import { usePreferredCurrency } from "@/lib/usePreferredCurrency";
import { cn } from "@/lib/utils";
import { isVerified, verificationOf } from "@/lib/verification";
import { usePayoutAccount } from "@/lib/payments/hooks";
import { NotificationBannerSlot, PayoutOnboardingSlot, type PayoutDetails } from "./Slots";

const HOUR = 3_600_000;
const nowIso = () => new Date(clockNow()).toISOString();
const sumOf = (money: HouseMoney, types: string[]) => money.state.ledger.filter((e) => types.includes(e.type) && e.status === "succeeded").reduce((n, e) => n + e.amount, 0);

/** Amounts in several currencies as ONE sum in the viewer's display currency (CLAUDE.md "Geld an einem Ort": one display currency). */
function useMoneyText() {
  const f = useFormat();
  const viewer = usePreferredCurrency();
  return (parts: { amount: number; currency: string }[]) => f.price(Math.round(parts.reduce((n, p) => n + convertApprox(p.amount, p.currency as Currency, viewer), 0)), viewer);
}
/** One amount in the display currency, the House's own small behind it when it differs ("≈ IDR 1,731,959"). */
function useShown() {
  const f = useFormat();
  const viewer = usePreferredCurrency();
  return (amount: number, currency: string) => ({ main: f.price(Math.round(convertApprox(amount, currency as Currency, viewer)), viewer), original: currency === viewer ? null : f.price(amount, currency) });
}

function Card({ title, children, aside }: { title: string; children: ReactNode; aside?: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 rounded-(--card-radius) bg-(--raised-plain) p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-h3 text-ink">{title}</h3>
        {aside}
      </div>
      {children}
    </section>
  );
}

function Figure({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <span className="text-small text-muted">{label}</span>
      <span className="text-body font-semibold tabular-nums text-ink">{value}</span>
    </div>
  );
}

const STATE_KEY = { not_started: "setUp", pending: "inReview", verified: "ready", restricted: "needsInfo" } as const;

/** The payout account and the money across every House of the host. */
/** "Paid out to your bank €x · Waiting until move-in €y" – the line in /money's "Payouts" heading (CLAUDE.md "/money ohne Doppelungen"). */
export function HostPayoutTotals({ hostId }: { hostId: string }) {
  const t = useTranslations("money.payouts");
  const text = useMoneyText();
  const store = useStore();
  const ctx = useHouseMoneyCtx();
  const stays = store.stays.filter((s) => s.hostId === hostId && !s.isExample);
  const monies = ctx.ready ? stays.map((s) => ctx.of(s)) : [];
  const paidOut = monies.map((money) => ({ amount: sumOf(money, ["release_to_host"]), currency: money.state.plan.currency }));
  const waiting = monies.map((money) => ({ amount: money.summary().held, currency: money.state.plan.currency }));
  return (
    <p data-payout-totals className="text-body text-muted">
      {t("paidOut")} <span className="font-semibold tabular-nums text-ink">{text(paidOut)}</span>
      <span aria-hidden> · </span>
      {t("waiting")} <span className="font-semibold tabular-nums text-ink">{text(waiting)}</span>
    </p>
  );
}

export function HostPayoutsCard({ hostId, compact = false }: { hostId: string; /** /money › Accounts: only the account – "Payouts to", the bank and its state; no figures, no list (those live in "Payouts") */ compact?: boolean }) {
  const t = useTranslations("money.payouts");
  const f = useFormat();
  const text = useMoneyText();
  const shown = useShown();
  const store = useStore();
  const ctx = useHouseMoneyCtx();
  const needsInfoSim = useFeatureFlag("simulateOnboardingActionRequired");
  const [sheet, setSheet] = useState<"setup" | "fix" | "edit" | null>(null);
  const { last4 } = usePayoutAccount();
  const stays = store.stays.filter((s) => s.hostId === hostId && !s.isExample);
  const monies = ctx.ready ? stays.map((s) => ({ stay: s, money: ctx.of(s) })) : [];
  const account = hostAccountOf(hostId);
  const me = findUser(store, hostId);
  const verification = verificationOf(me);
  // The account from this visit's engine, else what the profile knows (mock data, an earlier setup).
  const status = account?.status ?? verification.payoutStatus ?? "not_started";
  // "Verified" step 2 (CLAUDE.md "Verifizierung in zwei Stufen"): the profile follows the account – payouts_ready once it's ready.
  const isMe = store.currentUserId === hostId;
  const { updateCurrentUser } = store;
  useEffect(() => {
    if (!isMe || !account || account.status === verification.payoutStatus) return;
    updateCurrentUser({ verified: true, verification: { ...verification, level: account.status === "verified" ? "payouts_ready" : "verified", payoutStatus: account.status } });
  }, [isMe, account, verification, updateCurrentUser]);
  const kind = stays.some((s) => (s.hostFeePerPerson ?? 0) > 0) ? "hosted" : "crew";
  const firstDeposit = monies.some(({ money }) => money.state.ledger.some((e) => e.type === "deposit" && e.status === "succeeded"));
  const paidOut = monies.map(({ money }) => ({ amount: sumOf(money, ["release_to_host"]), currency: money.state.plan.currency }));
  const waiting = monies.map(({ money }) => ({ amount: money.summary().held, currency: money.state.plan.currency }));
  // The next payout: the House with money held that moves in next – 24 h after move-in.
  const next = monies
    .filter(({ money }) => money.summary().held > 0 && money.state.status !== "ended")
    .map(({ stay, money }) => ({ stay, amount: money.summary().held, currency: money.state.plan.currency, at: new Date(Date.parse(money.state.movedInAt ?? `${stay.startDate}T15:00:00.000Z`) + 24 * HOUR).toISOString() }))
    .sort((a, b) => a.at.localeCompare(b.at))[0];
  const history = monies
    .flatMap(({ stay, money }) => money.state.ledger.filter((e) => e.type === "release_to_host" && e.status === "succeeded").map((e) => ({ ...e, title: stay.shortName ?? stay.title })))
    .sort((a, b) => b.at.localeCompare(a.at))
    .slice(0, 6);
  const finish = async (details: PayoutDetails) => {
    if (sheet === "fix") await resolveHostAccount(hostId);
    else if (sheet === "edit") {
      // A new bank account – the account itself stays as it is (mock).
    } else {
      await finishHostOnboarding({ userId: hostId, country: details.country || (me?.country ?? ""), currency: stays[0]?.currency ?? "EUR", kind }, needsInfoSim);
      if (isMe && details.taxId) updateCurrentUser({ verification: { ...verificationOf(me), taxId: details.taxId } });
    }
    setSheet(null);
  };
  const stateCapsule = (
    <span className={cn("rounded-full px-3 py-1 text-small font-semibold", status === "verified" ? "bg-ink text-inverse" : "bg-(--fill) text-ink")} data-payout-state={status}>
      {t(`state.${STATE_KEY[status]}`)}
    </span>
  );
  const sheetEl = (
    <Sheet open={sheet !== null} onClose={() => setSheet(null)} title={sheet === "fix" ? t("fixTitle") : sheet === "edit" ? t("editTitle") : t("setupTitle")} narrow>
      {sheet && (
        <div className="flex flex-col gap-4">
          {kind === "crew" && sheet === "setup" && <p className="rounded-2xl bg-(--fill) px-4 py-3 text-small text-ink">{t("crewNote")}</p>}
          <PayoutOnboardingSlot onDone={finish} only={sheet === "setup" ? undefined : "bank"} skipId={isVerified(me)} taxId={kind === "hosted"} prefill={{ name: me?.name ?? "", birthDate: me?.birthDate ?? "", country: me?.country ?? "" }} />
        </div>
      )}
    </Sheet>
  );
  // The bank account in ONE place (CLAUDE.md "/money ohne Doppelungen"): a compact group of rows – the bank ••1234 · Edit and the state; with
  // "Needs info" a row "One more thing is needed · Add it"; not set up yet: the way to set it up (once the first deposit is in).
  if (compact)
    return (
      <div data-host-payouts className="flex min-w-0 flex-col">
        <span className="text-small text-muted">{t("payoutsTo")}</span>
        {status === "not_started" ? (
          <div className="flex min-h-12 items-center justify-between gap-3">
            {firstDeposit ? (
              <button type="button" onClick={() => setSheet("setup")} className="text-body font-semibold text-ink underline-offset-4 hover:underline">
                {t("setUpShort")}
              </button>
            ) : (
              <span className="text-body text-muted">{t("later")}</span>
            )}
            {stateCapsule}
          </div>
        ) : (
          <div className="flex min-h-12 items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-body text-ink">
              {t("bankLine", { last4: last4 ?? "1234" })}
              <span aria-hidden className="text-muted">·</span>
              <button type="button" onClick={() => setSheet("edit")} className="font-semibold underline-offset-4 hover:underline">
                {t("edit")}
              </button>
            </span>
            {stateCapsule}
          </div>
        )}
        {status === "restricted" && (
          <div className="flex min-h-12 items-center gap-2 border-t border-ink/6 text-body text-ink">
            {t("needsMore")}
            <span aria-hidden className="text-muted">·</span>
            <button type="button" onClick={() => setSheet("fix")} className="font-semibold underline-offset-4 hover:underline">
              {t("addIt")}
            </button>
          </div>
        )}
        {status === "pending" && <p className="border-t border-ink/6 pt-3 text-small text-muted">{t("inReviewText")}</p>}
        {sheetEl}
      </div>
    );
  return (
    <Card
      title={t("title")}
      aside={
        <span className={cn("rounded-full px-3 py-1 text-small font-semibold", status === "verified" ? "bg-ink text-inverse" : "bg-(--fill) text-ink")} data-payout-state={status}>
          {t(`state.${STATE_KEY[status]}`)}
        </span>
      }
    >
      <div data-host-payouts className="flex flex-col gap-4">
        <NotificationBannerSlot needsInfo={status === "restricted"} onFix={() => setSheet("fix")} />
        {status === "not_started" &&
          (firstDeposit ? (
            <div className="flex flex-col gap-3">
              <p className="text-body text-ink">{t("firstDeposit")}</p>
              <Button variant="brand" className="w-fit" onClick={() => setSheet("setup")}>
                {t("setUp")}
              </Button>
              {kind === "crew" && <p className="text-small text-muted">{t("crewNote")}</p>}
            </div>
          ) : (
            <p className="text-body text-muted">{t("later")}</p>
          ))}
        {status === "pending" && <p className="text-body text-muted">{t("inReviewText")}</p>}
        {status === "verified" && <p className="text-body text-muted">{t("readyText")}</p>}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          <Figure label={t("paidOut")} value={text(paidOut)} />
          <Figure label={t("waiting")} value={text(waiting)} />
          <Figure label={t("next")} value={next ? `${shown(next.amount, next.currency).main} · ${f.day(next.at)}` : "–"} />
        </div>
        {history.length > 0 && (
          <div className="flex flex-col">
            <p className="text-small font-semibold text-ink">{t("history")}</p>
            <ul className="flex flex-col">
              {history.map((e) => (
                <li key={`${e.houseId}-${e.id}`} className="flex items-baseline justify-between gap-3 border-t border-ink/6 py-2 first:border-t-0">
                  <span className="min-w-0 truncate text-body text-ink">
                    {e.title} <span className="text-small text-muted">· {f.day(e.at)}</span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block text-body tabular-nums text-ink">{shown(e.amount, e.currency).main}</span>
                    {shown(e.amount, e.currency).original && <span className="block text-small tabular-nums text-muted">≈ {shown(e.amount, e.currency).original}</span>}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <Sheet open={sheet !== null} onClose={() => setSheet(null)} title={sheet === "fix" ? t("fixTitle") : t("setupTitle")} narrow>
        {sheet && (
          <div className="flex flex-col gap-4">
            {kind === "crew" && sheet === "setup" && <p className="rounded-2xl bg-(--fill) px-4 py-3 text-small text-ink">{t("crewNote")}</p>}
            <PayoutOnboardingSlot onDone={finish} only={sheet === "fix" ? "bank" : undefined} skipId={isVerified(me)} taxId={kind === "hosted"} prefill={{ name: me?.name ?? "", birthDate: me?.birthDate ?? "", country: me?.country ?? "" }} />
          </div>
        )}
      </Sheet>
    </Card>
  );
}

/** One House's money for the host. */
export function HouseMoneyOverview({ stay }: { stay: Stay }) {
  const t = useTranslations("money.house");
  const f = useFormat();
  const money = useHouseMoney(stay);
  if (!money) return null;
  const c = money.state.plan.currency;
  const refunds = sumOf(money, ["refund", "late_join_credit"]);
  const paidIn = sumOf(money, ["deposit", "rest", "host_fee", "simpulo_fee"]) - refunds;
  const { held, released, fees } = money.summary();
  const hostFee = sumOf(money, ["host_fee"]);
  // What the host earns from what they offer (CLAUDE.md "I offer something – Alltag und Wahl"): the host fees after Simpulo's share; when
  // that reaches the host's own share of the rent: "Your stay is covered 🎉".
  const earned = Math.round(hostFee * (1 - FEE_MODEL.hostFeeCommissionPercent / 100));
  const ownShare = estimatedShare(money.state.plan, money.state.plan.places[0] ?? "standard");
  return (
    <Card title={t("title")}>
      <div data-house-money className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Figure label={t("paidIn")} value={f.price(paidIn, c)} />
        <Figure label={t("paidOut")} value={f.price(released, c)} />
        <Figure label={t("waiting")} value={f.price(held, c)} />
        <Figure label={t("fee")} value={f.price(fees, c)} />
        {(money.state.plan.hostFeePerPerson > 0 || (money.state.plan.extras?.length ?? 0) > 0) && <Figure label={t("fromOffer")} value={f.price(earned, c)} />}
      </div>
      {(money.state.plan.hostFeePerPerson > 0 || (money.state.plan.extras?.length ?? 0) > 0) && earned > 0 && earned >= ownShare && (
        <p data-stay-covered className="text-body font-semibold text-ink">
          {t("covered")}
        </p>
      )}
      <p className="text-small text-muted">{t("how")}</p>
    </Card>
  );
}

/** "Book the place": the conditions, the proof; then the deposits go to the host. */
export function BookPlaceCard({ stay }: { stay: Stay }) {
  const t = useTranslations("money.book");
  const f = useFormat();
  const store = useStore();
  const money = useHouseMoney(stay);
  const [proof, setProof] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!money || money.state.status === "ended" || money.state.status === "living") return null;
  const s = money.state;
  const booked = s.status !== "planning" && s.status !== "crew_joining";
  const crewIn = 1 + s.members.filter((m) => m.status === "in").length;
  const accepted = store.joinRequests.filter((r) => r.stayId === stay.id && r.status === "accepted" && r.userId !== stay.hostId).map((r) => r.userId);
  const depositsIn = accepted.length > 0 && accepted.every((id) => s.members.some((m) => m.userId === id && m.status === "in"));
  const crewOk = crewIn >= s.plan.minCrew;
  const book = async () => {
    setBusy(true);
    const r = await moneyAct(() => money.bookPlace(proof, nowIso()));
    setBusy(false);
    setError(r.ok ? null : t(`error.${r.reason === "min_crew" || r.reason === "no_proof" ? r.reason : "other"}`));
  };
  if (booked)
    return (
      <Card title={t("title")}>
        <p className="text-body font-semibold text-ink" data-place-booked>
          {t("released")}
        </p>
        <p className="text-small text-muted">{t("releasedText", { amount: f.price(money.summary().released, s.plan.currency) })}</p>
      </Card>
    );
  return (
    <Card title={t("title")}>
      <ul className="flex flex-col gap-1.5" data-book-place>
        <Cond ok={crewOk} label={t("minCrew", { n: crewIn, min: s.plan.minCrew })} />
        <Cond ok={depositsIn} label={t("deposits")} />
      </ul>
      <label className="press flex cursor-pointer items-center gap-3 rounded-2xl bg-(--fill) px-4 py-3">
        <FileUp aria-hidden className="size-5 shrink-0 text-ink" />
        <span className="min-w-0 flex-1 truncate text-body text-ink">{proof || t("upload")}</span>
        <input type="file" accept="image/*,application/pdf" className="sr-only" onChange={(e) => setProof(e.target.files?.[0]?.name ?? "")} />
      </label>
      {error && (
        <p role="alert" className="text-small text-(--danger)">
          {error}
        </p>
      )}
      <Button variant="brand" className="w-fit" disabled={busy || !crewOk || !depositsIn || !proof} onClick={() => void book()}>
        {t("action")}
      </Button>
      <p className="text-small text-muted">{t("text")}</p>
    </Card>
  );
}

function Cond({ ok, label }: { ok: boolean; label: string }) {
  return (
    <li className="flex items-center gap-2 text-body text-ink">
      {ok ? <Check aria-hidden className="size-4" /> : <Circle aria-hidden className="size-4 text-muted" />}
      <span className={ok ? "" : "text-muted"}>{label}</span>
    </li>
  );
}

/** Manage › Money of a House: book the place, the House's money, the payouts. */
export function HostMoneyPanel({ stay }: { stay: Stay }) {
  return (
    <div className="flex flex-col gap-4">
      <BookPlaceCard stay={stay} />
      <HouseMoneyOverview stay={stay} />
      <HostPayoutsCard hostId={stay.hostId} />
    </div>
  );
}
