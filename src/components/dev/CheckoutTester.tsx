"use client";

// Dev "Checkout test" (CLAUDE.md "Bezahlen im Stripe-Testmodus"): Crew House, Hosted House, cancel, a failed card, the start check, a
// withdrawal – each a button; Stripe's test cards to copy. Stripe test mode with both test keys, the simulation without. Never in production.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { TEST_CARDS } from "@/config/checkout";
import { useFormat } from "@/i18n/format";
import { checkoutHref } from "@/lib/checkout";
import { clockNow } from "@/lib/clock";
import { copyText } from "@/lib/clipboard";
import { houseTypeOf } from "@/lib/houseModel";
import { useCheckoutMode } from "@/lib/payments/checkout";
import { useCheckoutActions } from "@/lib/payments/useCheckoutActions";
import { getMyPayment, useStore } from "@/lib/store";
import type { Stay } from "@/lib/types";

const BTN = "panel-cap";

export function CheckoutTester() {
  const t = useTranslations("devCheckout");
  const f = useFormat();
  const store = useStore();
  const router = useRouter();
  const mode = useCheckoutMode();
  const { startCheck, refund } = useCheckoutActions();
  const [note, setNote] = useState("");
  const me = store.currentUserId;
  // Only on a click (the date is read then, never while rendering).
  const candidate = (type: "crew" | "hosted") => {
    const soon = new Date(clockNow() + 10 * 86_400_000).toISOString().slice(0, 10);
    return store.stays.find((s) => s.hostId !== me && !s.isExample && s.status === "published" && s.startDate > soon && houseTypeOf(s) === type && (s.pricePerPerson || s.budgetPerPerson) && !getMyPayment(store, s.id)?.checkout);
  };
  const mine = store.payments.filter((p) => p.userId === me && p.checkout && p.status !== "refunded");
  const open = (stay: Stay | undefined, card?: string) => {
    if (!stay) return setNote(t("noHouse"));
    store.devAccept(stay.id);
    router.push(`${checkoutHref(stay)}${card ? `&card=${card}` : ""}`);
  };
  if (!me) return <main className="mx-auto w-[min(640px,100%-2*var(--page-margin))] py-16 text-body text-muted">{t("logIn")}</main>;
  return (
    <main className="mx-auto flex w-[min(640px,100%-2*var(--page-margin))] flex-col gap-8 py-16" data-checkout-tester>
      <div>
        <h1 className="text-h1 text-ink">{t("title")}</h1>
        <p className="mt-2 text-body text-muted">{mode === null ? "…" : mode === "stripe" ? t("modeStripe") : t("modeMock")}</p>
      </div>
      <section className="flex flex-col gap-3">
        <h2 className="text-eyebrow uppercase text-muted">{t("scenarios")}</h2>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={BTN} onClick={() => open(candidate("crew"))}>
            {t("crew")}
          </button>
          <button type="button" className={BTN} onClick={() => open(candidate("hosted"))}>
            {t("hosted")}
          </button>
          <button type="button" className={BTN} onClick={() => open(candidate("crew"), "declined")}>
            {t("failedCard")}
          </button>
          <button type="button" className={BTN} onClick={() => open(candidate("crew"), "failsLater")}>
            {t("failsLater")}
          </button>
        </div>
        <p className="text-small text-muted">{t("cancelHint")}</p>
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-eyebrow uppercase text-muted">{t("yourPayments")}</h2>
        {mine.length === 0 && <p className="text-small text-muted">{t("none")}</p>}
        <ul className="flex flex-col gap-4">
          {mine.map((p) => {
            const stay = store.stays.find((s) => s.id === p.stayId);
            const rec = p.checkout!;
            if (!stay) return null;
            return (
              <li key={p.id} className="flex flex-col gap-2 rounded-(--card-radius) bg-surface p-5">
                <Link href={checkoutHref(stay)} className="text-body font-semibold text-ink hover:underline">
                  {stay.title}
                </Link>
                <span className="text-small text-muted">{t("status", { deposit: f.price(rec.deposit, stay.currency), rest: rec.restStatus, date: f.day(rec.restOn) })}</span>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={BTN} disabled={rec.restStatus !== "scheduled"} onClick={() => void startCheck(p.id, true).then((r) => setNote(t(`check.${r}`)))}>
                    {t("startCheck")}
                  </button>
                  <button
                    type="button"
                    className={BTN}
                    onClick={() =>
                      void refund(p.id, "withdraw").then((r) => {
                        store.leaveStay(stay.id);
                        setNote(r ? t("withdrawn", { amount: f.price(r.amount, stay.currency) }) : "");
                      })
                    }
                  >
                    {t("withdraw")}
                  </button>
                  {(rec.restStatus === "failed" || rec.restStatus === "link") && (
                    <Link href={checkoutHref(stay, true)} className={BTN}>
                      {t("payRest")}
                    </Link>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        {note && <p role="status" className="text-small text-ink">{note}</p>}
      </section>
      <section className="flex flex-col gap-3">
        <h2 className="text-eyebrow uppercase text-muted">{t("cards")}</h2>
        <ul className="flex flex-col divide-y divide-ink/8">
          {TEST_CARDS.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-3 py-2.5">
              <span className="text-small text-ink">{t(`card.${c.id}`)}</span>
              <button type="button" className="font-mono text-small text-muted hover:text-ink" onClick={() => void copyText(c.number.replace(/\s/g, ""))}>
                {c.number}
              </button>
            </li>
          ))}
        </ul>
        <p className="text-small text-muted">{t("cardsHint")}</p>
      </section>
    </main>
  );
}
