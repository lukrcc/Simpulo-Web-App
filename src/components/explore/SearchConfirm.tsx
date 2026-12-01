"use client";

// /search/confirm?token= (CLAUDE.md "Explore-Suche ohne Treffer"): the link in the mail after "Tell me when one opens" without an account –
// only after this click does the search count (double opt-in). The saved searches live in this browser in the mock; read after mount.
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Suspense, useEffect, useState } from "react";
import { Container } from "@/components/layout/Container";
import { Button } from "@/components/ui/ActionButton";
import { useStore } from "@/lib/store";

export function SearchConfirmPage() {
  return (
    <Suspense>
      <Confirm />
    </Suspense>
  );
}

function Confirm() {
  const t = useTranslations("explore.waiting.confirm");
  const token = useSearchParams().get("token") ?? "";
  const store = useStore();
  const [result, setResult] = useState<boolean | null>(null);
  const search = store.savedSearches.find((s) => s.confirmToken === token);
  const confirm = store.confirmSavedSearch;
  const ready = store.sessionRestored;
  useEffect(() => {
    if (!ready || result !== null) return;
    const ok = token ? confirm(token) : false;
    requestAnimationFrame(() => setResult(ok));
  }, [ready, token, confirm, result]);
  if (result === null) return null;
  const place = search?.place?.name.split(",")[0].trim() ?? "";
  return (
    <Container className="flex min-h-[60svh] flex-col items-center justify-center py-16 text-center">
      <h1 className="text-h1 text-ink">{result ? t("title") : t("unknownTitle")}</h1>
      <p className="mt-3 max-w-[480px] text-body-lg text-muted">{result ? t("textPlace", { place }) : t("unknownText")}</p>
      <div className="mt-8">
        <Button href="/explore">{t("explore")}</Button>
      </div>
    </Container>
  );
}
