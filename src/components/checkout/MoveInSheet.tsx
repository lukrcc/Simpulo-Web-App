"use client";

import { referralCreditOf } from "@/lib/referral";
import { convert, isCurrency } from "@/lib/currency";
import { useFormatMoney } from "@/lib/formatMoney";
import { Confetti } from "@/components/ui/Confetti";
import type { RoomTier } from "@/config/houses";
import { useRoomFactors } from "@/lib/houses/useRoomFactors";
import { ChevronDown, Info } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import Link from "next/link";
import { PaymentFieldSlot, type PaidWith } from "@/components/payments/Slots";
import { Button } from "@/components/ui/ActionButton";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { Sheet } from "@/components/ui/Sheet";
import { Switch } from "@/components/ui/Switch";
import { CHECKOUT_POLICY } from "@/config/checkout";
import { useFormat } from "@/i18n/format";
import type { CheckoutQuote, RoomShare } from "@/lib/checkout";
import { APP_MODE } from "@/lib/appMode";
import { clockNow } from "@/lib/clock";
import { readFeatureFlag } from "@/lib/featureFlags";
import { houseTypeOf, includedOfferOf, offerOf, optionalExtrasOf } from "@/lib/houseModel";
import { useAnimatedNumber } from "@/lib/useAnimatedNumber";
import { useRoomPrices } from "@/components/stay/useRoomPrices";
import { alignToShown, housePricePerPerson, isExternalHouse } from "@/lib/pricing";
import { crewThreadId } from "@/lib/links";
import { balanceOf, capFor, feeOf, moveInQuote, type HouseMoney } from "@/lib/payments/money";
import { mockEngine, moneyAct, tierOf } from "@/lib/payments/money/client";
import { hostFeeFor } from "@/lib/payments/money/model";
import { useHouseMoney } from "@/lib/payments/money/useHouseMoney";
import { useRequireVerified } from "@/lib/verification";
import { findUser, getMyPayment, useStore } from "@/lib/store";
import type { CheckoutRecord, Payment, Stay, StayExtra, User } from "@/lib/types";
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
  const roomPrices = useRoomPrices(stay);
  const factors = useRoomFactors();
  const [step, setStep] = useState<Step>("intro");
  // The configurator (CLAUDE.md "Move-in-Konfigurator"): the room you pick (null = the cheapest free one) and the extras you add (all off).
  const [roomId, setRoomId] = useState<string | null>(null);
  const [addOns, setAddOns] = useState<string[]>([]);
  const f = useFormat();
  const requireVerified = useRequireVerified();
  // Who may pay here (CLAUDE.md "Beitreten und Bezahlen getrennt"): a member whose share was requested – the host booked the place or asked
  // for shares, so a payment exists. Joining never pays; the dev checkout test (an accepted request) may still open it in dev.
  const access = stay.hostId !== me && (payment || (APP_MODE === "dev" && myRequest)) ? "member" : "none";
  if (step === "done") return <Done stay={stay} rest={rest} onClose={onClose} />;
  if (!money) return null;
  // Only someone with no right at all (opened the sheet's link directly) – and then a way back to the House, never a dead end.
  if (access === "none")
    return (
      <div data-move-in="not-yours" className="flex flex-col items-start gap-4">
        <p className="text-body text-muted">{t("notYours")}</p>
        <Link href={myRequest ? `/houses/${stay.id}` : `/house/${stay.slug}`} onClick={onClose} className="inline-flex h-11 items-center rounded-full bg-(--action-bg) px-5 text-body font-semibold text-(--action-text) hover:bg-(--action-hover)">
          {t("toHouse")}
        </Link>
      </div>
    );
  const plan = money.state.plan;
  const today = nowIso().slice(0, 10);
  const span = { from: myRequest?.from ?? stay.startDate, to: myRequest?.to ?? stay.endDate };
  // Every free room with its price for you (rent share by tier + Simpulo's fee, no extras) – in the House's currency, like the sum below.
  const roomOptions = (roomPrices?.list ?? [])
    // Free rooms – and the one you already hold, so you can keep it (never the host's).
    .filter((p) => (p.free > 0 || p.mine) && !p.host)
    .map((p) => {
      const tier = (p.room.tier ?? "standard") as RoomTier;
      return { id: p.room.id, label: p.room.label, tier, features: p.room.features ?? [], factor: factors[tier] ?? 1, total: moveInQuote(plan, { tier, ...span }, today).total };
    })
    .toSorted((x, y) => x.total - y.total);
  const chosenRoom = roomOptions.find((r) => r.id === roomId) ?? roomOptions[0];
  const tier = chosenRoom?.tier ?? tierOf(stay, me, store.joinRequests, factors);
  const extras = optionalExtrasOf(stay);
  const member = { tier, ...span, ...(addOns.length ? { addOns } : {}) };
  const raw = moveInQuote(plan, member, today);
  // The sum = the price shown on the card and the capsule (never another number) – lib/pricing alignToShown.
  const aligned = alignToShown(raw, housePricePerPerson(stay, stay.currency, me));
  const mq = { ...raw, ...aligned, max: raw.max !== null && raw.max > aligned.total ? raw.max : null };
  const room: RoomShare | undefined = chosenRoom && { label: chosenRoom.label, tier: chosenRoom.tier, factor: chosenRoom.factor, share: mq.share, cap: null, estimate: stay.accommodationStatus !== "locked" };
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
  // Referral credit (CLAUDE.md "Teilen aus der App – Freund einladen", mock): offset against today's payment, in the House's currency.
  const creditEur = referralCreditOf(store, me, today).available;
  const credit = isCurrency(quote.currency) && creditEur > 0 ? Math.min(quote.deposit, Math.floor(convert(creditEur, "EUR", quote.currency))) : 0;
  if (rest) return <RestFlow money={money} payment={payment} step={step} setStep={setStep} />;
  if (payment?.status === "paid" || money.state.members.some((m) => m.userId === me && m.status === "in")) return <p className="text-body text-muted">{t("alreadyPaid")}</p>;
  if (step === "pay")
    return (
      <PayStep
        charged={{ amount: quote.deposit - credit, currency: quote.currency }}
        cta={t("moveInPay", { amount: f.price(quote.deposit - credit, quote.currency) })}
        breakdown={<PayBreakdown stay={stay} quote={quote} />}
        onBack={() => setStep("intro")}
        onSubmit={async (paidWith) => {
          armFailure("createGuestPayment");
          // The ledger: the rent by the chosen room's tier, the host fee later only for the chosen extras (hostFeeFor).
          const r = await moneyAct(() => money.accept({ userId: me, ...member, acceptedAt: nowIso() }, nowIso()));
          if (!r.ok) return t("declined");
          const ref = money.state.ledger.findLast((e) => e.userId === me && e.type === "deposit")?.providerRef ?? "";
          store.payDeposit(stay.id, recordOf(quote, ref, paidWith));
          if (credit > 0 && isCurrency(quote.currency)) store.spendCredit(convert(credit, quote.currency, "EUR"));
          setStep("done");
          return null;
        }}
      />
    );
  // "Verified" step 1 before the first payment (CLAUDE.md "Verifizierung in zwei Stufen"): the check opens over the sheet, then the payment.
  return (
    <Intro
      stay={stay}
      quote={quote}
      credit={credit}
      rooms={roomOptions.length > 1 ? { options: roomOptions, chosen: chosenRoom?.id ?? null, pick: setRoomId } : undefined}
      extras={extras.length ? { list: extras, chosen: addOns, toggle: (id, on) => setAddOns((list) => (on ? [...list, id] : list.filter((x) => x !== id))) } : undefined}
      onNext={() => requireVerified(() => setStep("pay"))}
    />
  );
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
type RoomOption = { id: string; label: string; tier: RoomTier; features: readonly string[]; total: number };
type ExtrasChoice = { list: StayExtra[]; chosen: readonly string[]; toggle: (id: string, on: boolean) => void };

/**
 * Step 1 – the configurator (CLAUDE.md "Move-in-Konfigurator"): faces and "Move in with …", "Choose your room" (only with room tiers, one
 * pick, the cheapest free room first), "Make it yours" (the House's optional extras, all off), "Included: …", then "Your share" counting
 * along, "How it adds up", today's deposit, "Move in".
 */
function Intro({ stay, quote, credit, rooms, extras, onNext }: { stay: Stay; quote: Quote; credit: number; rooms?: { options: RoomOption[]; chosen: string | null; pick: (id: string) => void }; extras?: ExtrasChoice; onNext: () => void }) {
  const t = useTranslations("moveIn");
  const f = useFormat();
  const { people, names, me } = useCrew(stay);
  const host = people[0];
  const money = (n: number) => f.price(n, quote.currency);
  const pronoun = host?.gender === "woman" ? "she" : host?.gender === "man" ? "he" : "other";
  const included = includedOfferOf(stay);
  const shown = useAnimatedNumber(quote.total);
  const tCredit = useTranslations("shareCards");
  return (
    <div className="flex flex-col gap-5" data-move-in="intro">
      <Faces people={people} me={me} />
      <p className="text-center text-body text-ink">{t("with", { names })}</p>
      {!quote.hosted && host && <p className="mx-auto w-fit rounded-full bg-(--fill) px-4 py-2 text-center text-small text-ink">{t("earnsNothing", { host: firstName(host), pronoun })}</p>}
      {rooms && <ChooseRoom currency={quote.currency} {...rooms} />}
      {extras && <MakeItYours currency={quote.currency} {...extras} />}
      {included && (
        <p data-move-in-included className="text-small text-muted">
          {t("included", { what: `${included.emoji ? `${included.emoji} ` : ""}${included.text}` })}
        </p>
      )}
      <div className="text-center" data-move-in-share>
        <p className="text-small text-muted">{t("yourShare")}</p>
        <p className="flex items-baseline justify-center gap-1.5">
          {/* Long amounts (IDR, KRW) one step smaller, so the number never wraps. */}
          <span className={cn("tabular-nums text-ink", money(quote.total).length > 10 ? "text-h1" : "text-display")} aria-live="polite">
            {money(shown)}
          </span>
          <span className="text-body text-muted">{quote.estimated ? t("perStayEst") : t("perStay")}</span>
        </p>
      </div>
      <AddsUp stay={stay} quote={quote} host={host} extras={extras ? extras.list.filter((x) => extras.chosen.includes(x.id)) : []} />
      <p className="text-center text-body text-ink">{quote.rest > 0 ? t("todayOnly", { amount: money(quote.deposit), date: f.day(quote.restOn) }) : t("todayAll", { amount: money(quote.deposit) })}</p>
      {credit > 0 && (
        <div data-move-in-credit className="flex flex-col gap-1">
          <Line label={tCredit("creditCheckout")} value={`−${money(credit)}`} />
          <p className="text-center text-small text-muted">{tCredit("creditToday", { amount: money(quote.deposit - credit) })}</p>
        </div>
      )}
      <ChargedIn amount={quote.deposit - credit} currency={quote.currency} />
      <Button variant="brand" className="w-full" onClick={onNext} data-move-in-next>
        {t("moveIn", { amount: money(quote.deposit - credit) })}
      </Button>
      <Rules restOn={quote.restOn} external={isExternalHouse(stay)} />
    </div>
  );
}

/** "Choose your room": a capsule card per free room – name, price for you, what makes it different (Saver, own bath, balcony). One pick. */
function ChooseRoom({ options, chosen, pick, currency }: { options: RoomOption[]; chosen: string | null; pick: (id: string) => void; currency: string }) {
  const t = useTranslations("moveIn");
  const tRooms = useTranslations("roomPrices");
  const f = useFormat();
  return (
    <section aria-labelledby="move-in-room" data-move-in-rooms className="flex flex-col gap-2.5">
      <h3 id="move-in-room" className="text-body font-semibold text-ink">
        {t("chooseRoom")}
      </h3>
      <div role="radiogroup" aria-labelledby="move-in-room" className="grid grid-cols-2 gap-2">
        {options.map((o) => {
          const on = o.id === chosen;
          const marks = [o.tier === "cozy" ? tRooms("saver") : null, ...o.features.map((x) => tRooms(`features.${x as "bath" | "balcony" | "ac"}`))].filter(Boolean);
          return (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => pick(o.id)}
              className={cn("press flex min-h-20 flex-col items-start gap-0.5 rounded-2xl px-4 py-3 text-left transition-colors duration-150", on ? "bg-ink text-inverse" : "bg-(--fill) text-ink hover:bg-ink/8")}
            >
              <span className="w-full truncate text-body font-semibold">{o.label}</span>
              <span className={cn("text-small tabular-nums", on ? "text-inverse/80" : "text-muted")}>{f.price(o.total, currency)}</span>
              {marks.length > 0 && <span className={cn("w-full truncate text-small", on ? "text-inverse/80" : "text-muted")}>{marks.join(" · ")}</span>}
            </button>
          );
        })}
      </div>
    </section>
  );
}

/** "Make it yours": the House's optional extras (at most 4) – emoji, name, "+ €x", a switch each; all off to start. */
function MakeItYours({ list, chosen, toggle, currency }: ExtrasChoice & { currency: string }) {
  const t = useTranslations("moveIn");
  const f = useFormat();
  return (
    <section aria-labelledby="move-in-extras" data-move-in-extras className="flex flex-col gap-2">
      <h3 id="move-in-extras" className="text-body font-semibold text-ink">
        {t("makeItYours")}
      </h3>
      <ul className="flex flex-col gap-1.5">
        {list.map((x) => {
          const on = chosen.includes(x.id);
          const label = `${x.text} · ${t("plus", { amount: f.price(x.price, currency) })}`;
          return (
            <li key={x.id} className="flex items-center justify-between gap-4 rounded-2xl bg-(--fill) px-4 py-2.5">
              <span className="min-w-0">
                <span className="block truncate text-body text-ink">
                  {x.emoji ?? "✨"} {x.text}
                </span>
                {x.details && <span className="block truncate text-small text-muted">{x.details}</span>}
              </span>
              <span className="flex shrink-0 items-center gap-3">
                <span className="text-small tabular-nums text-muted">{t("plus", { amount: f.price(x.price, currency) })}</span>
                <Switch on={on} label={label} onChange={(next) => toggle(x.id, next)} />
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** "What's included ⌄": rent ÷ people, the host's offer (Hosted), the Simpulo service, the sum, never more than, deposit and rest. */
function AddsUp({ stay, quote, host, extras = [] }: { stay: Stay; quote: Quote; host?: User; /** The extras chosen – each its own line */ extras?: StayExtra[] }) {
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
        {quote.room ? (
          <Line label={tRooms("addsUpRoom", { room: quote.room.label, tier: tRooms(`tiers.${quote.room.tier as RoomTier}`), factor: quote.room.factor.toFixed(2) })} sub={tRooms("addsUpRoomText")} value={money(quote.share)} />
        ) : (
          <Line label={t("rent", { total: money(quote.rentTotal), people: quote.people })} value={money(quote.share)} />
        )}
        {/* The included offer (everyone pays it), then each chosen extra – unchosen ones never appear. */}
        {offer?.included && quote.hostFee - extras.reduce((n, x) => n + x.price, 0) > 0 && (
          <Line label={`${offer.emoji ?? "✨"} ${t("hostOffer", { host: host ? firstName(host) : "", offer: offer.text })}`} sub={offer.details} value={money(quote.hostFee - extras.reduce((n, x) => n + x.price, 0))} />
        )}
        {extras.map((x) => (
          <Line key={x.id} label={`${x.emoji ?? "✨"} ${x.text}`} value={money(x.price)} />
        ))}
        <Line
          label={
            <span className="inline-flex items-center gap-1.5">
              {t("simpulo")}
              {/* ⓘ: what the service is – the only place it's explained (CLAUDE.md "Preis all-in, Aufschlüsselung nur beim Bezahlen"). */}
              <button type="button" aria-label={t("simpuloWhy")} data-tooltip-info={t("simpuloWhy")} className="grid size-5 place-items-center rounded-full text-muted hover:text-ink">
                <Info aria-hidden className="size-3.5" />
              </button>
            </span>
          }
          value={money(quote.fee)}
        />
        <span aria-hidden className="h-px bg-ink/8" />
        <Line strong label={quote.estimated ? t("sumEst") : t("sum")} value={money(quote.total)} />
        {quote.max && <Line muted label={t("neverMore")} value={money(quote.max)} />}
        <Line muted label={t("deposit", { percent: quote.depositPercent })} value={money(quote.deposit)} />
        {quote.rest > 0 && <Line muted label={t("restOn", { date: f.day(quote.restOn) })} value={money(quote.rest)} />}
      </div>
    </details>
  );
}

/**
 * Above the wallet (CLAUDE.md "Bezahl-Sheet: Wallets dynamisch"): rent share · the host's offer (only with one) · Simpulo service as an amount
 * (no %, ⓘ explains it) · total. The total is the price shown before (quote.total, aligned to the card and the capsule – lib/pricing alignToShown).
 */
function PayBreakdown({ stay, quote }: { stay: Stay; quote: Quote }) {
  const t = useTranslations("moveIn");
  const f = useFormat();
  const money = (n: number) => f.price(n, quote.currency);
  const offer = offerOf(stay);
  return (
    <div data-pay-breakdown className="flex flex-col gap-2.5 rounded-2xl bg-(--fill) px-4 py-3">
      <Line label={t("rentShare")} value={money(quote.share)} />
      {quote.hostFee > 0 && <Line label={`${offer?.emoji ?? "✨"} ${offer?.text ?? t("offerFallback")}`} value={money(quote.hostFee)} />}
      <Line
        label={
          <span className="inline-flex items-center gap-1.5">
            {t("simpulo")}
            <button type="button" aria-label={t("simpuloWhy")} data-tooltip-info={t("simpuloWhy")} className="grid size-5 place-items-center rounded-full text-muted hover:text-ink">
              <Info aria-hidden className="size-3.5" />
            </button>
          </span>
        }
        value={money(quote.fee)}
      />
      <span aria-hidden className="h-px bg-ink/8" />
      <Line strong label={quote.estimated ? t("totalEst") : t("total")} value={money(quote.total)} />
    </div>
  );
}

/** "By moving in you agree to the cancellation rules." – the rules unfold under the small link; no tick box. */
function Rules({ restOn, external }: { restOn: string; external: boolean }) {
  const t = useTranslations("moveIn");
  const f = useFormat();
  const [open, setOpen] = useState(false);
  return (
    <div className="text-center text-small text-muted">
      <p>{t("agree")}</p>
      {/* An outside House: all pay the base price; a pricier room may be charged the difference after move-in (CLAUDE.md "Preise, Zimmer & Los"). */}
      {external && <p>{t("agreeRoomDiff")}</p>}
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
  const max = cap + hostFeeFor(plan, member) + feeOf(plan, cap);
  const amount = (n: number) => f.price(n, plan.currency);
  if (step === "pay")
    return (
      <PayStep
        charged={{ amount: owed.total, currency: plan.currency }}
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
function PayStep({ cta, charged, onBack, onSubmit, breakdown }: { cta: string; charged: { amount: number; currency: string }; onBack: () => void; onSubmit: (paidWith: PaidWith) => Promise<string | null>; breakdown?: ReactNode }) {
  const t = useTranslations("moveIn");
  return (
    <div className="flex flex-col gap-4" data-move-in="pay">
      <button type="button" onClick={onBack} className="w-fit text-small font-semibold text-muted hover:text-ink">
        {t("back")}
      </button>
      <ChargedIn {...charged} />
      <PaymentFieldSlot cta={cta} onSubmit={onSubmit} breakdown={breakdown} />
    </div>
  );
}

/**
 * Which currency is charged (CLAUDE.md "Einheitliche Währung pro Nutzer"): always the House's, exact – and, when the viewer's display currency
 * differs, about how much that is for them ("≈ €312 – your bank converts").
 */
function ChargedIn({ amount, currency }: { amount: number; currency: string }) {
  const t = useTranslations("moveIn");
  const fm = useFormatMoney();
  return (
    <p data-charged-in={currency} className="rounded-2xl bg-(--fill) px-4 py-3 text-small text-ink">
      <span className="font-semibold">{t("chargedIn", { amount: fm.charged(amount, currency), currency })}</span>
      {fm.converts(currency) && <span className="text-muted"> {t("chargedApprox", { amount: fm.money(amount, currency) })}</span>}
    </p>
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

