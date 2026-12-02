import type { CardDef } from "./types";

/**
 * Geld: Verlauf · Kosten · Gäste · Hosts · Zahlungen · Steuern · Entnahmen · Prognose · Einnahmequellen · Rechner (ten, 4 + 4 + 2 – the sources: the
 * marketplace fee and every lab with status „Einnahme“, CLAUDE.md „Labore: Weg und Status“).
 */
export const MONEY_CARDS: readonly CardDef[] = [
  { topic: "history", icon: "BarChart3", tab: "history", main: "revenue", subs: ["profit", "bookingVolume"] },
  { topic: "costs", icon: "MinusCircle", tab: "costs", main: "costs", subs: ["stripeFees", "otherCosts"] },
  { topic: "guests", icon: "User", tab: "guests", main: "perGuest", subs: ["valuePerGuestYear", "refunds"] },
  { topic: "hosts", icon: "Home", tab: "hosts", main: "valuePerHostYear", subs: ["hostFeeShare", "proHosts"] },
  { topic: "payments", icon: "CreditCard", tab: "payments", main: "openPayouts", subs: ["paidOut", "paymentIssues"] },
  { topic: "taxes", icon: "Percent", tab: "taxes", main: "taxReserve", subs: ["nextDeadline", "deadlines"] },
  { topic: "withdrawals", icon: "ArrowUpRight", tab: "withdrawals", main: "withdrawals", subs: ["inCompany", "profitYear"] },
  { topic: "forecast", icon: "TrendingUp", tab: "forecast", main: "monthForecast", subs: ["forecastProfit", "takeRate"] },
  { topic: "sources", icon: "Coins", tab: "sources", main: "sources", subs: ["source-0", "source-1", "source-2"], target: false },
  // Rechner: a simulation (CLAUDE.md "Geld › Rechner") – Houses online needed, at which fill rate, the simulated revenue; never a target.
  { topic: "calculator", title: "calculatorCard", icon: "Calculator", tab: "calculator", main: "calcNeeded", subs: ["calcFill", "calcRevenue"], target: false },
  // Zahlungsfluss: a page to look things up (CLAUDE.md "Geld › Zahlungsfluss") – only in the topic row, next to Rechner; no numbers.
  { topic: "flow", icon: "GitBranch", tab: "flow", main: "calcNeeded", hideCard: true, target: false },
];
