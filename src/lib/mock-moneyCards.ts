// Mock (dev, demo): the payment cards in every House chat (CLAUDE.md "Payment-Karte als Status-Karte") – one Rent card from Simpulo and one
// shared cost, fixed per House so the states vary: some Houses everyone paid (folded), some half, some nobody yet; the reader sees "Pay",
// "All set for you ✓" or – as the host – "Nudge". Added when the data is built (lib/store.tsx), never stored by itself.
import type { Currency, Message, Stay, Thread } from "./mock";
import { convertApprox } from "./rates";

const hash = (s: string) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
const COSTS = ["Groceries", "Scooter rental", "Boat trip", "Welcome dinner", "Gas for the drive", "Yoga teacher"] as const;

export function withMoneyCards(threads: Thread[], stays: readonly Stay[]): Thread[] {
  return threads.map((thread) => {
    if (thread.type !== "house") return thread;
    const hasRent = thread.messages.some((m) => m.card?.kind === "payment");
    const hasCost = thread.messages.some((m) => m.card?.kind === "cost");
    if (hasRent && hasCost) return thread;
    const stay = stays.find((s) => s.id === thread.houseId);
    if (!stay || !stay.startDate || stay.isExample) return thread;
    const n = hash(stay.id);
    const guests = thread.participantIds.filter((id) => id !== stay.hostId);
    if (guests.length === 0) return thread;
    // Three states by the House: everyone paid · about half · nobody yet.
    // A rent whose deadline has passed is paid by everyone (an open rent is a near deadline, not an old one – CLAUDE.md "Your houses: Coming up").
    const start = Date.parse(`${stay.startDate}T12:00:00Z`);
    const deadline = start - 7 * 86_400_000;
    const state = deadline < Date.now() ? 0 : n % 3;
    const paidIds = state === 0 ? guests : state === 1 ? guests.filter((_, i) => i % 2 === 0) : [];
    const share = Math.round((stay.pricePerPerson ?? stay.budgetPerPerson?.min ?? 500) / 10) * 10;
    const sentAt = new Date(start - 10 * 86_400_000).toISOString();
    const rent: Message = {
      id: `rent-${stay.id}`,
      threadId: thread.id,
      senderId: "system",
      text: "",
      createdAt: sentAt,
      card: { kind: "payment", amountPerPerson: share, currency: stay.currency, deadline: new Date(deadline).toISOString(), month: stay.startDate.slice(0, 7), paidIds },
    };
    const payer = thread.participantIds[n % thread.participantIds.length];
    // 60–180 € in the House's own currency, rounded to two significant steps.
    const eur = 60 + (n % 9) * 15;
    const raw = stay.currency === "EUR" ? eur : convertApprox(eur, "EUR", stay.currency as Currency);
    const step = 10 ** Math.max(0, Math.floor(Math.log10(raw)) - 1);
    const total = Math.round(raw / step) * step;
    const each = Math.round((total / thread.participantIds.length) * 100) / 100;
    const cost: Message = {
      id: `cost-${stay.id}`,
      threadId: thread.id,
      senderId: payer,
      text: "",
      createdAt: new Date(start - 2 * 86_400_000).toISOString(),
      card: {
        kind: "cost",
        title: COSTS[n % COSTS.length],
        amount: total,
        currency: stay.currency,
        paidBy: payer,
        split: thread.participantIds.map((userId) => ({ userId, amount: each })),
        // Older than ten days: everyone has paid it back.
        settled: state === 0 || start - 2 * 86_400_000 < Date.now() - 10 * 86_400_000 ? thread.participantIds : thread.participantIds.filter((_, i) => i % 3 === 1),
      },
    };
    // In time order among the chat's messages.
    // A shared cost only once it happened (two days before the start) – never one dated in the future.
    const costHappened = Date.parse(cost.createdAt) <= Date.now();
    const messages = [...thread.messages, ...(hasRent ? [] : [rent]), ...(hasCost || !costHappened ? [] : [cost])].toSorted((a, b) => a.createdAt.localeCompare(b.createdAt));
    return { ...thread, messages };
  });
}
