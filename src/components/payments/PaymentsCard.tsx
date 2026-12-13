"use client";

import { CircleCheck, Clock, FileUp, Loader2, Wallet } from "lucide-react";
import { RemindGuestButton } from "@/components/stay/RemindButtons";
import { useTranslations } from "next-intl";
import { useRef, useState, type ChangeEvent } from "react";
import { ListRow } from "@/components/stay/DetailSection";
import { Button, buttonStyles } from "@/components/ui/ActionButton";
import { PaySheet } from "@/components/stay/PaySheet";
import { Avatar } from "@/components/ui/Avatar";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/Toast";
import { useFormat } from "@/i18n/format";
import { paymentSplit } from "@/lib/fees";
import { PAYMENT_POLICY } from "@/config/policies";
import { findUser, getPayments, paymentProgress, useStore } from "@/lib/store";
import type { Payment, Stay } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useNow } from "@/lib/useNow";

/** The host books and uploads the confirmation within the booking window (config/policies.ts). */
const UPLOAD_WINDOW_MS = PAYMENT_POLICY.hostBookingWindowHours * 3_600_000;

/**
 * Your houses → "Payments" for the host of a locked House: progress, who paid what, reminders, the payout, unlock
 * (with refunds) and – once everyone paid – the booking confirmation upload. Renders nothing while the accommodation
 * is open.
 */
export function PaymentsSection({ stay, onLock }: { stay: Stay; /** The crew is complete and the place isn't chosen: the way to do it */ onLock?: () => void }) {
  const t = useTranslations("houses.payments");
  const tSection = useTranslations("houses.detail.sections");
  const f = useFormat();
  const store = useStore();
  const [paying, setPaying] = useState(false);

  if (stay.accommodationStatus !== "locked") {
    return (
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="min-w-0 max-w-[640px] text-body text-muted">{tSection("notLocked")}</p>
        {onLock && <Button variant="secondary" onClick={onLock}>{t("lock")}</Button>}
      </div>
    );
  }

  const payments = getPayments(store, stay.id);
  const progress = paymentProgress(store, stay.id);
  const money = (amount: number) => f.price(amount, stay.currency);
  const payout = payments.filter((p) => p.status === "paid").reduce((sum, p) => sum + paymentSplit(p.share, p.hostFee).hostReceives, 0);
  const share = progress.count > 0 ? progress.paidCount / progress.count : 0;

  return (
    <div>
      <p className="text-body tabular-nums text-ink">
        {t("progress", {
          paid: progress.paidCount,
          count: progress.count,
          paidAmount: money(progress.paidAmount),
          totalAmount: money(progress.totalAmount),
        })}
        <span className="text-muted"> · {stay.paymentDueAt ? t("dueOn", { date: f.day(stay.paymentDueAt) }) : t("waitingForCrew")}</span>
      </p>
      <div role="progressbar" aria-valuemin={0} aria-valuemax={progress.count} aria-valuenow={progress.paidCount} aria-label={t("title")} className="mt-2 h-2 overflow-hidden rounded-full bg-ink/5">
        <div className="h-full origin-left rounded-full bg-ink/70 transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none" style={{ transform: `scaleX(${share})` }} />
      </div>

      <ul className="mt-3">
        {payments.map((payment) => (
          <PaymentRow key={payment.id} payment={payment} stay={stay} onPay={() => setPaying(true)} />
        ))}
      </ul>

      {(stay.allPaidAt || stay.status === "booked") && <BookingBlock stay={stay} payments={payments} />}
      {/* What reaches the host: every paid share and programme fee, minus the commission – paid out once booked. */}
      <p className="mt-(--space-inner) flex items-center justify-between gap-3 text-body">
        <span className="font-medium text-ink">{tSection("payout")}</span>
        <span className="text-right text-muted">{tSection(stay.status === "booked" ? "payoutDone" : "payoutPending", { amount: money(payout) })}</span>
      </p>

      <PaySheet stay={stay} open={paying} onClose={() => setPaying(false)} />
    </div>
  );
}

/** One crew member's share: avatar, name, "€480 · paid Jan 2" / "€480 · open", status badge, Pay now / Remind. */
function PaymentRow({ payment, stay, onPay }: { payment: Payment; stay: Stay; onPay: () => void }) {
  const t = useTranslations("houses.payments");
  const tSection = useTranslations("houses.detail.sections");
  const f = useFormat();
  const store = useStore();
  const user = findUser(store, payment.userId);
  const isMe = payment.userId === store.currentUserId;
  const firstName = user?.name.split(" ")[0] ?? "";
  const pending = payment.status === "pending";
  // Share plus the host programme, if any – what this person owes the House.
  const amount = f.price(payment.share + (payment.hostFee ?? 0), stay.currency);

  return (
    <li>
      <ListRow
        lead={user && <Avatar user={user} size="md" />}
        title={isMe && user ? t("you", { name: user.name }) : (user?.name ?? payment.userId)}
        subtitle={payment.paidAt ? tSection("paidOn", { amount, date: f.day(payment.paidAt) }) : tSection("due", { amount })}
        aside={<StatusBadge status={pending ? "pending" : "paid"} />}
        action={
          pending &&
          stay.paymentDueAt &&
          stay.status !== "closed" &&
          (isMe ? (
            <Button variant="tertiary" onClick={onPay}>
              {t("payNow")}
            </Button>
          ) : (
            // Once per guest (config/policies.ts MANUAL_REMINDERS); then "Reminded".
            <RemindGuestButton payment={payment} name={firstName} />
          ))
        }
      />
    </li>
  );
}

/** Everyone paid: funds are released to the host, who books and uploads the confirmation within 48 hours. */
function BookingBlock({ stay, payments }: { stay: Stay; payments: Payment[] }) {
  const t = useTranslations("houses.payments");
  const f = useFormat();
  const store = useStore();
  const showToast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  // What the host gets: every share plus 90 % of each host programme (Simpulo keeps the guest fees and 10 %).
  const released = payments.reduce((sum, p) => sum + paymentSplit(p.share, p.hostFee).hostReceives, 0);

  if (stay.status === "booked" && stay.bookingConfirmedAt) {
    return (
      <div className="mt-4 flex items-start gap-3 pt-4">
        <CircleCheck className="mt-0.5 size-5 shrink-0 text-muted" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-ink">{t("confirmedTitle", { date: f.day(stay.bookingConfirmedAt) })}</p>
          <p className="mt-0.5 text-small text-muted">{t("confirmedText")}</p>
          {stay.bookingProofUrl && (
            <a
              href={stay.bookingProofUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonStyles("tertiary", "md", "mt-2")}
            >
              {t("viewProof")}
            </a>
          )}
        </div>
      </div>
    );
  }

  const lastPaidAt = payments.reduce((latest, p) => (p.paidAt && p.paidAt > latest ? p.paidAt : latest), "");

  async function upload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    await store.confirmBooking(stay.id, file);
    setBusy(false);
    showToast(t("confirmedToast"));
  }

  return (
    // Part of the Payments section: plain content under a line, never a box inside the card.
    <div className="mt-4 pt-4">
      <p className="flex items-center gap-2 font-semibold">
        <Wallet className="size-5 shrink-0 text-muted" aria-hidden />
        {t("fundsTitle", { amount: f.price(released, stay.currency) })}
      </p>
      <p className="mt-1 text-small text-muted">{t("fundsText")}</p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <input ref={input} type="file" accept="image/*,application/pdf" onChange={upload} className="hidden" />
        <Button variant="secondary" disabled={busy || stay.status === "closed"} onClick={() => input.current?.click()}>
          {busy ? <Loader2 className="animate-spin" aria-label={t("uploading")} /> : <FileUp aria-hidden />}
          {t("upload")}
        </Button>
        {lastPaidAt && <UploadCountdown from={lastPaidAt} />}
      </div>
    </div>
  );
}

/** "Upload within 48 hours · 47h 12m left", ticking every 30 s from the moment the last share was paid. */
function UploadCountdown({ from }: { from: string }) {
  const t = useTranslations("houses.payments");
  // The shared clock (lib/useNow, a minute tick): null in the first render – a placeholder line of the same height until then.
  const now = useNow();
  if (now === null) return <p aria-hidden className="h-5" />;
  const left = new Date(from).getTime() + UPLOAD_WINDOW_MS - now;
  const minutes = Math.max(0, Math.floor(left / 60_000));

  return (
    <p className={cn("flex items-center gap-1.5 text-small", left > 0 ? "text-muted" : "font-medium text-danger")}>
      <Clock className="size-3.5 shrink-0" aria-hidden />
      {left > 0
        ? `${t("uploadWithin")} · ${t("timeLeft", { hours: Math.floor(minutes / 60), minutes: minutes % 60 })}`
        : t("overdue")}
    </p>
  );
}
