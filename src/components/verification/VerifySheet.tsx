"use client";

// Step 1 of "Verified" (CLAUDE.md "Verifizierung in zwei Stufen"): one sheet in Simpulo's style – "One quick check, then you're set", three
// ticks, the consent for biometric data as its own box, "Verify me", then the check in its slot. Done: the user is "verified" and the
// interrupted action runs (lib/verification.ts openVerify). Once, in AppShell.
import { Check } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { IdentityCheckSlot } from "@/components/payments/Slots";
import { Button } from "@/components/ui/ActionButton";
import { Sheet } from "@/components/ui/Sheet";
import { clockNow } from "@/lib/clock";
import { getCurrentUser, useStore } from "@/lib/store";
import { closeVerify, onVerifyRequest, verificationOf } from "@/lib/verification";

export function VerifySheet() {
  const t = useTranslations("verify");
  const store = useStore();
  const [pending, setPending] = useState<{ then: () => void } | null>(null);
  const [step, setStep] = useState<"intro" | "check">("intro");
  const [consent, setConsent] = useState(false);
  useEffect(
    () =>
      onVerifyRequest((p) => {
        setPending(p);
        setStep("intro");
        setConsent(false);
      }),
    [],
  );
  const me = getCurrentUser(store);
  const done = useCallback(() => {
    const then = pending?.then;
    if (me) {
      const now = new Date(clockNow()).toISOString();
      const v = verificationOf(me);
      store.updateCurrentUser({ verified: true, verification: { ...v, level: v.level === "none" ? "verified" : v.level, verifiedAt: now, biometricConsentAt: now } });
    }
    closeVerify();
    then?.();
  }, [pending, me, store]);
  return (
    <Sheet open={pending !== null} onClose={closeVerify} title={t("title")} narrow>
      {pending && step === "intro" && (
        <div className="flex flex-col gap-5" data-verify="intro">
          <ul className="flex flex-col gap-3">
            {(["time", "once", "private"] as const).map((k) => (
              <li key={k} className="flex items-start gap-3 text-body text-ink">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-ink text-inverse">
                  <Check aria-hidden className="size-3.5" strokeWidth={3} />
                </span>
                {t(`tick.${k}`)}
              </li>
            ))}
          </ul>
          <label className="flex items-start gap-3 rounded-2xl bg-(--fill) px-4 py-3 text-small text-ink">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-(--text)" data-verify-consent />
            {t("consent")}
          </label>
          <Button variant="brand" className="w-full" disabled={!consent} onClick={() => setStep("check")} data-verify-start>
            {t("action")}
          </Button>
          <p className="text-center text-small text-muted">
            {t.rich("secured", { link: (chunks) => <Link href="/privacy" className="underline underline-offset-4">{chunks}</Link> })}
          </p>
        </div>
      )}
      {pending && step === "check" && <IdentityCheckSlot onDone={done} />}
    </Sheet>
  );
}
