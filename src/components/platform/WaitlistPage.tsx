"use client";

// /waitlist (CLAUDE.md "E-Mail als eigener Kanal"): only while the phase is Pre-launch – an email, optionally where and a lifestyle, the
// "Send me updates" tick (required: it's the opt-in), then the confirmation email (double opt-in). Afterwards: "You're in."
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { Container } from "@/components/layout/Container";
import { Button } from "@/components/ui/ActionButton";
import { Input } from "@/components/ui/Input";
import { PanelCapsule } from "@/components/ui/PanelCapsule";
import { LIFESTYLES, type Lifestyle } from "@/config/house-model";
import { usePlatformPhase, waitlistPageOpen } from "@/config/platform";
import { useHydrated } from "@/lib/useHydrated";
import { joinWaitlist } from "@/lib/waitlistSignup";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function WaitlistPage() {
  const t = useTranslations("waitlistPage");
  const tModel = useTranslations("house.model");
  const phase = usePlatformPhase();
  const hydrated = useHydrated();
  const [email, setEmail] = useState("");
  const [where, setWhere] = useState("");
  const [lifestyle, setLifestyle] = useState<Lifestyle | null>(null);
  const [updates, setUpdates] = useState(false);
  const [touched, setTouched] = useState(false);
  const [done, setDone] = useState(false);
  const valid = EMAIL.test(email.trim());

  if (hydrated && !waitlistPageOpen(phase)) {
    return (
      <Container className="flex min-h-[60svh] flex-col items-center justify-center py-16 text-center">
        <h1 className="text-h1 text-ink">{t("closedTitle")}</h1>
        <p className="mt-3 text-body-lg text-muted">{t("closedText")}</p>
        <Button href="/explore" className="mt-8">
          {t("closedAction")}
        </Button>
      </Container>
    );
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    setTouched(true);
    if (!valid || !updates) return;
    joinWaitlist({ email, where: where.trim() || null, category: null, month: null, consent: true, source: null, referredBy: null, ...(lifestyle && { lifestyle }), userId: undefined });
    setDone(true);
  }

  if (done) {
    return (
      <Container className="flex min-h-[60svh] flex-col items-center justify-center py-16 text-center">
        <h1 className="text-h1 text-ink">{t("doneTitle")}</h1>
        <p className="mt-3 max-w-[480px] text-body-lg text-muted">{t("doneText")}</p>
      </Container>
    );
  }

  return (
    <Container className="flex min-h-[70svh] flex-col justify-center py-16">
      <form onSubmit={submit} className="mx-auto w-full max-w-[480px] space-y-6" noValidate>
        <div className="space-y-2">
          <h1 className="stage-title text-ink">{t("title")}</h1>
          <p className="text-body-lg text-muted">{t("text")}</p>
        </div>
        <label className="block space-y-2">
          <span className="text-small text-muted">{t("email")}</span>
          <Input type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={touched && !valid} />
          {touched && !valid && <span className="block text-small text-danger">{t("invalid")}</span>}
        </label>
        <label className="block space-y-2">
          <span className="text-small text-muted">{t("where")}</span>
          <Input value={where} onChange={(e) => setWhere(e.target.value)} placeholder={t("wherePlaceholder")} maxLength={60} />
        </label>
        <div className="space-y-2">
          <span className="block text-small text-muted">{t("lifestyle")}</span>
          <div className="flex flex-wrap gap-2">
            {LIFESTYLES.map((id) => (
              <PanelCapsule key={id} on={lifestyle === id} aria-pressed={lifestyle === id} onClick={() => setLifestyle(lifestyle === id ? null : id)}>
                {tModel(`lifestyles.${id}.name`)}
              </PanelCapsule>
            ))}
          </div>
        </div>
        <label className="flex items-start gap-3">
          <input type="checkbox" checked={updates} onChange={(e) => setUpdates(e.target.checked)} className="mt-1 size-4 accent-(--text)" />
          <span>
            <span className="block text-body text-ink">{t("updates")}</span>
            <span className="block text-small text-muted">{t("updatesNote")}</span>
          </span>
        </label>
        <Button type="submit" disabled={!valid || !updates} className="w-full">
          {t("submit")}
        </Button>
      </form>
    </Container>
  );
}
