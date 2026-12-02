"use client";

import { hasRoomTiers } from "@/components/stay/useRoomPrices";
import type { RoomTier } from "@/config/houses";
import { roomPriceFor } from "@/lib/houses/pricing";
import { useRooms } from "@/lib/houses/useRooms";
import { useRoomFactors } from "@/lib/houses/useRoomFactors";
import { ChevronDown } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useMemo, useState, type ReactNode } from "react";
import { PaymentFieldSlot, type PaidWith } from "@/components/payments/Slots";
import { Button } from "@/components/ui/ActionButton";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { Sheet } from "@/components/ui/Sheet";
import { CHECKOUT_POLICY } from "@/config/checkout";
import { FEE_MODEL } from "@/config/policies";
import { useFormat } from "@/i18n/format";
import type { CheckoutQuote, RoomShare } from "@/lib/checkout";
import { clockNow } from "@/lib/clock";
import { readFeatureFlag } from "@/lib/featureFlags";
import { houseTypeOf, offerOf } from "@/lib/houseModel";
import { crewThreadId } from "@/lib/links";
import { balanceOf, capFor, feeOf, moveInQuote, type HouseMoney } from "@/lib/payments/money";
import { mockEngine, moneyAct, tierOf } from "@/lib/payments/money/client";
import { useHouseMoney } from "@/lib/payments/money/useHouseMoney";
import { useRequireVerified } from "@/lib/verification";
import { findUser, getMyPayment, useStore } from "@/lib/store";
import type { CheckoutRecord, Payment, Stay, User } from "@/lib/types";
import { cn, firstName } from "@/lib/utils";

const nowIso = () => new Date(clockNow()).toISOString();

type Step = "intro" | "pay" | "done";
type Quote = CheckoutQuote & { depositPercent: number };

/**
 * The move-in sheet (CLAUDE.md "Move-in-Blatt", "Geld-Oberflächen"): the one place to pay – a 440px window on desktop, a sheet from below on
 * phones, over the House page. Three steps in the same sheet: what it costs (crew faces, "Move in with …", your share, "How it adds up",
 * today's deposit) → the payment (<PaymentFieldSlot/>) → "You're in!". Every number comes from the House's money (HouseMoney), every
 * payment goes through it. `rest`: the start check's rest, same sheet.
 */
export function MoveInSheet({ stay, open, onClose, rest = false }: { stay: Stay; open: boolean; onClose: () => void; rest?: boolean; returnedIntent?: string | null; prefillCard?: string | null }) {
  const t = useTranslations("moveIn");
  return (
    <Sheet open={open} onClose={onClose} title={rest ? t("restTitle") : t("title")} narrow>
      {open && <MoveInFlow stay={stay} rest={rest} onClose={onClose} />}
    </Sheet>
  );
}

/** Dev "Payment fails" (Dev menu › Scenario): the next charge of the mock engine is declined. */
function armFailure(op: "createGuestPayment" | "chargeSavedMethod") {
  if (readFeatureFlag("simulatePaymentFailure")) mockEngine()?.failNext(op, 1, "card_declined");
}

function MoveInFlow({ stay, rest, onClose }: { stay: Stay; rest: boolean; onClose: () => void }) {
  const t = useTranslations("moveIn");
  const store = useStore();
  const me = store.currentUserId ?? "";
  const payment = getMyPayment(store, stay.id);
  const myRequest = store.joinRequests.find((r) => r.stayId === stay.id && r.userId === me && r.status === "accepted");
  const money = useHouseMoney(stay);
  const rooms = useRooms(stay);
  const factors = useRoomFactors();
  const room = useMemo((): RoomShare | undefined => {
    if (!hasRoomTiers(stay)) return undefined;
    const p = roomPriceFor(stay, rooms, me, factors);
    return p && { label: p.room.label, tier: p.room.tier ?? "standard", factor: p.factor, share: p.share, cap: p.cap, estimate: p.estimate };
  }, [stay, rooms, me, factors]);
  const [step, setStep] = useState<Step>("intro");
  const f = useFormat();
  const requireVerified = useRequireVerified();
  if (step === "done") return <Done stay={stay} rest={rest} onClose={onClose} />;
  if (!money) return null;
  if (stay.hostId === me || (!payment && !myRequest)) return <p className="text-body text-muted">{t("notYours")}</p>;
  const tier = tierOf(stay, me, store.joinRequests, factors);
  const member = { tier, from: myRequest?.from ?? stay.startDate, to: myRequest?.to ?? stay.endDate };
  const mq = moveInQuote(money.state.plan, member, nowIso().slice(0, 10));
  const quote: Quote = {
    currency: mq.currency,
    rentTotal: mq.rentTotal,
    people: mq.people,
    share: mq.share,
    hostFee: mq.hostFee,
    fee: mq.fee,
    total: mq.total,
    max: mq.max,
    estimated: stay.accommodationStatus !== "locked" || Boolean(stay.rooms?.length),
    hosted: houseTypeOf(stay) === "hosted",
    offer: offerOf(stay)?.text ?? null,
    deposit: mq.today,
    rest: mq.rest,
    restOn: mq.restOn,
    depositPercent: mq.depositPercent,
    ...(room && { room }),
  };
  if (rest) return <RestFlow money={money} payment={payment} step={step} setStep={setStep} />;
  if (payment?.status === "paid" || money.state.members.some((m) => m.userId === me && m.status === "in")) return <p className="text-body text-muted">{t("alreadyPaid")}</p>;
  if (step === "pay")
    return (
      <PayStep
        cta={t("moveInPay", { amount: f.price(quote.deposit, quote.currency) })}
        onBack={() => setStep("intro")}
        onSubmit={async (paidWith) => {
          armFailure("createGuestPayment");
          const r = await moneyAct(() => money.accept({ userId: me, ...member, acceptedAt: nowIso() }, nowIso()));
          if (!r.ok) return t("declined");
          const ref = money.state.ledger.findLast((e) => e.userId === me && e.type === "deposit")?.providerRef ?? "";
          store.payDeposit(stay.id, recordOf(quote, ref, paidWith));
          setStep("done");
          return null;
        }}
      />
    );
  // "Verified" step 1 before the first payment (CLAUDE.md "Verifizierung in zwei Stufen"): the check opens over the sheet, then the payment.
  return <Intro stay={stay} quote={quote} onNext={() => requireVerified(() => setStep("pay"))} />;
}


/** The crew's faces (host first) and "you" at the end. */
function Faces({ people, me }: { people: User[]; me?: User }) {
  const t = useTranslations("moveIn");
  return (
    <div className="flex items-start justify-center">
      <span className="flex -space-x-3">
        {people.slice(0, 5).map((u) => (
          <PersonPhoto key={u.id} src={u.photos[0]} alt={firstName(u)} size={48} className="size-12 ring-3 ring-(--glass-solid)" />
        ))}
      </span>
      {me && (
        <span className="-ml-3 flex flex-col items-center">
          <PersonPhoto src={me.photos[0]} alt={t("you")} size={48} className="size-12 ring-3 ring-(--glass-solid)" />
          <span className="mt-1 text-small text-muted">{t("you")}</span>
        </span>
      )}
    </div>
  );
}

function useCrew(stay: Stay) {
  const store = useStore();
  const me = store.currentUserId ?? "";
  const ids = [stay.hostId, ...store.joinRequests.filter((r) => r.stayId === stay.id && r.status === "accepted" && r.userId !== me && r.userId !== stay.hostId).map((r) => r.userId)];
  const people = ids.flatMap((id) => findUser(store, id) ?? []);
  const names = new Intl.ListFormat("en", { type: "conjunction" }).format(people.slice(0, 3).map(firstName).concat(people.length > 3 ? [`${people.length - 3} more`] : []));
  return { people, names, me: findUser(store, me) };
}

function Line({ label, sub, value, strong = false, muted = false }: { label: ReactNode; sub?: ReactNode; value: ReactNode; strong?: boolean; muted?: boolean }) {
  return (
    <div className={cn("flex items-baseline justify-between gap-4", strong ? "text-body font-semibold text-ink" : muted ? "text-small text-muted" : "text-body text-ink")}>
      <span className="min-w-0">
        {label}
        {sub && <span className="block text-small font-normal text-muted">{sub}</span>}
      </span>
      <span className="shrink-0 tabular-nums">{value}</span>
    </div>
  );
}

/** Step 1: faces, "Move in with …", your share large, the Crew House note, "How it adds up", today's deposit, "Move in". */
function Intro({ stay, quote, onNext }: { stay: Stay; quote: Quote; onNext: () => void }) {
  const t = useTranslations("moveIn");
  const f = useFormat();
  const { people, names, me } = useCrew(stay);
  const host = people[0];
  const money = (n: number) => f.price(n, quote.currency);
  const pronoun = host?.gender === "woman" ? "she" : host?.gender === "man" ? "he" : "other";
  return (
    <div className="flex flex-col gap-5" data-move-in="intro">
      <Faces people={people} me={me} />
      <p className="text-center text-body text-ink">{t("with", { names })}</p>
      <div className="text-center">
        <p className="text-small text-muted">{t("yourShare")}</p>
        <p className="flex items-baseline justify-center gap-1.5">
          <span className="text-display tabular-nums text-ink">{money(quote.total)}</span>
          <span className="text-body text-muted">{quote.estimated ? t("perStayEst") : t("perStay")}</span>
        </p>
      </div>
      {!quote.hosted && host && <p className="mx-auto w-fit rounded-full bg-(--fill) px-4 py-2 text-center text-small text-ink">{t("earnsNothing", { host: firstName(host), pronoun })}</p>}
      <AddsUp stay={stay} quote={quote} host={host} />
      <p className="text-center text-body text-ink">{quote.rest > 0 ? t("todayOnly", { amount: money(quote.deposit), date: f.day(quote.restOn) }) : t("todayAll", { amount: money(quote.deposit) })}</p>
      <Button variant="brand" className="w-full" onClick={onNext} data-move-in-next>
        {t("moveIn")}
      </Button>
      <Rules restOn={quote.restOn} />
    </div>
  );
}

/** "How it adds up ⌄": rent ÷ people, the host's offer (Hosted), Simpulo 10 %, the sum, never more than, deposit and rest. */
function AddsUp({ stay, quote, host }: { stay: Stay; quote: Quote; host?: User }) {
  const t = useTranslations("moveIn");
  const tRooms = useTranslations("roomPrices");
  const f = useFormat();
  const money = (n: number) => f.price(n, quote.currency);
  const offer = offerOf(stay);
  return (
    <details className="group rounded-2xl bg-(--fill) px-4 py-3">
      <summary className="flex cursor-pointer list-none items-center justify-between text-body font-semibold text-ink">
        {t("addsUp")}
        <ChevronDown aria-hidden className="size-4 transition-transform group-open:rotate-180" />
      </summary>
      <div className="mt-3 flex flex-col gap-2.5">
        {quote.room && !quote.room.estimate ? (
          <Line label={tRooms("addsUpRoom", { room: quote.room.label, tier: tRooms(`tiers.${quote.room.tier as RoomTier}`), factor: quote.room.factor.toFixed(2) })} sub={tRooms("addsUpRoomText")} value={money(quote.share)} />
        ) : (
          <Line label={t("rent", { total: money(quote.rentTotal), people: quote.people })} value={money(quote.share)} />
        )}
        {quote.hosted && quote.hostFee > 0 && <Line label={`${offer?.emoji ?? "✨"} ${t("hostOffer", { host: host ? firstName(host) : "", offer: offer?.text ?? t("offerFallback") })}`} sub={offer?.details} value={money(quote.hostFee)} />}
        <Line label={t("simpulo", { percent: FEE_MODEL.serviceFeePercent })} value={money(quote.fee)} />
        <span aria-hidden className="h-px bg-ink/8" />
        <Line strong label={quote.estimated ? t("sumEst") : t("sum")} value={money(quote.total)} />
        {quote.max && <Line muted label={t("neverMore")} value={money(quote.max)} />}
        <Line muted label={t("deposit", { percent: quote.depositPercent })} value={money(quote.deposit)} />
        {quote.rest > 0 && <Line muted label={t("restOn", { date: f.day(quote.restOn) })} value={money(quote.rest)} />}
      </div>
    </details>
  );
}

/** "By moving in you agree to the cancellation rules." – the rules unfold under the small link; no tick box. */
function Rules({ restOn }: { restOn: string }) {
  const t = useTranslations("moveIn");
  const f = useFormat();
  const [open, setOpen] = useState(false);
  return (
    <div className="text-center text-small text-muted">
      <p>{t("agree")}</p>
      <button type="button" className="mt-1 font-semibold text-ink underline-offset-4 hover:underline" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        {t("rules")}
      </button>
      {open && (
        <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 text-left">
          <li>{t("rule48h", { hours: CHECKOUT_POLICY.fullRefundHours })}</li>
          <li>{t("ruleKept")}</li>
          <li>{t("ruleStartCheck", { date: f.day(restOn) })}</li>
          <li>{t("ruleHost")}</li>
        </ul>
      )}
    </div>
  );
}

/** What the payment becomes on the store's record – the rest of the app (Your houses, the chat's rent card) reads it. */
function recordOf(quote: Quote, ref: string, paidWith: PaidWith): CheckoutRecord {
  return {
    mode: "mock",
    total: quote.total,
    fee: quote.fee,
    hostFee: quote.hostFee,
    max: quote.max,
    estimated: quote.estimated,
    deposit: quote.deposit,
    depositPaidAt: nowIso(),
    intentId: ref,
    method: { kind: paidWith.kind, ...(paidWith.last4 && { last4: paidWith.last4 }) },
    reusable: true,
    restOn: quote.restOn,
    rest: quote.rest,
    restStatus: quote.rest > 0 ? "scheduled" : "paid",
  };
}

/** The rest (same sheet): "Final price is in – €x, less than the max 🙌", what's paid, due now; then the payment. From the ledger. */
function RestFlow({ money, payment, step, setStep }: { money: HouseMoney; payment: Payment | undefined; step: Step; setStep: (s: Step) => void }) {
  const t = useTranslations("moveIn");
  const f = useFormat();
  const store = useStore();
  const me = store.currentUserId ?? "";
  const member = money.state.members.find((m) => m.userId === me && m.status === "in");
  const owed = money.owed(me);
  if (!member || owed.total <= 0) return <p className="text-body text-muted">{t("nothingToPay")}</p>;
  const plan = money.state.plan;
  const b = balanceOf(money.state.ledger, me);
  const paid = b.rent + b.hostFee + b.fees;
  const final = paid + owed.total;
  const cap = capFor(plan, member);
  const max = cap + plan.hostFeePerPerson + feeOf(plan, cap);
  const amount = (n: number) => f.price(n, plan.currency);
  if (step === "pay")
    return (
      <PayStep
        cta={t("payRest", { amount: amount(owed.total) })}
        onBack={() => setStep("intro")}
        onSubmit={async () => {
          armFailure("createGuestPayment");
          const r = await moneyAct(() => money.payRest(me, nowIso()));
          if (!r.ok) return t("declined");
          if (payment?.checkout) store.updateCheckout(payment.id, { restStatus: "paid", restPaidAt: nowIso(), restIntentId: money.state.ledger.findLast((e) => e.userId === me && e.type === "rest")?.providerRef, rest: owed.total }, "restPaid", amount(final));
          setStep("done");
          return null;
        }}
      />
    );
  return (
    <div className="flex flex-col gap-5" data-move-in="rest">
      <p className="text-center text-h3 text-ink">{final < max ? t("finalLess", { amount: amount(final) }) : t("final", { amount: amount(final) })}</p>
      <div className="flex flex-col gap-2.5 rounded-2xl bg-(--fill) px-4 py-3">
        <Line label={t("finalPrice")} value={amount(final)} />
        <Line muted label={t("depositPaid")} value={`− ${amount(paid)}`} />
        <span aria-hidden className="h-px bg-ink/8" />
        <Line strong label={t("dueNow")} value={amount(owed.total)} />
      </div>
      <Button variant="brand" className="w-full" onClick={() => setStep("pay")} data-move-in-next>
        {t("payRest", { amount: amount(owed.total) })}
      </Button>
    </div>
  );
}

/** Step 2: the payment – the slot (the mock's field now; TODO(stripe): the Payment Element in the slot). */
function PayStep({ cta, onBack, onSubmit }: { cta: string; onBack: () => void; onSubmit: (paidWith: PaidWith) => Promise<string | null> }) {
  const t = useTranslations("moveIn");
  return (
    <div className="flex flex-col gap-4" data-move-in="pay">
      <button type="button" onClick={onBack} className="w-fit text-small font-semibold text-muted hover:text-ink">
        {t("back")}
      </button>
      <PaymentFieldSlot cta={cta} onSubmit={onSubmit} />
    </div>
  );
}

/** Step 3: "🎉 You're in!", the crew, "{Names} can't wait 👋", the money-safe box, "Say hi in chat" – with a little confetti, once. */
function Done({ stay, rest, onClose }: { stay: Stay; rest: boolean; onClose: () => void }) {
  const t = useTranslations("moveIn");
  const router = useRouter();
  const { people, names, me } = useCrew(stay);
  return (
    <div className="relative flex flex-col items-center gap-5 text-center" data-move-in="done">
      <Confetti />
      <p className="text-h1 text-ink">{rest ? t("paidInFull") : t("youreIn")}</p>
      <Faces people={people} me={me} />
      <p className="text-body text-ink">{t("cantWait", { names })}</p>
      <p className="rounded-2xl bg-(--fill) px-4 py-3 text-left text-small text-ink">{t("safe")}</p>
      <Button
        variant="brand"
        className="w-full"
        onClick={() => {
          onClose();
          router.push(`/messages?id=${crewThreadId(stay.id)}`);
        }}
      >
        {t("sayHi")}
      </Button>
    </div>
  );
}

/** A light confetti burst, once – nothing with "reduce motion" (globals.css .confetti). Colours from the card tokens. */
const CONFETTI_COLORS = ["var(--brand-action)", "var(--card-icon-green)", "var(--card-icon-blue)", "var(--card-icon-pink)", "var(--card-icon-orange)"];
function Confetti() {
  const bits = useMemo(() => Array.from({ length: 28 }, (_, i) => ({ left: (i * 37) % 100, delay: (i % 7) * 40, drift: ((i * 53) % 60) - 30, turn: (i * 47) % 360, color: CONFETTI_COLORS[i % CONFETTI_COLORS.length] })), []);
  return (
    <span aria-hidden className="confetti pointer-events-none absolute inset-x-0 -top-6 h-0">
      {bits.map((b, i) => (
        <span key={i} className="confetti-bit" style={{ left: `${b.left}%`, animationDelay: `${b.delay}ms`, backgroundColor: b.color, ["--drift" as string]: `${b.drift}px`, ["--turn" as string]: `${b.turn}deg` }} />
      ))}
    </span>
  );
}
