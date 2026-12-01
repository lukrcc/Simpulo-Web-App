"use client";

// Admin › Geld › Rechner (CLAUDE.md "Geld › Rechner"): the assumptions (remembered per admin – localStorage, try/catch, read through
// useSyncExternalStore: the server and the first render use the defaults, CLAUDE.md "Hydration") and the results, computed live. A
// simulation only: no targets, nothing measured against a money value. TODO(backend): on the admin's account.
import { useCallback, useSyncExternalStore } from "react";
import { CALCULATOR_FIELDS, DEFAULT_BEARER, PAYMENT_FEE_BEARERS, type CalculatorKey, type PaymentFeeBearer } from "@/config/admin/calculator";
import { useStore } from "@/lib/store";

export type CalculatorValues = Record<CalculatorKey, number> & { bearer: PaymentFeeBearer };

export const CALCULATOR_DEFAULTS: CalculatorValues = {
  ...(Object.fromEntries(CALCULATOR_FIELDS.map((f) => [f.key, f.value])) as Record<CalculatorKey, number>),
  bearer: DEFAULT_BEARER,
};

/** A value on its field's grid and inside its bounds (no float dust: 2.2 + 0.1 stays 2.3). */
export function clampField(key: CalculatorKey, value: number): number {
  const f = CALCULATOR_FIELDS.find((x) => x.key === key)!;
  const decimals = (String(f.step).split(".")[1] ?? "").length;
  const snapped = Math.round(value / f.step) * f.step;
  return Number(Math.min(f.max, Math.max(f.min, snapped)).toFixed(decimals));
}

/** Houses online needed for a number of full Houses at a fill rate (percent), rounded up. */
export const housesNeeded = (fullHouses: number, fillRate: number) => (fillRate > 0 ? Math.ceil(fullHouses / (fillRate / 100)) : 0);

/** The results, per month (and the year). */
export function simulate(v: CalculatorValues) {
  const volume = v.fullHouses * v.people * v.price;
  const revenue = volume * (v.fee / 100);
  const paymentFees = volume * (v.paymentFee / 100);
  const deducted = v.bearer === "simpulo" ? paymentFees : 0;
  const beforeTax = revenue - deducted - v.costs;
  return { needed: housesNeeded(v.fullHouses, v.fillRate), volume, revenue, paymentFees, deducted, beforeTax, perYear: beforeTax * 12 };
}

const listeners = new Set<() => void>();
const keyOf = (userId: string | null) => `simpulo:admin:calculator:${userId ?? "anon"}`;
let cache: { raw: string | null; value: CalculatorValues } = { raw: null, value: CALCULATOR_DEFAULTS };

function parse(raw: string | null): CalculatorValues {
  if (raw === cache.raw) return cache.value;
  let value = CALCULATOR_DEFAULTS;
  try {
    const data = raw ? (JSON.parse(raw) as Partial<CalculatorValues>) : {};
    value = { ...CALCULATOR_DEFAULTS };
    for (const f of CALCULATOR_FIELDS) if (typeof data[f.key] === "number") value[f.key] = clampField(f.key, data[f.key]!);
    if ((PAYMENT_FEE_BEARERS as readonly string[]).includes(data.bearer ?? "")) value.bearer = data.bearer!;
  } catch {
    value = CALCULATOR_DEFAULTS;
  }
  cache = { raw, value };
  return value;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => e.key?.startsWith("simpulo:admin:calculator:") && listener();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** The admin's assumptions and a setter (a partial update). */
export function useCalculator(): [CalculatorValues, (next: Partial<CalculatorValues>) => void] {
  const userId = useStore().currentUserId;
  const key = keyOf(userId);
  const values = useSyncExternalStore(
    subscribe,
    () => {
      try {
        return parse(localStorage.getItem(key));
      } catch {
        return CALCULATOR_DEFAULTS;
      }
    },
    () => CALCULATOR_DEFAULTS,
  );
  const set = useCallback(
    (next: Partial<CalculatorValues>) => {
      const merged = { ...values, ...next };
      try {
        localStorage.setItem(key, JSON.stringify(merged));
      } catch {
        // not remembered – still applies until the page is left
        cache = { raw: JSON.stringify(merged), value: merged };
      }
      for (const l of listeners) l();
    },
    [key, values],
  );
  return [values, set];
}
