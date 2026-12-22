"use client";

// "Your share €660" with "What's included" folded under it (CLAUDE.md "Preisanzeige – Endpreise überall"): rent share · Simpulo service and one
// line on what the service is. Only when paying and in the House's Costs – everywhere else the end price alone, no percent, no single items.
import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { useFormatMoney } from "@/lib/formatMoney";

/**
 * `currency`: the House's. `inViewerCurrency`: shown in the viewer's one currency with "≈" when converted (the House page – one currency per
 * page, CLAUDE.md "Einheitliche Währung pro Nutzer"); without it exactly what's charged (the pay step).
 */
export function ShareBreakdown({ rentShare, service, currency, inViewerCurrency = false, breakdown = false }: { rentShare: number; service: number; currency: string; inViewerCurrency?: boolean; /** Rent share · Simpulo service folded under it – ONLY in the pay step (CLAUDE.md "Preis all-in, Aufschlüsselung nur beim Bezahlen") */ breakdown?: boolean }) {
  const t = useTranslations("shareBreakdown");
  const fm = useFormatMoney();
  const money = (n: number) => (inViewerCurrency ? fm.money(n, currency) : fm.charged(n, currency));
  return (
    <div data-share-breakdown className="flex flex-col gap-2">
      <p className="flex items-baseline justify-between gap-3">
        <span className="text-body text-muted">{t("yourShare")}</span>
        <span className="text-h2 font-semibold text-ink tabular-nums">{money(rentShare + service)}</span>
      </p>
      {breakdown && service > 0 && (
        <details className="group rounded-2xl bg-(--fill) px-4 py-2.5">
          <summary className="flex cursor-pointer list-none items-center justify-between text-small font-semibold text-ink">
            {t("included")}
            <ChevronDown aria-hidden className="size-4 transition-transform group-open:rotate-180" />
          </summary>
          <dl className="mt-2 grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 text-small">
            <dt className="text-muted">{t("rentShare")}</dt>
            <dd className="text-right tabular-nums text-ink">{money(rentShare)}</dd>
            <dt className="text-muted">{t("service")}</dt>
            <dd className="text-right tabular-nums text-ink">{money(service)}</dd>
          </dl>
          <p className="mt-1.5 text-small text-muted">{t("serviceWhy")}</p>
        </details>
      )}
    </div>
  );
}
