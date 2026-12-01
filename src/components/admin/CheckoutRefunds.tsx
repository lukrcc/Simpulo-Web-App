"use client";

// Geld › Zahlungen: the cancellation rules as a function, to test (CLAUDE.md "Bezahlen im Stripe-Testmodus"). Each payment made through the
// checkout with what each case would give back – and a button that runs it (Stripe test mode or the mock). No real money.
import { useTranslations } from "next-intl";
import { useState } from "react";
import { AdminButton } from "@/components/admin/AdminButton";
import { useFormat } from "@/i18n/format";
import { checkoutPaid, refundFor, type RefundCase } from "@/lib/checkout";
import { clockNow } from "@/lib/clock";
import { useCheckoutActions } from "@/lib/payments/useCheckoutActions";
import { findUser, useStore } from "@/lib/store";
import { firstName } from "@/lib/utils";

const CASES: RefundCase[] = ["withdraw", "takenOver", "hostCancels"];

export function CheckoutRefunds() {
  const t = useTranslations("admin.money.checkoutRefunds");
  const f = useFormat();
  const store = useStore();
  const { refund } = useCheckoutActions();
  const [note, setNote] = useState<Record<string, string>>({});
  const rows = store.payments.filter((p) => p.checkout);
  return (
    <section className="mt-10 flex flex-col gap-3" data-checkout-refunds>
      <h2 className="text-eyebrow uppercase text-muted" data-tooltip-info={t("info")}>
        {t("title")}
      </h2>
      {rows.length === 0 && <p className="text-small text-muted">{t("empty")}</p>}
      <ul className="flex flex-col divide-y divide-ink/8">
        {rows.map((p) => {
          const stay = store.stays.find((s) => s.id === p.stayId);
          const user = findUser(store, p.userId);
          const rec = p.checkout!;
          if (!stay) return null;
          const money = (n: number) => f.price(n, stay.currency);
          const back = (rec.refunds ?? []).reduce((a, r) => a + r.amount, 0);
          return (
            <li key={p.id} className="flex flex-col gap-2 py-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-body text-ink">
                  {user ? firstName(user) : p.userId} · {stay.title}
                </span>
                <span className="text-small text-muted">
                  {t("paid", { amount: money(checkoutPaid(rec)) })}
                  {back > 0 && ` · ${t("refunded", { amount: money(back) })}`}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {CASES.map((kind) => {
                  const r = refundFor(stay, rec, kind, new Date(clockNow()));
                  return (
                    <AdminButton
                      key={kind}
                      onClick={() =>
                        void refund(p.id, kind).then((res) =>
                          setNote((n) => ({ ...n, [p.id]: !res ? "" : res.error ? t("failed", { error: res.error }) : res.amount > 0 ? t("done", { amount: money(res.amount), rule: t(`rules.${res.rule}` as "rules.within48h") }) : t("nothing", { rule: t(`rules.${res.rule}` as "rules.within48h") }) })),
                        )
                      }
                    >
                      {t(`cases.${kind}`)} · {t("preview", { rule: t(`rules.${r.rule}`), amount: money(r.amount) })}
                    </AdminButton>
                  );
                })}
              </div>
              {note[p.id] && <p className="text-small text-muted">{note[p.id]}</p>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
