// The money system of a House (CLAUDE.md "Geldsystem"): HouseMoney (the one way in), the plan from a House, the engine by environment.
import { ROOM_FACTORS, type RoomTier } from "@/config/houses";
import { CHECKOUT_POLICY } from "@/config/checkout";
import { includedOfferOf, optionalExtrasOf } from "@/lib/houseModel";
import { bedsOf, roomsOf } from "@/lib/houses/rules";
import type { Stay } from "@/lib/types";
import { HouseMoney } from "./houseMoney";
import type { HouseMoneyPlan } from "./model";
import { createProvider } from "./providerOf";
import { feeForStay, stayMonths } from "@/lib/fees";

export { HouseMoney, type MoneyEvent } from "./houseMoney";
export type * from "./model";
export * from "./rules";
export { createProvider, providerName } from "./providerOf";
export { MockPaymentProvider } from "./mockProvider";
export { moveInQuote, type MoveInQuote } from "./quote";
export { rentStatus } from "./rent";

/** The money plan of a House: its rent, rooms with tiers (one place per bed), the cap base, the deposit and start-check rules, fees. */
export function moneyPlanOf(stay: Stay, opts: { factors?: Record<RoomTier, number>; depositPercent?: number } = {}): HouseMoneyPlan {
  const places = roomsOf(stay).flatMap((room) => Array.from({ length: bedsOf(room) }, () => room.tier ?? "standard"));
  const perPerson = stay.pricePerPerson ?? (stay.budgetPerPerson ? (stay.budgetPerPerson.min + stay.budgetPerPerson.max) / 2 : 0);
  const rentTotal = stay.totalPrice ?? Math.round(perPerson * Math.max(1, stay.spotsTotal));
  return {
    houseId: stay.id,
    hostId: stay.hostId,
    rentTotal,
    currency: stay.currency,
    startDate: stay.startDate,
    endDate: stay.endDate,
    places,
    factors: { ...ROOM_FACTORS, ...opts.factors },
    capBase: stay.priceCap ?? stay.budgetPerPerson?.max ?? Math.round(perPerson * 1.25),
    depositPercent: opts.depositPercent ?? CHECKOUT_POLICY.depositPercent,
    startCheckDays: stay.startCheckDays ?? CHECKOUT_POLICY.restDaysBefore,
    minCrew: stay.minRoomsToStart ?? Math.min(3, stay.spotsTotal),
    // The host fee everyone pays: an included offer only; optional extras are each guest's choice (CLAUDE.md "Move-in-Konfigurator").
    hostFeePerPerson: includedOfferOf(stay) ? (stay.hostFeePerPerson ?? 0) : 0,
    ...(optionalExtrasOf(stay).length ? { extras: optionalExtrasOf(stay).map((x) => ({ id: x.id, price: x.price })) } : {}),
    // The fee steps by month (lib/fees.ts): over the whole stay one blended percent – 10 % up to three months, less on longer stays.
    feePercent: feeForStay(100, stayMonths(stay)),
    freeWithdrawHours: CHECKOUT_POLICY.fullRefundHours,
  };
}

/** A House's money with the engine of the environment (PAYMENTS_PROVIDER). */
export const houseMoneyFor = (plan: HouseMoneyPlan, delayMs = 0) => new HouseMoney(plan, createProvider(undefined, delayMs));
