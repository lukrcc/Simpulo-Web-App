// Admin › Geld › Rechner (CLAUDE.md "Geld › Rechner"): a simulation – assumptions in, results out. No money targets: nothing here is a goal,
// nothing is saved as one, nothing is measured against one. The assumptions are remembered per admin (lib/admin/calculator.ts).
import { FIRST_MONTH_FEE_PERCENT } from "@/lib/fees";

export type CalculatorKey = "fullHouses" | "fillRate" | "people" | "price" | "fee" | "paymentFee" | "costs";

export interface CalculatorField {
  key: CalculatorKey;
  /** Default value */
  value: number;
  step: number;
  min: number;
  max: number;
  /** How it's shown: a count, a percent (with decimals by step), euros */
  unit: "count" | "percent" | "eur";
}

/** The assumptions in their order on the page. */
export const CALCULATOR_FIELDS: readonly CalculatorField[] = [
  { key: "fullHouses", value: 15, step: 1, min: 0, max: 10_000, unit: "count" },
  { key: "fillRate", value: 25, step: 1, min: 1, max: 100, unit: "percent" },
  { key: "people", value: 4, step: 1, min: 1, max: 30, unit: "count" },
  { key: "price", value: 700, step: 50, min: 0, max: 20_000, unit: "eur" },
  { key: "fee", value: FIRST_MONTH_FEE_PERCENT, step: 0.5, min: 0, max: 50, unit: "percent" },
  { key: "paymentFee", value: 2.2, step: 0.1, min: 0, max: 10, unit: "percent" },
  { key: "costs", value: 300, step: 50, min: 0, max: 1_000_000, unit: "eur" },
];

/** Who carries the payment fee: Simpulo (it's deducted) or the guest (shown, not deducted). */
export const PAYMENT_FEE_BEARERS = ["simpulo", "guest"] as const;
export type PaymentFeeBearer = (typeof PAYMENT_FEE_BEARERS)[number];
export const DEFAULT_BEARER: PaymentFeeBearer = "simpulo";

/** The fill-rate scenarios below the results (percent). */
export const FILL_SCENARIOS = [20, 25, 35, 50] as const;
