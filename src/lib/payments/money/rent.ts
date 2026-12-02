// The Rent card's state per person, from the ledger (CLAUDE.md "Geld im House-Chat"): in the House with their deposit → paid, until the
// start check asks for the rest; after it, paid once nothing is owed. Not in yet (accepted, nothing paid) → open, owing today's amount
// (the move-in sheet's) – `fallback` when there's no plan to ask. What's due now, never more.
import type { HouseMoney } from "./houseMoney";
import type { Member } from "./model";
import { moveInQuote } from "./quote";

const BEFORE_CHECK = new Set(["planning", "crew_joining", "place_booked"]);

export function rentStatus(money: HouseMoney | null, userId: string, fallback: number, tier?: Member["tier"], today?: string): { paid: boolean; due: number; rest: boolean } {
  const member = money?.state.members.find((m) => m.userId === userId && m.status === "in");
  if (!money) return { paid: false, due: fallback, rest: false };
  if (!member) {
    const plan = money.state.plan;
    return { paid: false, due: tier && today ? moveInQuote(plan, { tier, from: plan.startDate, to: plan.endDate }, today).today : fallback, rest: false };
  }
  if (BEFORE_CHECK.has(money.state.status)) return { paid: true, due: 0, rest: false };
  const owed = money.owed(userId).total;
  return { paid: owed <= 0, due: owed, rest: owed > 0 };
}
