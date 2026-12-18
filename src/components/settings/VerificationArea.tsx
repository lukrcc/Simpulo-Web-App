"use client";

// Settings › Verification (CLAUDE.md "Settings › Verification und Payments aufräumen"): a status card (Verified since … · checked by Stripe),
// the steps Email · Phone · ID (open ones with "Verify now"), what it unlocks (info only), one footer line. No payouts here – those live with
// "Your rentals" (owners, /owner/payouts); the state reads from one place (verificationOf, lib/verification.ts).
import { BadgeCheck, Check, ShieldQuestion } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useFormat } from "@/i18n/format";
import { Button, buttonStyles } from "@/components/ui/ActionButton";
import type { User } from "@/lib/types";
import { openVerify, verificationOf } from "@/lib/verification";
import { cn } from "@/lib/utils";
import { SettingsGroup, SettingsRow } from "./SettingsList";

export function VerificationArea({ me }: { me: User }) {
  const t = useTranslations("verify.settings");
  const f = useFormat();
  const v = verificationOf(me);
  const verified = v.level !== "none";
  // Email: every account has one (signed in by email, or kept with Apple/Google); phone only once confirmed with a code (Profile & sign-in).
  const steps = [
    { key: "email", label: t("stepEmail"), done: Boolean(me.email) || (me.signInMethod ?? "email") === "email", href: "/settings/signin" },
    { key: "phone", label: t("stepPhone"), done: Boolean(me.phone), href: "/settings/signin" },
    { key: "id", label: t("stepId"), done: verified, href: null },
  ] as const;
  const Icon = verified ? BadgeCheck : ShieldQuestion;
  return (
    <div className="space-y-5" data-verification-area={v.level}>
      <h1 className="mb-4 text-h2 text-ink">{t("title")}</h1>
      <section className="flex items-center gap-4 rounded-2xl bg-(--group-bg) p-4">
        <span aria-hidden className={cn("flex size-11 shrink-0 items-center justify-center rounded-full", verified ? "bg-ink text-inverse" : "bg-ink/8 text-ink")}>
          <Icon className="size-5" strokeWidth={1.9} />
        </span>
        <div className="min-w-0">
          <p className="text-h3 text-ink">{verified ? t("statusVerified") : t("statusNone")}</p>
          <p className="text-small text-muted">{verified && v.verifiedAt ? t("sinceLine", { date: f.day(v.verifiedAt) }) : verified ? t("fine") : t("noneLine")}</p>
        </div>
      </section>
      <SettingsGroup title={t("steps")}>
        {steps.map((s) => (
          <SettingsRow
            key={s.key}
            title={s.label}
            control={
              s.done ? (
                <span className="flex items-center gap-1.5 text-small text-muted">
                  <Check aria-hidden className="size-4 text-ink" strokeWidth={2.5} />
                  {t("done")}
                </span>
              ) : s.href ? (
                <Link href={s.href} className={buttonStyles("secondary", "sm")}>
                  {t("verifyNowButton")}
                </Link>
              ) : (
                <Button variant="secondary" size="sm" onClick={() => openVerify(() => undefined)}>
                  {t("verifyNowButton")}
                </Button>
              )
            }
          />
        ))}
      </SettingsGroup>
      <SettingsGroup title={t("unlocks")} footer={t("footer")}>
        <SettingsRow title={t("unlockBadge")} />
        <SettingsRow title={t("unlockHost")} />
        <SettingsRow title={t("unlockJoin")} />
      </SettingsGroup>
    </div>
  );
}
