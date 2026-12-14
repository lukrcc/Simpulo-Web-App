"use client";

// Admin › Kontakte (CLAUDE.md "Marketing › Kontakte"): the mini CRM as its own page under Marketing in the side list – the same view as
// Marketing's "Kontakte" topic (MarketingContacts).
import { useTranslations } from "next-intl";
import { AdminShell } from "./AdminShell";
import { MarketingContacts } from "./MarketingContacts";

export function AdminContacts() {
  const t = useTranslations("admin.nav");
  return (
    <AdminShell title={t("contacts")}>
      <MarketingContacts />
    </AdminShell>
  );
}
