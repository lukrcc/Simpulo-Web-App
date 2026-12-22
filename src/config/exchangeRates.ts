// The exchange rates the app shows converted amounts with – one place (src/lib/formatMoney.ts reads them through lib/currency.ts).
/**
 * Mock exchange rates – units per 1 EUR, fixed (CLAUDE.md "Einheitliche Währung pro Nutzer").
 * TODO(backend): later fetched once a day by the backend (e.g. ECB reference rates) and cached – the browser only reads the day's table.
 * Never used for what's charged: a House is always charged in its own currency.
 */
export const RATES_PER_EUR: Record<(typeof import("@/lib/currency").CURRENCY_CODES)[number], number> = {
  EUR: 1, USD: 1.08, GBP: 0.85, CHF: 0.95, CAD: 1.47, AUD: 1.65, NZD: 1.8, JPY: 162, KRW: 1470, CNY: 7.8, HKD: 8.4, TWD: 34.8, SGD: 1.45,
  THB: 38.5, IDR: 17500, VND: 27400, PHP: 61, MYR: 5.05, INR: 90, LKR: 325, NPR: 144, AED: 3.97, SAR: 4.05, QAR: 3.93, ILS: 4.0, JOD: 0.77,
  TRY: 36, GEL: 2.95, MAD: 10.8, EGP: 52, ZAR: 19.8, KES: 140, TZS: 2900, MXN: 19.5, BRL: 5.9, ARS: 1050, CLP: 1010, COP: 4400, PEN: 4.05,
  CRC: 560, SEK: 11.5, NOK: 11.6, DKK: 7.46, ISK: 150, PLN: 4.3, CZK: 25.2, HUF: 395, RON: 4.97, BGN: 1.96,
};
