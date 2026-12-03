// What the move-in sheet shows (CLAUDE.md "Geld-Oberflächen"), from the House's money plan – pure, no clock. The same numbers HouseMoney
// charges: the estimated share by tier (for the person's days), the host fee, Simpulo's fee on the rent part, "never more than" (the cap
// + its fee + the host fee), today's deposit with its fee, the rest at the start check.
import { hostFeeFor, type HouseMoneyPlan, type Member } from "./model";
import { capFor, daysBetween, depositFor, estimatedShare, feeOf, round, startCheckDate, totalDays } from "./rules";

export interface MoveInQuote {
  currency: string;
  rentTotal: number;
  people: number;
  share: number;
  hostFee: number;
  fee: number;
  total: number;
  max: number | null;
  /** Charged today: the deposit and its fee (after the start check: everything) */
  today: number;
  rest: number;
  restOn: string;
  depositPercent: number;
}

export function moveInQuote(plan: HouseMoneyPlan, m: Pick<Member, "tier" | "from" | "to" | "addOns">, today: string): MoveInQuote {
  // The host fee: what everyone pays (an included offer) + the extras this guest chose.
  const hostFee = hostFeeFor(plan, m);
  const part = daysBetween(m.from, m.to) / totalDays(plan);
  const share = round(estimatedShare(plan, m.tier) * part);
  const fee = feeOf(plan, share);
  const total = share + hostFee + fee;
  const cap = capFor(plan, m);
  const max = cap + hostFee + feeOf(plan, cap);
  const restOn = startCheckDate(plan);
  const deposit = depositFor(plan, m.tier);
  const now = today >= restOn ? total : deposit + feeOf(plan, deposit);
  return { currency: plan.currency, rentTotal: plan.rentTotal, people: Math.max(1, plan.places.length), share, hostFee, fee, total, max: max > total ? max : null, today: now, rest: Math.max(0, total - now), restOn, depositPercent: plan.depositPercent };
}
