"use client";

// The unsubscribe link of a tip or news email (CLAUDE.md "E-Mail als eigener Kanal"): one tap more to be sure, then that kind is off
// (Settings › Notifications › Email shows the same switch). Transactional emails have no such link – they're part of the Houses.
// TODO(email): a signed token in the link, so it works without signing in.
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Container } from "@/components/layout/Container";
import { Button } from "@/components/ui/ActionButton";
import { useStore } from "@/lib/store";

export function EmailUnsubscribe() {
  const t = useTranslations("unsubscribe");
  const store = useStore();
  const param = useSearchParams().get("kind");
  const kind = param === "news" ? "news" : param === "people" ? "people" : "lifecycle";
  const [done, setDone] = useState(false);
  return (
    <Container className="flex min-h-[60svh] flex-col items-center justify-center py-16 text-center">
      <h1 className="text-h1 text-ink">{done ? t("done") : t("title")}</h1>
      <p className="mt-3 max-w-[480px] text-body-lg text-muted">{t(kind)}</p>
      <p className="mt-2 max-w-[480px] text-small text-muted">{t("always")}</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        {!store.currentUserId ? (
          <p className="text-body text-muted">{t("signIn")}</p>
        ) : done ? (
          <Button href="/settings/notifications" variant="secondary">
            {t("settings")}
          </Button>
        ) : (
          <Button
            onClick={() => {
              store.setEmailConsent({ [kind]: false });
              setDone(true);
            }}
          >
            {t("confirm")}
          </Button>
        )}
      </div>
    </Container>
  );
}
