"use client";

import { hasRoomTiers } from "@/components/stay/useRoomPrices";
import type { RoomTier } from "@/config/houses";
import { roomPriceFor } from "@/lib/houses/pricing";
import { useRooms } from "@/lib/houses/useRooms";
import { useRoomFactors } from "@/lib/houses/useRoomFactors";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { loadStripe, type Appearance, type Stripe } from "@stripe/stripe-js";
import { ChevronDown, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/ActionButton";
import { inputStyles } from "@/components/ui/Input";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { Sheet } from "@/components/ui/Sheet";
import { CHECKOUT_POLICY, TEST_CARDS } from "@/config/checkout";
import { FEE_MODEL } from "@/config/policies";
import { useFormat } from "@/i18n/format";
import { checkoutQuote, type CheckoutQuote, type RoomShare } from "@/lib/checkout";
import { clockNow } from "@/lib/clock";
import { offerOf } from "@/lib/houseModel";
import { crewThreadId } from "@/lib/links";
import { createIntent, isReusable, mockConfirm, publishableKey, readIntent, useCheckoutMode, type CheckoutMode, type MockMethod } from "@/lib/payments/checkout";
import { stripeAppearance } from "@/lib/payments/stripeAppearance";
import { findUser, getMyPayment, useStore } from "@/lib/store";
import type { CheckoutRecord, Payment, Stay, User } from "@/lib/types";
import { cn, firstName } from "@/lib/utils";
import { ApplePayButton, GooglePayButton } from "./WalletButtons";

const todayOf = () => new Date(clockNow()).toISOString().slice(0, 10);
let stripePromise: Promise<Stripe | null> | null = null;
const getStripe = () => (stripePromise ??= loadStripe(publishableKey() ?? ""));

type Step = "intro" | "pay" | "done";
type PaidInfo = { intentId: string; customerId?: string; methodId?: string; method: CheckoutRecord["method"]; reusable: boolean; failsLater?: boolean };

/**
 * The move-in sheet (CLAUDE.md "Move-in-Blatt"): the one place to pay – a 440px window on desktop, a sheet from below on phones, over the
 * House page. Three steps in the same sheet: what it costs (crew faces, "Move in with …", your share, "How it adds up", today's deposit) →
 * the payment (wallets on top, then card, SEPA, more – Stripe's Payment Element in test mode, the mock without keys) → "You're in!".
 * `rest`: the start check's rest, same sheet. `returnedIntent`: back from a redirecting payment method (Stripe test mode).
 */
export function MoveInSheet({ stay, open, onClose, rest = false, returnedIntent = null, prefillCard = null }: { stay: Stay; open: boolean; onClose: () => void; rest?: boolean; returnedIntent?: string | null; prefillCard?: string | null }) {
  const t = useTranslations("moveIn");
  return (
    <Sheet open={open} onClose={onClose} title={rest ? t("restTitle") : t("title")} narrow>
      {open && <MoveInFlow stay={stay} rest={rest} onClose={onClose} returnedIntent={returnedIntent} prefillCard={prefillCard} />}
    </Sheet>
  );
}

function MoveInFlow({ stay, rest, onClose, returnedIntent, prefillCard }: { stay: Stay; rest: boolean; onClose: () => void; returnedIntent: string | null; prefillCard: string | null }) {
  const t = useTranslations("moveIn");
  const store = useStore();
  const me = store.currentUserId ?? "";
  const payment = getMyPayment(store, stay.id);
  const accepted = store.joinRequests.some((r) => r.stayId === stay.id && r.userId === me && r.status === "accepted");
  const today = todayOf();
  // Price per room by tier (CLAUDE.md "Preis pro Zimmer über Stufen"): the payer's room sets the share – until a payment holds what was agreed.
  const rooms = useRooms(stay);
  const factors = useRoomFactors();
  const room = useMemo((): RoomShare | undefined => {
    if (!hasRoomTiers(stay)) return undefined;
    const p = roomPriceFor(stay, rooms, me, factors);
    return p && { label: p.room.label, tier: p.room.tier ?? "standard", factor: p.factor, share: p.share, cap: p.cap, estimate: p.estimate };
  }, [stay, rooms, me, factors]);
  const agreed = payment?.checkout || !room ? payment : null;
  const quote = useMemo(() => checkoutQuote(stay, agreed, today, room), [stay, agreed, today, room]);
  const [step, setStep] = useState<Step>(returnedIntent ? "pay" : "intro");
  const record = payment?.checkout;

  // Back from a redirecting method: record the intent once, then "You're in!".
  useEffect(() => {
    if (!returnedIntent || record || !store.sessionRestored) return;
    let live = true;
    void readIntent(returnedIntent).then((info) => {
      if (!live || !info || (info.status !== "succeeded" && info.status !== "processing")) return;
      store.payDeposit(stay.id, recordOf("stripe", quote, { intentId: returnedIntent, customerId: info.customerId ?? undefined, methodId: info.methodId ?? undefined, method: info.method, reusable: info.reusable }));
      setStep("done");
    });
    return () => {
      live = false;
    };
  }, [returnedIntent, record, store, stay.id, quote]);

  if (step === "done") return <Done stay={stay} rest={rest} onClose={onClose} />;
  if (stay.hostId === me || (!payment && !accepted)) return <p className="text-body text-muted">{t("notYours")}</p>;
  if (rest) {
    if (!record || record.restStatus === "paid") return <p className="text-body text-muted">{t("nothingToPay")}</p>;
    return <RestFlow stay={stay} payment={payment!} record={record} step={step} setStep={setStep} prefillCard={prefillCard} />;
  }
  if (payment?.status === "paid") return <p className="text-body text-muted">{t("alreadyPaid")}</p>;
  if (step === "pay")
    return (
      <PayStep
        stay={stay}
        amount={quote.deposit}
        currency={quote.currency}
        kind="deposit"
        prefillCard={prefillCard}
        onBack={() => setStep("intro")}
        onPaid={(mode, info) => {
          store.payDeposit(stay.id, recordOf(mode, quote, info));
          setStep("done");
        }}
      />
    );
  return <Intro stay={stay} quote={quote} onNext={() => setStep("pay")} />;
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
function Intro({ stay, quote, onNext }: { stay: Stay; quote: CheckoutQuote; onNext: () => void }) {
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
function AddsUp({ stay, quote, host }: { stay: Stay; quote: CheckoutQuote; host?: User }) {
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
        <Line muted label={t("deposit", { percent: CHECKOUT_POLICY.depositPercent })} value={money(quote.deposit)} />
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

/** What a paid intent becomes on the payment record. */
function recordOf(mode: CheckoutMode, quote: CheckoutQuote, paid: PaidInfo): CheckoutRecord {
  return {
    mode,
    total: quote.total,
    fee: quote.fee,
    hostFee: quote.hostFee,
    max: quote.max,
    estimated: quote.estimated,
    deposit: quote.deposit,
    depositPaidAt: new Date(clockNow()).toISOString(),
    intentId: paid.intentId,
    customerId: paid.customerId,
    methodId: paid.methodId,
    method: paid.method,
    reusable: paid.reusable,
    restOn: quote.restOn,
    rest: quote.rest,
    restStatus: quote.rest > 0 ? (paid.reusable ? "scheduled" : "link") : "paid",
    ...(paid.failsLater && { failsLater: true }),
  };
}

/** The rest (same sheet): "Final price is in – €x, less than the max 🙌", the deposit paid, due now; then the payment. */
function RestFlow({ stay, payment, record, step, setStep, prefillCard }: { stay: Stay; payment: Payment; record: CheckoutRecord; step: Step; setStep: (s: Step) => void; prefillCard: string | null }) {
  const t = useTranslations("moveIn");
  const f = useFormat();
  const store = useStore();
  const amount = record.rest ?? record.total - record.deposit;
  const final = record.deposit + amount;
  const money = (n: number) => f.price(n, stay.currency);
  if (step === "pay")
    return (
      <PayStep
        stay={stay}
        amount={amount}
        currency={stay.currency}
        kind="rest"
        prefillCard={prefillCard}
        onBack={() => setStep("intro")}
        onPaid={(_mode, info) => {
          store.updateCheckout(payment.id, { restStatus: "paid", restPaidAt: new Date(clockNow()).toISOString(), restIntentId: info.intentId, rest: amount }, "restPaid", money(final));
          setStep("done");
        }}
      />
    );
  return (
    <div className="flex flex-col gap-5" data-move-in="rest">
      <p className="text-center text-h3 text-ink">{record.max && final < record.max ? t("finalLess", { amount: money(final) }) : t("final", { amount: money(final) })}</p>
      <div className="flex flex-col gap-2.5 rounded-2xl bg-(--fill) px-4 py-3">
        <Line label={t("finalPrice")} value={money(final)} />
        <Line muted label={t("depositPaid")} value={`− ${money(record.deposit)}`} />
        <span aria-hidden className="h-px bg-ink/8" />
        <Line strong label={t("dueNow")} value={money(amount)} />
      </div>
      <Button variant="brand" className="w-full" onClick={() => setStep("pay")} data-move-in-next>
        {t("payRest", { amount: money(amount) })}
      </Button>
    </div>
  );
}

/** Step 2: the payment – Stripe's Payment Element (test mode) or the mock's own form; wallets on top. */
function PayStep({ stay, amount, currency, kind, prefillCard, onBack, onPaid }: { stay: Stay; amount: number; currency: string; kind: "deposit" | "rest"; prefillCard: string | null; onBack: () => void; onPaid: (mode: CheckoutMode, info: PaidInfo) => void }) {
  const t = useTranslations("moveIn");
  const mode = useCheckoutMode();
  return (
    <div className="flex flex-col gap-4" data-move-in="pay">
      <button type="button" onClick={onBack} className="w-fit text-small font-semibold text-muted hover:text-ink">
        {t("back")}
      </button>
      {mode === null ? <Waiting /> : mode === "stripe" ? <StripePay stay={stay} amount={amount} currency={currency} kind={kind} onPaid={(info) => onPaid("stripe", info)} /> : <MockPay amount={amount} currency={currency} showReuse={kind === "deposit"} prefillCard={prefillCard} onPaid={(info) => onPaid("mock", info)} />}
    </div>
  );
}

function Waiting() {
  const t = useTranslations("moveIn");
  return (
    <p className="flex items-center gap-3 text-small text-muted">
      <Loader2 aria-hidden className="size-4 animate-spin" />
      {t("loading")}
    </p>
  );
}

/** Stripe's Payment Element (test mode): an intent per open, wallets first; a redirecting method comes back to the House page (?pi=). */
function StripePay({ stay, amount, currency, kind, onPaid }: { stay: Stay; amount: number; currency: string; kind: "deposit" | "rest"; onPaid: (info: PaidInfo) => void }) {
  const t = useTranslations("moveIn");
  const store = useStore();
  const me = findUser(store, store.currentUserId ?? "");
  const [intent, setIntent] = useState<{ clientSecret: string; intentId: string; customerId: string } | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let live = true;
    void createIntent({ stayId: stay.id, userId: me?.id ?? "", amount, currency, kind, email: me?.email, metadata: { title: stay.title.slice(0, 80), from: stay.startDate, to: stay.endDate, room: stay.rooms?.length ? "room" : "house" } }).then((r) => {
      if (!live) return;
      if ("error" in r) setError(true);
      else setIntent(r);
    });
    return () => {
      live = false;
    };
  }, [stay.id, stay.title, stay.startDate, stay.endDate, stay.rooms?.length, me?.id, me?.email, amount, currency, kind]);
  const appearance = useMemo(() => (typeof document === "undefined" ? undefined : (stripeAppearance() as unknown as Appearance)), []);
  if (error) return <p className="text-small text-muted">{t("failed")}</p>;
  if (!intent) return <Waiting />;
  return (
    <Elements stripe={getStripe()} options={{ clientSecret: intent.clientSecret, appearance }}>
      <StripeForm stay={stay} amount={amount} currency={currency} reuse={kind === "deposit"} intent={intent} onPaid={onPaid} />
    </Elements>
  );
}

function StripeForm({ stay, amount, currency, reuse, intent, onPaid }: { stay: Stay; amount: number; currency: string; reuse: boolean; intent: { intentId: string; customerId: string }; onPaid: (info: PaidInfo) => void }) {
  const t = useTranslations("moveIn");
  const f = useFormat();
  const stripe = useStripe();
  const elements = useElements();
  const [method, setMethod] = useState("card");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async () => {
    if (!stripe || !elements) return;
    setBusy(true);
    setError(null);
    const back = `${window.location.origin}/house/${stay.slug}?movein=${stay.id}${reuse ? "" : "&rest=1"}&pi=${intent.intentId}`;
    const result = await stripe.confirmPayment({ elements, redirect: "if_required", confirmParams: { return_url: back } });
    if (result.error) {
      setBusy(false);
      return setError(result.error.type === "card_error" || result.error.type === "validation_error" ? (result.error.message ?? t("declined")) : t("failed"));
    }
    const info = await readIntent(intent.intentId);
    setBusy(false);
    if (!info || (info.status !== "succeeded" && info.status !== "processing")) return setError(t("declined"));
    onPaid({ intentId: intent.intentId, customerId: info.customerId ?? intent.customerId, methodId: info.methodId ?? undefined, method: info.method, reusable: info.reusable });
  };
  return (
    <div className="flex flex-col gap-4">
      <PaymentElement options={{ layout: "accordion", paymentMethodOrder: ["apple_pay", "google_pay", "card", "sepa_debit"] }} onChange={(e) => setMethod(e.value.type)} />
      {reuse && !isReusable(method) && <p className="text-small text-muted">{t("notReusable")}</p>}
      {error && <p role="alert" className="text-small text-(--danger)">{error}</p>}
      <Button variant="brand" className="w-full" disabled={busy || !stripe} onClick={submit}>
        {busy ? t("paying") : t("pay", { amount: f.price(amount, currency) })}
      </Button>
      <p className="text-center text-small text-muted">{t("testMode")}</p>
    </div>
  );
}

/** The mock's payment – the same order: Apple Pay / Google Pay on top, "or", then card · SEPA · more; Stripe's test numbers behave the same. */
function MockPay({ amount, currency, showReuse, prefillCard, onPaid }: { amount: number; currency: string; showReuse: boolean; prefillCard: string | null; onPaid: (info: PaidInfo) => void }) {
  const t = useTranslations("moveIn");
  const f = useFormat();
  const [kind, setKind] = useState<"card" | "sepa_debit" | "klarna">("card");
  const [number, setNumber] = useState<string>(() => TEST_CARDS.find((c) => c.id === prefillCard)?.number ?? (process.env.NODE_ENV === "production" ? "" : TEST_CARDS[0].number));
  const [iban, setIban] = useState<string>(TEST_CARDS.find((c) => c.id === "sepa")!.number);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const run = async (method: MockMethod) => {
    setBusy(method.kind);
    setError(null);
    const result = await mockConfirm(method);
    setBusy(null);
    if (result.status === "declined") return setError(t("declined"));
    onPaid({ intentId: result.intentId, customerId: "cus_mock", methodId: "pm_mock", method: result.method, reusable: result.reusable, failsLater: result.failsLater });
  };
  const label = t("pay", { amount: f.price(amount, currency) });
  return (
    <div className="flex flex-col gap-4" data-mock-pay>
      <div className="grid grid-cols-2 gap-2">
        <ApplePayButton label={`Apple Pay · ${label}`} busy={busy === "apple_pay"} disabled={busy !== null} onClick={() => void run({ kind: "apple_pay" })} />
        <GooglePayButton label={`Google Pay · ${label}`} busy={busy === "google_pay"} disabled={busy !== null} onClick={() => void run({ kind: "google_pay" })} />
      </div>
      <div className="flex items-center gap-3 text-small text-muted">
        <span className="h-px flex-1 bg-ink/10" />
        {t("or")}
        <span className="h-px flex-1 bg-ink/10" />
      </div>
      <div className="flex flex-wrap gap-2">
        {(["card", "sepa_debit", "klarna"] as const).map((k) => (
          <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={cn("press h-9 rounded-full px-4 text-small font-semibold transition-colors", kind === k ? "bg-ink text-inverse" : "bg-(--fill) text-ink hover:bg-ink/10")}>
            {t(`method.${k}`)}
          </button>
        ))}
      </div>
      {kind === "card" && <input aria-label={t("cardNumber")} placeholder={t("cardNumber")} inputMode="numeric" autoComplete="cc-number" value={number} onChange={(e) => setNumber(e.target.value)} className={inputStyles} data-card-number />}
      {kind === "sepa_debit" && <input aria-label={t("iban")} placeholder={t("iban")} value={iban} onChange={(e) => setIban(e.target.value)} className={inputStyles} />}
      {showReuse && !isReusable(kind) && <p className="text-small text-muted">{t("notReusable")}</p>}
      {error && <p role="alert" className="text-small text-(--danger)">{error}</p>}
      <Button variant="brand" className="w-full" disabled={busy !== null} onClick={() => void run(kind === "card" ? { kind, number } : kind === "sepa_debit" ? { kind, iban } : { kind })}>
        {busy && busy !== "apple_pay" && busy !== "google_pay" ? t("paying") : label}
      </Button>
      <p className="text-center text-small text-muted">{t("mockMode")}</p>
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
