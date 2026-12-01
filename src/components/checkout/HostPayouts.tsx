"use client";

// Manage › Payouts in the House area (CLAUDE.md "Bezahlen im Stripe-Testmodus"): the host's payout account (Stripe Connect Express in test
// mode – the mock's onboarding without keys) and one transfer per guest, 24 h after move-in, minus the service fee.
import { Check, Clock } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { PersonPhoto } from "@/components/ui/PersonPhoto";
import { useFormat } from "@/i18n/format";
import { APP_MODE } from "@/lib/appMode";
import { transferFor } from "@/lib/checkout";
import { connectOnboarding, connectStatus, useCheckoutMode } from "@/lib/payments/checkout";
import { useCheckoutActions } from "@/lib/payments/useCheckoutActions";
import { findUser, useStore } from "@/lib/store";
import type { Stay } from "@/lib/types";
import { firstName } from "@/lib/utils";

export function HostPayouts({ stay }: { stay: Stay }) {
  const t = useTranslations("checkout.payouts");
  const f = useFormat();
  const store = useStore();
  const mode = useCheckoutMode();
  const { transfer } = useCheckoutActions();
  const [status, setStatus] = useState<{ status: string; last4?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!mode) return;
    let live = true;
    void connectStatus(mode, stay.hostId).then((s) => live && setStatus(s));
    return () => {
      live = false;
    };
  }, [mode, stay.hostId]);
  const rows = store.payments.filter((p) => p.stayId === stay.id && p.checkout && p.userId !== stay.hostId);
  const onboard = async () => {
    if (!mode) return;
    setBusy(true);
    const r = await connectOnboarding({ mode, userId: stay.hostId, returnUrl: `/houses/${stay.id}?tab=money`, email: findUser(store, stay.hostId)?.email });
    setBusy(false);
    if ("error" in r) return setError(t("failed"));
    window.location.assign(r.url);
  };
  const active = status?.status === "active";
  return (
    <div className="flex flex-col gap-4" data-host-payouts>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-body text-ink">{status === null ? "…" : active ? t("ready", { last4: status.last4 ?? "····" }) : status.status === "pending" ? t("pending") : status.status === "action_required" ? t("action") : t("none")}</p>
        {status !== null && !active && (
          <button type="button" className="panel-cap" data-on="" disabled={busy} onClick={onboard}>
            {t("setup")}
          </button>
        )}
      </div>
      {error && <p role="alert" className="text-small text-(--danger)">{error}</p>}
      <p className="text-small text-muted">{t("how")}</p>
      {rows.length === 0 ? (
        <p className="text-small text-muted">{t("empty")}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-ink/6">
          {rows.map((p) => {
            const user = findUser(store, p.userId);
            const due = transferFor(stay, p.checkout!);
            const sent = p.checkout!.transfer;
            return (
              <li key={p.id} className="flex items-center gap-3 py-3">
                {user && <PersonPhoto src={user.photos[0]} alt="" size={32} className="size-8" />}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-body text-ink">{user ? firstName(user) : ""}</span>
                  <span className="block text-small text-muted">{p.status === "refunded" ? t("refunded") : sent ? t("sent", { date: f.day(sent.at) }) : t("scheduled", { date: f.day(due.at) })}</span>
                </span>
                <span className="text-body tabular-nums text-ink">{f.price(sent?.amount ?? due.amount, stay.currency)}</span>
                {sent ? <Check aria-label={t("sentShort")} className="size-4 text-ink" /> : <Clock aria-hidden className="size-4 text-muted" />}
                {APP_MODE === "dev" && !sent && p.status !== "refunded" && (
                  <button type="button" className="panel-cap" onClick={() => void transfer(p.id, true).then((err) => err && setError(t("failed")))}>
                    {t("sendNow")}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
