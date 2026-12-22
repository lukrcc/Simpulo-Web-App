"use client";

import { useFormatLocale } from "@/i18n/formatLocale";
import { useTranslations } from "next-intl";
import { useFormat } from "@/i18n/format";
import type { Currency, Stay } from "@/lib/types";
import { usePreferredCurrency } from "@/lib/usePreferredCurrency";
import { useStore } from "@/lib/store";
import { useHydrated } from "@/lib/useHydrated";
import { getHousePrice, housePriceParts } from "@/lib/pricing";
import { formatMoney } from "@/lib/formatMoney";

type PricedStay = Pick<Stay, "accommodationStatus" | "pricePerPerson" | "budgetPerPerson" | "currency"> & Partial<Pick<Stay, "hostFeePerPerson" | "hostId">>;

/** The viewer for prices – after the mount only (the first render is the guest's price). The host sees their own share without service. */
function usePriceViewer(): string | null {
  const me = useStore().currentUserId;
  return useHydrated() ? me : null;
}

/** An amount of the House in the viewer's currency (profile, else browser) and number format. */
export function useViewerAmount(): (amount: number, from: Currency) => string {
  const format = useFormat();
  const currency = usePreferredCurrency() ?? "EUR";
  const locale = useFormatLocale();
  return (amount, from) => format.viewerAmount(amount, from, currency, locale);
}

/** A card's price as parts (CLAUDE.md "Preis auf Karten – eine Zahl"): "€560 pp" and whether it is an estimate ("est."), plus the cap. */
export function useViewerPrice(stay: PricedStay & Partial<Pick<Stay, "priceCap">>) {
  const format = useFormat();
  const currency = usePreferredCurrency() ?? "EUR";
  const locale = useFormatLocale();
  const viewer = usePriceViewer();
  return format.viewerPrice(stay, currency, locale, viewer);
}

/**
 * One price on every card (CLAUDE.md "House-Karten: Avatar-Gruppe + Preiszeile"): "€660 pp", a range "€570–€740 pp", "≈ " in front only when
 * converted – from getHousePrice (the one price function) and formatMoney. No "est.", no "at 6 of 6" on cards: the House page tells that.
 * `approx` (ideas) is kept for the callers but shows the same format.
 */
export function CardPrice({ stay, className, as: Tag = "p" }: { stay: PricedStay & Partial<Pick<Stay, "priceCap">>; className?: string; /** "span" inside a line of its own */ as?: "p" | "span"; approx?: boolean }) {
  const t = useTranslations("common");
  const code = usePreferredCurrency() ?? "EUR";
  const locale = useFormatLocale();
  const viewer = usePriceViewer();
  const price = getHousePrice(stay as Parameters<typeof getHousePrice>[0], code, viewer);
  if (!price) return <Tag className={className}>{t("budgetTbd")}</Tag>;
  // getHousePrice already converted to the viewer's currency – formatMoney formats it exactly; the "≈" says it was converted.
  const one = (n: number) => formatMoney(n, code, code, locale);
  const shown = (code !== stay.currency ? "≈ " : "") + (price.max && price.max > price.amount ? `${one(price.amount)}–${one(price.max)}` : one(price.amount));
  return <Tag className={className}>{t(price.from ? "pricePerPersonFrom" : "pricePerPersonShort", { price: shown })}</Tag>;
}

export function useViewerPriceLabel(stay: PricedStay): string {
  const format = useFormat();
  const currency = usePreferredCurrency() ?? "EUR";
  const locale = useFormatLocale();
  const viewer = usePriceViewer();
  return format.viewerPriceLabel(stay, currency, locale, viewer);
}
/**
 * The House page's cost card: the same price as the capsule (housePriceParts reads housePricePerPerson) as "Your share", and its two parts
 * (rent · Simpulo service) that add up to it – in the viewer's one currency, "≈" when converted. Ranges for a price still to be set.
 */
export function useViewerPriceParts(stay: Stay) {
  const currency = usePreferredCurrency() ?? "EUR";
  const locale = useFormatLocale();
  const viewer = usePriceViewer();
  const parts = housePriceParts(stay, currency, viewer);
  if (!parts) return null;
  const approx = currency !== stay.currency ? "≈ " : "";
  const one = (n: number) => formatMoney(n, currency, currency, locale);
  const span = (lo: number, hi: number) => approx + (hi > lo ? `${one(lo)}–${one(hi)}` : one(lo));
  return {
    total: span(parts.total.amount, parts.total.max ?? parts.total.amount),
    rent: span(parts.rent.lo, parts.rent.hi),
    service: parts.service.hi > 0 ? span(parts.service.lo, parts.service.hi) : null,
    estimated: parts.total.estimated,
    from: parts.total.from === true,
    cap: parts.total.cap === null ? null : approx + one(parts.total.cap),
  };
}
