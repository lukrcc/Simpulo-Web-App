"use client";

// The checkout's later steps (CLAUDE.md "Bezahlen im Stripe-Testmodus"), one place for the bridge, the Dev "Checkout test" and the admin's
// test button: the start check (final price ≤ "never more than", the rest off-session – a failure sends a pay link), the host's transfer per
// guest (24 h after move-in, minus the service fee) and refunds by the cancellation rules. TODO(backend): the start check and the transfers as
// scheduled Cloud Functions – here the browser runs them for the signed-in person.
import { useCallback } from "react";
import { useFormat } from "@/i18n/format";
import { finalTotal, refundFor, transferFor, type RefundCase } from "@/lib/checkout";
import { clockNow } from "@/lib/clock";
import { crewInOf, useStore } from "@/lib/store";
import { chargeRest, checkoutMode, refundPayment, transferToHost } from "./checkout";

export function useCheckoutActions() {
  const store = useStore();
  const f = useFormat();

  /** The start check for one payment: the final price, the rest charged (or a link). `force`: run it now, whatever the date (Dev). */
  const startCheck = useCallback(
    async (paymentId: string, force = false): Promise<"paid" | "failed" | "link" | "skipped"> => {
      const payment = store.payments.find((p) => p.id === paymentId);
      const stay = payment && store.stays.find((s) => s.id === payment.stayId);
      const rec = payment?.checkout;
      if (!payment || !stay || !rec || rec.restStatus !== "scheduled") return "skipped";
      if (!force && new Date(clockNow()).toISOString().slice(0, 10) < rec.restOn) return "skipped";
      const total = finalTotal(stay, rec, crewInOf(store, stay));
      const rest = Math.max(0, total - rec.deposit);
      const money = f.price(total, stay.currency);
      if (rest === 0) {
        store.updateCheckout(payment.id, { rest: 0, restStatus: "paid", restPaidAt: new Date(clockNow()).toISOString() }, "restPaid", money);
        return "paid";
      }
      const mode = rec.mode === "stripe" ? await checkoutMode() : "mock";
      const result = await chargeRest({ mode, customerId: rec.customerId, methodId: rec.methodId, amount: rest, currency: stay.currency, failsLater: rec.failsLater, reusable: rec.reusable, metadata: { stayId: stay.id, userId: payment.userId, kind: "rest" } });
      if (result.status === "paid") store.updateCheckout(payment.id, { rest, restStatus: "paid", restPaidAt: new Date(clockNow()).toISOString(), restIntentId: result.intentId }, "restPaid", money);
      else store.updateCheckout(payment.id, { rest, restStatus: result.status }, "restFailed", f.price(rest, stay.currency));
      return result.status;
    },
    [store, f],
  );

  /** The host's transfer for one guest (`force`: before the 24 h, Dev). */
  const transfer = useCallback(
    async (paymentId: string, force = false): Promise<string | null> => {
      const payment = store.payments.find((p) => p.id === paymentId);
      const stay = payment && store.stays.find((s) => s.id === payment.stayId);
      const rec = payment?.checkout;
      if (!payment || !stay || !rec || rec.transfer || payment.status === "refunded") return null;
      const due = transferFor(stay, rec);
      if (!force && clockNow() < Date.parse(due.at)) return null;
      if (due.amount <= 0) return null;
      const mode = rec.mode === "stripe" ? await checkoutMode() : "mock";
      const result = await transferToHost({ mode, hostId: stay.hostId, intentId: rec.intentId, amount: due.amount, currency: stay.currency, metadata: { stayId: stay.id, guestId: payment.userId } });
      if ("error" in result) return result.error;
      store.updateCheckout(payment.id, { transfer: { id: result.id, amount: due.amount, at: new Date(clockNow()).toISOString() } });
      return null;
    },
    [store],
  );

  /** A refund by the rules – the amount and the rule, then the provider's refund (nothing when the rules give nothing back). */
  const refund = useCallback(
    async (paymentId: string, kind: RefundCase): Promise<{ amount: number; rule: string; error?: string } | null> => {
      const payment = store.payments.find((p) => p.id === paymentId);
      const stay = payment && store.stays.find((s) => s.id === payment.stayId);
      const rec = payment?.checkout;
      if (!payment || !stay || !rec) return null;
      const { amount, rule } = refundFor(stay, rec, kind, new Date(clockNow()));
      if (amount <= 0) return { amount: 0, rule };
      const mode = rec.mode === "stripe" ? await checkoutMode() : "mock";
      // The deposit's intent first, the rest's for what's left.
      const result = await refundPayment({ mode, intentId: rec.intentId, amount: Math.min(amount, rec.deposit), currency: stay.currency, rule });
      if ("error" in result) return { amount, rule, error: result.error };
      const refunds = [...(rec.refunds ?? []), { id: result.id, amount: Math.min(amount, rec.deposit), at: new Date(clockNow()).toISOString(), rule }];
      if (amount > rec.deposit && rec.restIntentId) {
        const second = await refundPayment({ mode, intentId: rec.restIntentId, amount: amount - rec.deposit, currency: stay.currency, rule });
        if (!("error" in second)) refunds.push({ id: second.id, amount: amount - rec.deposit, at: new Date(clockNow()).toISOString(), rule });
      }
      store.updateCheckout(payment.id, { refunds }, "refund", f.price(amount, stay.currency));
      return { amount, rule };
    },
    [store, f],
  );

  return { startCheck, transfer, refund };
}
