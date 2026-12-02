"use client";

// The checkout's later steps (CLAUDE.md "Bezahlen im Stripe-Testmodus"), one place for the bridge, the Dev "Checkout test" and the admin's
// test button: the start check (final price ≤ "never more than", the rest off-session – a failure sends a pay link), the host's transfer per
// guest (24 h after move-in, minus the service fee) and refunds by the cancellation rules. TODO(backend): the start check and the transfers as
// scheduled Cloud Functions – here the browser runs them for the signed-in person.
import { useCallback } from "react";
import { useFormat } from "@/i18n/format";
import { refundFor, type RefundCase } from "@/lib/checkout";
import { clockNow } from "@/lib/clock";
import { useStore } from "@/lib/store";
import { checkoutMode, refundPayment } from "./checkout";
import { balanceOf, startCheckDate } from "./money";
import { moneyAct } from "./money/client";
import { useHouseMoneyCtx } from "./money/useHouseMoney";

export function useCheckoutActions() {
  const store = useStore();
  const f = useFormat();
  const moneyCtx = useHouseMoneyCtx();

  /**
   * The start check for one payment – through the House's money (CLAUDE.md "Geld-Oberflächen"): HouseMoney's start check runs for the
   * whole House once the place is booked (final price by tier × days, capped; the rest on the saved method); this guest's record follows –
   * paid, or "action needed" with the pay link (the notification opens the move-in sheet with &rest=1). `force`: now, whatever the date (Dev).
   */
  const startCheck = useCallback(
    async (paymentId: string, force = false): Promise<"paid" | "failed" | "link" | "skipped"> => {
      const payment = store.payments.find((p) => p.id === paymentId);
      const stay = payment && store.stays.find((s) => s.id === payment.stayId);
      const rec = payment?.checkout;
      if (!payment || !stay || !rec || rec.restStatus !== "scheduled" || !moneyCtx.ready) return "skipped";
      const now = new Date(clockNow()).toISOString();
      const money = moneyCtx.of(stay);
      if (!force && now.slice(0, 10) < startCheckDate(money.state.plan)) return "skipped";
      if (money.state.status === "place_booked") await moneyAct(() => money.startCheck(now));
      if (money.state.status !== "start_checked" && money.state.status !== "living") return "skipped";
      const member = money.state.members.find((m) => m.userId === payment.userId);
      const b = balanceOf(money.state.ledger, payment.userId);
      const total = b.rent + b.hostFee + b.fees;
      if (member?.actionNeeded) {
        const owed = money.owed(payment.userId).total;
        store.updateCheckout(payment.id, { rest: owed, restStatus: "failed" }, "restFailed", f.price(owed, stay.currency));
        return "failed";
      }
      store.updateCheckout(payment.id, { rest: Math.max(0, total - rec.deposit), restStatus: "paid", restPaidAt: now }, "restPaid", f.price(total, stay.currency));
      return "paid";
    },
    [store, f, moneyCtx],
  );

  /**
   * The host's side (24 h after move-in): HouseMoney moves the House in on its first day and releases everything still held a day later;
   * the guest's record notes it. `force`: now (Dev).
   */
  const transfer = useCallback(
    async (paymentId: string, force = false): Promise<string | null> => {
      const payment = store.payments.find((p) => p.id === paymentId);
      const stay = payment && store.stays.find((s) => s.id === payment.stayId);
      const rec = payment?.checkout;
      if (!payment || !stay || !rec || rec.transfer || payment.status === "refunded" || !moneyCtx.ready) return null;
      const money = moneyCtx.of(stay);
      const now = new Date(clockNow()).toISOString();
      const movedIn = `${stay.startDate}T15:00:00.000Z`;
      if (money.state.status === "start_checked" && (force || now >= movedIn)) money.moveIn(force ? now : movedIn);
      if (money.state.status !== "living") return null;
      if (!force && Date.parse(now) - Date.parse(money.state.movedInAt ?? movedIn) < 24 * 3_600_000) return null;
      const r = await moneyAct(() => money.releaseAfterMoveIn(force ? new Date(Date.parse(money.state.movedInAt ?? now) + 24 * 3_600_000).toISOString() : now));
      if (!r.ok) return r.reason;
      const sent = money.state.ledger.filter((e) => e.type === "release_to_host" && e.userId === payment.userId && e.status === "succeeded");
      const last = sent.at(-1);
      if (last) store.updateCheckout(payment.id, { transfer: { id: last.providerRef ?? last.id, amount: sent.reduce((n, e) => n + e.amount, 0), at: last.at } });
      return null;
    },
    [store, moneyCtx],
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
