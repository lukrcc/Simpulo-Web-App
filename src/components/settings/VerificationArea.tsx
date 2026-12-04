"use client";

// Settings › Verification (CLAUDE.md "Verifizierung in zwei Stufen"): the level, since when, the payouts' state – the bank account itself only
// on /money › Accounts (CLAUDE.md "/money ohne Doppelungen"), here one row "Payments & payouts →".
// Nothing asks here by itself – "Verify me" only for who comes to look.
import { BadgeCheck, Landmark } from "lucide-react";
import { useTranslations } from "next-intl";
import { useFormat } from "@/i18n/format";
import { hostAccountOf } from "@/lib/payments/money/client";
import { useMoneyVersion } from "@/lib/payments/money/client";
import type { User } from "@/lib/types";
import { openVerify, verificationOf } from "@/lib/verification";
import { IconTile, SettingsGroup, SettingsRow } from "./SettingsList";

export function VerificationArea({ me }: { me: User }) {
  const t = useTranslations("verify.settings");
  const f = useFormat();
  const tNav = useTranslations("settings.ui.nav");
  useMoneyVersion();
  const v = verificationOf(me);
  const payout = hostAccountOf(me.id)?.status ?? v.payoutStatus;
  return (
    <div className="space-y-7" data-verification-area={v.level}>
      <h1 className="text-h1 text-ink">{t("title")}</h1>
      <SettingsGroup>
        <SettingsRow icon={<IconTile><BadgeCheck aria-hidden /></IconTile>} title={t("level")} value={t(`levels.${v.level}`)} />
        {v.verifiedAt && <SettingsRow title={t("since")} value={f.day(v.verifiedAt)} />}
        {v.level === "none" && <SettingsRow title={t("verifyNow")} subtitle={t("noneText")} chevron onClick={() => openVerify(() => undefined)} />}
      </SettingsGroup>
      {payout && (
        <SettingsGroup>
          <SettingsRow icon={<IconTile><Landmark aria-hidden /></IconTile>} title={t("payouts")} value={t(`payout.${payout}`)} />
          <SettingsRow title={tNav("payments")} chevron href="/money#accounts" />
        </SettingsGroup>
      )}
      <p className="text-small text-muted">{t("fine")}</p>
    </div>
  );
}
