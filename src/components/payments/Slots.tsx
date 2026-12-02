"use client";

// The slots (CLAUDE.md "Geld-Oberflächen"): the only places where a payment provider's own pieces will sit – sensitive inputs only (payment
// details, the payout onboarding with ID and bank, account changes). Everything else (balances, lists, states) is Simpulo's own. Now the
// mock: realistic forms in Simpulo's design, nothing is kept, a small "Mock" tag in dev. TODO(stripe): put Stripe's pieces here – the
// Payment Element (PaymentFieldSlot), Connect embedded onboarding (PayoutOnboardingSlot), Connect notification banner (NotificationBannerSlot).
import { Camera, Check, IdCard, Landmark, Loader2, ScanFace, UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useId, useState } from "react";
import { ApplePayButton } from "@/components/checkout/WalletButtons";
import { Button } from "@/components/ui/ActionButton";
import { inputStyles } from "@/components/ui/Input";
import { PanelCapsule } from "@/components/ui/PanelCapsule";
import { APP_MODE } from "@/lib/appMode";
import { providerName } from "@/lib/payments/money/providerOf";
import { cn } from "@/lib/utils";

/** "Mock" – only in dev, so nobody mistakes the simulation for the real thing. */
function MockTag() {
  const t = useTranslations("money.slots");
  if (APP_MODE !== "dev") return null;
  return <span className="w-fit rounded-full bg-(--fill) px-2 py-0.5 text-small text-muted">{t("mock")}</span>;
}

export type PaidWith = { kind: "card" | "sepa_debit" | "apple_pay"; last4?: string };

/**
 * The payment field: Apple Pay, then card (number, MM/YY, CVC) or SEPA (IBAN, name). `onSubmit` runs the payment (HouseMoney) and returns an
 * error text or null. Nothing typed here is kept.
 */
export function PaymentFieldSlot({ cta, onSubmit }: { cta: string; onSubmit: (paidWith: PaidWith) => Promise<string | null> }) {
  const t = useTranslations("money.slots");
  const id = useId();
  const [tab, setTab] = useState<"card" | "sepa_debit">("card");
  const [number, setNumber] = useState(APP_MODE === "dev" ? "4242 4242 4242 4242" : "");
  const [expiry, setExpiry] = useState(APP_MODE === "dev" ? "12/30" : "");
  const [cvc, setCvc] = useState(APP_MODE === "dev" ? "123" : "");
  const [iban, setIban] = useState(APP_MODE === "dev" ? "DE89 3704 0044 0532 0130 00" : "");
  const [holder, setHolder] = useState("");
  const [busy, setBusy] = useState<PaidWith["kind"] | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (providerName() === "stripe") return <p className="text-small text-muted">{t("notConnected")}</p>; // TODO(stripe): <PaymentElement/>
  const digits = (s: string) => s.replace(/\D/g, "");
  const valid = tab === "card" ? digits(number).length >= 12 && /^\d{2}\s*\/\s*\d{2}$/.test(expiry.trim()) && digits(cvc).length >= 3 : digits(iban).length >= 12 && holder.trim().length > 1;
  const run = async (paidWith: PaidWith) => {
    setBusy(paidWith.kind);
    setError(null);
    const err = await onSubmit(paidWith);
    setBusy(null);
    setError(err);
  };
  const last4 = (s: string) => digits(s).slice(-4);
  return (
    <div className="flex flex-col gap-4" data-payment-slot>
      <MockTag />
      <ApplePayButton label={t("applePay")} busy={busy === "apple_pay"} disabled={busy !== null} onClick={() => void run({ kind: "apple_pay" })} />
      <div className="flex items-center gap-3 text-small text-muted">
        <span className="h-px flex-1 bg-ink/10" />
        {t("or")}
        <span className="h-px flex-1 bg-ink/10" />
      </div>
      <div role="tablist" aria-label={t("method")} className="flex gap-2">
        {(["card", "sepa_debit"] as const).map((k) => (
          <PanelCapsule key={k} role="tab" aria-selected={tab === k} on={tab === k} onClick={() => setTab(k)}>
            {t(`tab.${k}`)}
          </PanelCapsule>
        ))}
      </div>
      {tab === "card" ? (
        <div className="grid grid-cols-2 gap-3">
          <label className="col-span-2 flex flex-col gap-1.5" htmlFor={`${id}-n`}>
            <span className="text-small text-muted">{t("cardNumber")}</span>
            <input id={`${id}-n`} inputMode="numeric" autoComplete="cc-number" value={number} onChange={(e) => setNumber(e.target.value)} placeholder="1234 1234 1234 1234" className={inputStyles} />
          </label>
          <label className="flex flex-col gap-1.5" htmlFor={`${id}-e`}>
            <span className="text-small text-muted">{t("expiry")}</span>
            <input id={`${id}-e`} inputMode="numeric" autoComplete="cc-exp" value={expiry} onChange={(e) => setExpiry(e.target.value)} placeholder={t("expiryPlaceholder")} className={inputStyles} />
          </label>
          <label className="flex flex-col gap-1.5" htmlFor={`${id}-c`}>
            <span className="text-small text-muted">{t("cvc")}</span>
            <input id={`${id}-c`} inputMode="numeric" autoComplete="cc-csc" value={cvc} onChange={(e) => setCvc(e.target.value)} placeholder="123" className={inputStyles} />
          </label>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <label className="flex flex-col gap-1.5" htmlFor={`${id}-i`}>
            <span className="text-small text-muted">{t("iban")}</span>
            <input id={`${id}-i`} value={iban} onChange={(e) => setIban(e.target.value)} placeholder="DE00 0000 0000 0000 0000 00" className={inputStyles} />
          </label>
          <label className="flex flex-col gap-1.5" htmlFor={`${id}-h`}>
            <span className="text-small text-muted">{t("holder")}</span>
            <input id={`${id}-h`} autoComplete="name" value={holder} onChange={(e) => setHolder(e.target.value)} className={inputStyles} />
          </label>
          <p className="text-small text-muted">{t("sepaNote")}</p>
        </div>
      )}
      {error && (
        <p role="alert" className="text-small text-(--danger)">
          {error}
        </p>
      )}
      <Button variant="brand" className="w-full" disabled={busy !== null || !valid} onClick={() => void run(tab === "card" ? { kind: "card", last4: last4(number) } : { kind: "sepa_debit", last4: last4(iban) })}>
        {busy && busy !== "apple_pay" ? <Loader2 aria-hidden className="size-4 animate-spin" /> : cta}
      </Button>
    </div>
  );
}

type OnboardingStep = "id" | "selfie" | "details" | "bank";
export type PayoutDetails = { name: string; birthDate: string; country: string; taxId?: string };

/**
 * The payout onboarding (step 2 of "Verified"): the details – name, date of birth, country filled in from the profile, a tax ID for Hosted
 * hosts – then the bank account. Without step 1 done (`skipId` false) the ID photo and the selfie come first. `only: "bank"`: just the bank
 * account (Settings › Update bank account). `onDone` makes the account (it goes into review).
 */
export function PayoutOnboardingSlot({ onDone, prefill, taxId = false, skipId = true, only }: { onDone: (details: PayoutDetails) => Promise<void>; prefill?: Partial<PayoutDetails>; taxId?: boolean; skipId?: boolean; only?: "bank" }) {
  const t = useTranslations("money.slots.onboarding");
  const tD = useTranslations("money.slots.details");
  const id = useId();
  const steps: OnboardingStep[] = only === "bank" ? ["bank"] : [...(skipId ? [] : (["id", "selfie"] as const)), "details", "bank"];
  const [step, setStep] = useState(0);
  const [files, setFiles] = useState<Record<string, string>>({});
  const [details, setDetails] = useState<PayoutDetails>({ name: prefill?.name ?? "", birthDate: prefill?.birthDate ?? "", country: prefill?.country ?? "", ...(taxId && { taxId: "" }) });
  const [iban, setIban] = useState("");
  const [holder, setHolder] = useState(prefill?.name ?? "");
  const [busy, setBusy] = useState(false);
  if (providerName() === "stripe") return <p className="text-small text-muted">{t("notConnected")}</p>; // TODO(stripe): <ConnectAccountOnboarding/>
  const key = steps[step];
  const Icon = key === "id" ? IdCard : key === "selfie" ? Camera : key === "details" ? UserRound : Landmark;
  const ready =
    key === "bank" ? iban.replace(/\s/g, "").length >= 12 && holder.trim().length > 1 : key === "details" ? details.name.trim().length > 1 && Boolean(details.birthDate) && details.country.trim().length > 1 && (!taxId || (details.taxId ?? "").trim().length >= 5) : Boolean(files[key]);
  const next = async () => {
    if (step < steps.length - 1) return setStep(step + 1);
    setBusy(true);
    await onDone(details);
    setBusy(false);
  };
  const field = (k: keyof PayoutDetails, label: string, extra: { type?: string; autoComplete?: string } = {}) => (
    <label className="flex flex-col gap-1.5" htmlFor={`${id}-${k}`}>
      <span className="text-small text-muted">{label}</span>
      <input id={`${id}-${k}`} type={extra.type ?? "text"} autoComplete={extra.autoComplete} value={details[k] ?? ""} onChange={(e) => setDetails({ ...details, [k]: e.target.value })} className={inputStyles} />
    </label>
  );
  return (
    <div className="flex flex-col gap-4" data-payout-onboarding>
      <MockTag />
      {steps.length > 1 && (
        <>
          <div className="flex gap-1.5" aria-hidden>
            {steps.map((s, i) => (
              <span key={s} className={cn("h-1 flex-1 rounded-full", i <= step ? "bg-ink" : "bg-ink/12")} />
            ))}
          </div>
          <p className="text-small text-muted">{t("step", { n: step + 1, of: steps.length })}</p>
        </>
      )}
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-(--fill) text-ink">
          <Icon aria-hidden className="size-5" />
        </span>
        <span>
          <span className="block text-body font-semibold text-ink">{key === "details" ? tD("title") : t(`${key}.title`)}</span>
          <span className="block text-small text-muted">{key === "details" ? tD("text") : t(`${key}.text`)}</span>
        </span>
      </div>
      {key === "details" ? (
        <div className="flex flex-col gap-3">
          {field("name", tD("name"), { autoComplete: "name" })}
          {field("birthDate", tD("birthDate"), { type: "date", autoComplete: "bday" })}
          {field("country", tD("country"), { autoComplete: "country-name" })}
          {taxId && (
            <>
              {field("taxId", tD("taxId"))}
              <p className="-mt-1 text-small text-muted">{tD("taxIdHint")}</p>
            </>
          )}
        </div>
      ) : key === "bank" ? (
        <div className="flex flex-col gap-3">
          <label className="flex flex-col gap-1.5" htmlFor={`${id}-h`}>
            <span className="text-small text-muted">{t("bank.holder")}</span>
            <input id={`${id}-h`} autoComplete="name" value={holder} onChange={(e) => setHolder(e.target.value)} className={inputStyles} />
          </label>
          <label className="flex flex-col gap-1.5" htmlFor={`${id}-i`}>
            <span className="text-small text-muted">{t("bank.iban")}</span>
            <input id={`${id}-i`} value={iban} onChange={(e) => setIban(e.target.value)} placeholder="DE00 0000 0000 0000 0000 00" className={inputStyles} />
          </label>
        </div>
      ) : (
        <label className="press flex min-h-28 cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl bg-(--fill) p-4 text-center">
          {files[key] ? (
            <span className="flex items-center gap-2 text-body text-ink">
              <Check aria-hidden className="size-4" />
              {files[key]}
            </span>
          ) : (
            <span className="text-body font-semibold text-ink">{t(`${key}.pick`)}</span>
          )}
          <span className="text-small text-muted">{t("kept")}</span>
          <input type="file" accept="image/*" capture={key === "selfie" ? "user" : "environment"} className="sr-only" onChange={(e) => e.target.files?.[0] && setFiles({ ...files, [key]: e.target.files[0].name })} />
        </label>
      )}
      <div className="flex items-center justify-between gap-3">
        {step > 0 ? (
          <button type="button" onClick={() => setStep(step - 1)} className="text-small font-semibold text-muted hover:text-ink">
            {t("back")}
          </button>
        ) : (
          <span />
        )}
        <Button variant="brand" disabled={!ready || busy} onClick={() => void next()}>
          {busy ? <Loader2 aria-hidden className="size-4 animate-spin" /> : step < steps.length - 1 ? t("next") : t("finish")}
        </Button>
      </div>
    </div>
  );
}

/** What the provider asks of the host (an account that needs more info) – a banner with the way to fix it. */
export function NotificationBannerSlot({ needsInfo, onFix }: { needsInfo: boolean; onFix: () => void }) {
  const t = useTranslations("money.slots.banner");
  if (!needsInfo) return null; // TODO(stripe): <ConnectNotificationBanner/>
  return (
    <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-(--fill) px-4 py-3">
      <span className="flex flex-col gap-1">
        <MockTag />
        <span className="text-body text-ink">{t("text")}</span>
      </span>
      <Button size="sm" variant="secondary" onClick={onFix}>
        {t("fix")}
      </Button>
    </div>
  );
}

/**
 * The ID check (step 1 of "Verified"): the mock shows a camera frame, "Take a photo", then "Checking…" and succeeds after 2 seconds. No
 * photo is kept or shown anywhere. TODO(stripe): Stripe Identity's verification session (modal) here.
 */
export function IdentityCheckSlot({ onDone }: { onDone: () => void }) {
  const t = useTranslations("money.slots.identity");
  const [phase, setPhase] = useState<"camera" | "checking">("camera");
  useEffect(() => {
    if (phase !== "checking") return;
    const timer = window.setTimeout(onDone, 2000);
    return () => window.clearTimeout(timer);
  }, [phase, onDone]);
  if (providerName() === "stripe") return <p className="text-small text-muted">{t("notConnected")}</p>;
  return (
    <div className="flex flex-col gap-4" data-identity-slot>
      <MockTag />
      <div className="grid aspect-[4/3] place-items-center rounded-2xl border-2 border-dashed border-ink/15 bg-(--fill)">
        {phase === "camera" ? (
          <span className="flex flex-col items-center gap-2 px-6 text-center">
            <ScanFace aria-hidden className="size-10 text-ink" />
            <span className="text-body text-ink">{t("frame")}</span>
          </span>
        ) : (
          <span className="flex items-center gap-2 text-body text-ink" role="status">
            <Loader2 aria-hidden className="size-5 animate-spin" />
            {t("checking")}
          </span>
        )}
      </div>
      <Button variant="brand" className="w-full" disabled={phase === "checking"} onClick={() => setPhase("checking")}>
        {t("take")}
      </Button>
    </div>
  );
}
