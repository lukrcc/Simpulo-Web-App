// Which wallet button the payment shows (CLAUDE.md "Bezahl-Sheet: Wallets dynamisch"): Apple devices in Safari → Apple Pay, Chrome / Android →
// Google Pay, anything else → no wallet button. Never both. A mock read of the user agent now; TODO(stripe): the Express Checkout Element
// decides by itself (it only offers what the device can pay with) – this function then only picks the order.
export type Wallet = "apple_pay" | "google_pay";

/** Pure: the wallet for a user agent; `override` from the Dev menu ("auto" = read the agent). */
export function getWallet(userAgent: string, override: "auto" | Wallet | "none" = "auto"): Wallet | null {
  if (override !== "auto") return override === "none" ? null : override;
  const ua = userAgent;
  const apple = /iPhone|iPad|iPod|Macintosh/i.test(ua);
  const otherBrowser = /Chrome|CriOS|FxiOS|Firefox|EdgA?|EdgiOS|OPR|SamsungBrowser/i.test(ua);
  if (apple && /Safari/i.test(ua) && !otherBrowser) return "apple_pay";
  if (/Android/i.test(ua) || /Chrome|CriOS/i.test(ua)) return "google_pay";
  return null;
}
