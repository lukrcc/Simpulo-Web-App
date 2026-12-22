"use client";

// ONE way to show money (CLAUDE.md "Einheitliche Währung pro Nutzer"): every amount in the viewer's ONE display currency (Settings › General ›
// Region; first visit from the browser's country, fallback EUR – usePreferredCurrency). An amount in another currency is converted with the
// mock rates (src/config/exchangeRates.ts) and marked "≈"; the same currency stays exact. What's charged is never converted – the pay step
// says the House's currency itself (formatCharged).
import { useMemo } from "react";
import { useFormatLocale } from "@/i18n/formatLocale";
import { convert, isCurrency } from "@/lib/currency";
import type { Currency } from "@/lib/types";
import { usePreferredCurrency } from "@/lib/usePreferredCurrency";

/** Server and browser ICU emit different spaces – one plain space everywhere (as i18n/format.ts), or hydration breaks. */
const tidy = (text: string) => text.replace(/\s/g, " ");

/** Pure: `amount` in `from`, shown in `to` – exact when the same, else "≈" and rounded to three significant digits. */
export function formatMoney(amount: number, from: string, to: string, locale = "en"): string {
  const same = from === to || !isCurrency(from) || !isCurrency(to);
  const code = same ? from : to;
  const value = same ? amount : convert(amount, from as Currency, to as Currency);
  const money = new Intl.NumberFormat(locale, { style: "currency", currency: code, ...(same ? { maximumFractionDigits: 0 } : { maximumSignificantDigits: 3 }) });
  const text = tidy(money.format(value));
  return same ? text : `≈ ${text}`;
}

/** Pure: a range "€400–600" (or "≈ €400–600"), one sign. */
export function formatMoneyRange(min: number, max: number, from: string, to: string, locale = "en"): string {
  const same = from === to || !isCurrency(from) || !isCurrency(to);
  const code = same ? from : to;
  const conv = (n: number) => (same ? n : convert(n, from as Currency, to as Currency));
  const money = new Intl.NumberFormat(locale, { style: "currency", currency: code, ...(same ? { maximumFractionDigits: 0 } : { maximumSignificantDigits: 3 }) });
  const range = tidy(money.formatRange(conv(min), conv(max)));
  return same ? range : `≈ ${range}`;
}

/** The hook: `money(amount, from)` in the viewer's currency, `range`, the viewer's code, and `charged` – exact in the currency charged. */
export function useFormatMoney() {
  const viewer = usePreferredCurrency();
  const locale = useFormatLocale();
  return useMemo(
    () => ({
      currency: viewer,
      money: (amount: number, from: string) => formatMoney(amount, from, viewer, locale),
      range: (min: number, max: number, from: string) => formatMoneyRange(min, max, from, viewer, locale),
      /** Exactly what's charged, in its own currency – the pay step only. */
      charged: (amount: number, currency: string) => formatMoney(amount, currency, currency, locale),
      /** The viewer would see a converted ("≈") amount for this currency. */
      converts: (from: string) => from !== viewer,
    }),
    [viewer, locale],
  );
}
