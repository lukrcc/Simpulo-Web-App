"use client";

import { Check, SearchX } from "lucide-react";
import { useTranslations } from "next-intl";
import { use } from "react";
import { Container } from "@/components/layout/Container";
import { Button } from "@/components/ui/ActionButton";
import { EmptyState } from "@/components/ui/EmptyState";
import { contactByToken, useAdminData } from "@/lib/admin/store";

/**
 * /founding/[token] – a Founding-Link (Admin › Launch › Onboarding, path A): the invite to open one's own House before the launch. Opening
 * it (/create?founding=…) makes them a Founding Host and confirms the contact in Akquise (CreateStayForm). TODO(backend): the token is
 * checked on the server; the mock reads the admin data in this browser.
 */
export function FoundingInvite({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const t = useTranslations("growth.foundingInvite");
  // Read after the admin data is there (the hook subscribes to it).
  useAdminData();
  const contact = contactByToken("founding", token);
  if (!contact) {
    return (
      <Container page width="narrow">
        <EmptyState icon={SearchX} title={t("invalidTitle")} description={t("invalidText")} action={<Button href="/contact">{t("contact")}</Button>} />
      </Container>
    );
  }
  const points = t.raw("points") as string[];
  return (
    <Container page width="narrow">
      <p className="text-eyebrow uppercase text-muted">{t("eyebrow")}</p>
      <h1 className="mt-2 text-h1 text-ink">{t("title", { name: contact.name.split(" ")[0] })}</h1>
      <p className="mt-3 max-w-xl text-body-lg text-muted">{t("intro")}</p>
      <ul className="mt-6 flex flex-col gap-2">
        {points.map((p) => (
          <li key={p} className="flex items-center gap-2 text-body text-ink">
            <Check className="size-4 shrink-0" aria-hidden />
            {p}
          </li>
        ))}
      </ul>
      <Button href={`/create?founding=${encodeURIComponent(token)}`} className="mt-8">
        {t("open")}
      </Button>
    </Container>
  );
}
