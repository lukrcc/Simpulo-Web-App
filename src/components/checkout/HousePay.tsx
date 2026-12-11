"use client";

// /house/[slug]/pay – the mock pay screen for your share (CLAUDE.md "Mock-Bezahl-Screen"): the summary (room, dates, share, Simpulo fee 10 %,
// total), on top the big black wallet button (Apple Pay; on an Android user agent Google Pay), then "or pay with card" (a mock form), the line
// "Your money is protected until the place is booked." Paying marks your share paid (store.payShare – no real Stripe) and goes to the
// confirmation (/house/[slug]/pay/done); the House shows "Paid" for you. The numbers are your pending payment's (share + fee = total). The
// user agent is read after the mount (Apple first). Only your own pending share – nothing due: a calm line and back to the House.
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useEffect, useState } from "react";
import { ApplePayButton, GooglePayButton } from "@/components/checkout/WalletButtons";
import { Button } from "@/components/ui/ActionButton";
import { BackText } from "@/components/ui/BackButton";
import { Input } from "@/components/ui/Input";
import { useFormat } from "@/i18n/format";
import { APP_MODE } from "@/lib/appMode";
import { isMinimumFee } from "@/lib/fees";
import { roomsOf } from "@/lib/houses/rules";
import { useStore } from "@/lib/store";

/** The wallet's mock card – always accepted. */
const WALLET_CARD = "4242 4242 4242 4242";

export function HousePay({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const t = useTranslations("housePay");
  const format = useFormat();
  const router = useRouter();
  const store = useStore();
  const me = store.currentUserId;
  const stay = store.stays.find((s) => s.slug === slug || s.id === slug);
  const payment = stay && me ? store.payments.find((p) => p.stayId === stay.id && p.userId === me && p.status === "pending") : undefined;
  const [android, setAndroid] = useState(false);
  useEffect(() => setAndroid(/Android/i.test(navigator.userAgent)), []);
  const [card, setCard] = useState({ number: APP_MODE === "production" ? "" : "4242 4242 4242 4242", expiry: "", cvc: "" });
  const [busy, setBusy] = useState<"wallet" | "card" | null>(null);
  const [error, setError] = useState(false);

  if (!stay) return null;
  const houseHref = `/house/${stay.slug}`;
  if (!payment) {
    return (
      <div className="page-grid flex flex-col gap-6 pb-16 pt-(--section-gap)">
        <BackText fallback={houseHref} />
        <div className="flex max-w-[560px] flex-col gap-3">
          <h1 className="text-h2 text-ink">{t("nothingDue")}</h1>
          <p className="text-body text-muted">{t("nothingDueText")}</p>
          <Link href={houseHref} className="text-body font-semibold text-ink underline-offset-4 hover:underline">
            {t("back")}
          </Link>
        </div>
      </div>
    );
  }

  const room = roomsOf(stay, store.joinRequests).find((r) => r.stays.some((s) => s.personId === me));
  const total = payment.total;
  const pay = async (number: string, via: "wallet" | "card") => {
    setBusy(via);
    setError(false);
    const result = await store.payShare(stay.id, number);
    setBusy(null);
    if (result === "declined") return setError(true);
    router.push(`/house/${stay.slug}/pay/done`);
  };
  const cardReady = card.number.replace(/\D/g, "").length >= 12 && /^\d{2}\s*\/\s*\d{2}$/.test(card.expiry.trim()) && /^\d{3,4}$/.test(card.cvc);
  const rows: [string, string][] = [
    [t("room"), room?.label ?? t("yourRoom")],
    [t("period"), format.stayDates(stay)],
    [t("share"), format.price(payment.share + (payment.hostFee ?? 0), stay.currency)],
    [isMinimumFee(payment.share, stay.currency) ? t("feeMin") : t("fee"), format.price(payment.fee, stay.currency)],
  ];

  return (
    <div data-house-pay className="page-grid flex flex-col gap-6 pb-16 pt-(--section-gap)">
      <BackText fallback={houseHref} />
      <div className="flex w-full max-w-[480px] flex-col gap-6">
        <header>
          <h1 className="text-h1 text-ink">{t("title")}</h1>
          <p className="mt-1 text-body text-muted">{stay.title}</p>
        </header>

        {/* The summary – one calm card. */}
        <dl className="flex flex-col rounded-(--card-radius) bg-(--surface) px-5 py-2 shadow-(--shadow-card)">
          {rows.map(([k, v]) => (
            <div key={k} className="flex items-baseline justify-between gap-4 border-b border-(--line) py-3">
              <dt className="text-body text-muted">{k}</dt>
              <dd className="text-right text-body tabular-nums text-ink">{v}</dd>
            </div>
          ))}
          <div className="flex items-baseline justify-between gap-4 py-3">
            <dt className="text-body font-semibold text-ink">{t("total")}</dt>
            <dd className="text-h3 tabular-nums text-ink">{format.price(total, stay.currency)}</dd>
          </div>
        </dl>

        {/* The big wallet button – Apple Pay, Google Pay on Android. */}
        <div className="grid">
          {android ? (
            <GooglePayButton label={t("googlePay")} disabled={busy !== null} busy={busy === "wallet"} onClick={() => pay(WALLET_CARD, "wallet")} />
          ) : (
            <ApplePayButton label={t("applePay")} disabled={busy !== null} busy={busy === "wallet"} onClick={() => pay(WALLET_CARD, "wallet")} />
          )}
        </div>

        <p className="flex items-center gap-3 text-small text-muted before:h-px before:flex-1 before:bg-(--line) after:h-px after:flex-1 after:bg-(--line)">{t("orCard")}</p>

        {/* The card – a mock form; nothing is stored. */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (cardReady && busy === null) void pay(card.number, "card");
          }}
          className="flex flex-col gap-3"
        >
          <Input inputMode="numeric" autoComplete="cc-number" aria-label={t("cardNumber")} placeholder={t("cardNumber")} value={card.number} onChange={(e) => setCard((c) => ({ ...c, number: e.target.value.replace(/[^\d ]/g, "").slice(0, 23) }))} />
          <div className="grid grid-cols-2 gap-3">
            <Input inputMode="numeric" autoComplete="cc-exp" aria-label={t("expiry")} placeholder={t("expiry")} value={card.expiry} onChange={(e) => setCard((c) => ({ ...c, expiry: e.target.value.replace(/[^\d/ ]/g, "").slice(0, 7) }))} />
            <Input inputMode="numeric" autoComplete="cc-csc" aria-label={t("cvc")} placeholder={t("cvc")} value={card.cvc} onChange={(e) => setCard((c) => ({ ...c, cvc: e.target.value.replace(/\D/g, "").slice(0, 4) }))} />
          </div>
          {error && <p role="alert" className="text-small text-danger">{t("declined")}</p>}
          <Button type="submit" disabled={!cardReady || busy !== null} className="w-full">
            {t("payCard", { amount: format.price(total, stay.currency) })}
          </Button>
          {APP_MODE !== "production" && <p className="text-small text-muted">{t("testCard")}</p>}
        </form>

        <p className="text-small text-muted">{t("protected")}</p>
      </div>
    </div>
  );
}

/** /house/[slug]/pay/done – the confirmation: "You're paid.", the amount, the protection line, "Status: Paid", back to the House. */
export function HousePayDone({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const t = useTranslations("housePay");
  const format = useFormat();
  const store = useStore();
  const me = store.currentUserId;
  const stay = store.stays.find((s) => s.slug === slug || s.id === slug);
  const paid = stay && me ? store.payments.find((p) => p.stayId === stay.id && p.userId === me && p.status === "paid") : undefined;
  if (!stay) return null;
  const chat = store.threads.find((th) => th.type === "house" && th.houseId === stay.id);
  return (
    <div data-house-pay-done className="page-grid flex flex-col items-start gap-4 pb-16 pt-(--section-gap)">
      <h1 className="text-h1 text-ink">{t("doneTitle")}</h1>
      {paid && <p className="max-w-[560px] text-body-lg text-ink">{t("doneText", { amount: format.price(paid.total, stay.currency), house: stay.title })}</p>}
      <p className="rounded-full bg-(--chip-bg) px-3 py-1 text-small font-semibold text-ink">{t("doneStatus")}</p>
      <div className="flex flex-wrap gap-3">
        {chat && <Button href={`/messages/${chat.id}`}>{t("openChat")}</Button>}
        <Button href={`/house/${stay.slug}`} variant="secondary">
          {t("openHouse")}
        </Button>
      </div>
    </div>
  );
}
