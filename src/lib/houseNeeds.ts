// What a House needs from one person right now (CLAUDE.md "Nachrichten vs. Aufgaben vs. House-Seite") – ONE pure list behind the House
// page's "Needs you", the Houses tab badge and the lines of Your houses' "Needs you" (draw, pick a room). A task may also stand as a card in
// the House chat, but never only there. No clock inside: the caller passes now.
import { lotteryApplies, lotteryPhase, nextPicker, pickingOpen } from "@/lib/lottery";
import { getCrew, getCrewThread, type StoreData } from "@/lib/store";
import type { ChatCard, Message, Payment, Stay, Thread } from "@/lib/types";

export type HouseNeedKind = "pay" | "requests" | "confirmPaid" | "lottery" | "roomPick" | "vote" | "task";

export type HouseNeed =
  | { key: string; kind: "pay"; amount: number; currency: string }
  | { key: string; kind: "requests" | "confirmPaid"; count: number }
  | { key: string; kind: "lottery" | "roomPick" }
  | { key: string; kind: "vote"; question: string }
  | { key: string; kind: "task"; title: string; taskId: string };

type Data = StoreData & { payments: Payment[]; threads: Thread[] };
type PollMessage = Message & { card: Extract<ChatCard, { kind: "poll" }> };

/** The kinds that count into the Houses tab badge (a vote and a task of your own stay on the House page). */
export const BADGE_NEEDS: readonly HouseNeedKind[] = ["pay", "requests", "confirmPaid", "lottery", "roomPick"];

export function houseNeedsOf(data: Data, stay: Stay, me: string | null, nowMs: number): HouseNeed[] {
  if (!me) return [];
  const isHost = stay.hostId === me;
  const crew = getCrew(data, stay).map((u) => u.id);
  if (!isHost && !crew.includes(me)) return [];
  const nowIso = new Date(nowMs).toISOString();
  const out: HouseNeed[] = [];
  const mine = data.payments.find((p) => p.stayId === stay.id && p.userId === me && p.status === "pending" && !p.claimedPaidAt);
  if (mine && !isHost) out.push({ key: `pay-${stay.id}`, kind: "pay", amount: mine.total, currency: stay.currency });
  // Only an owed share is a need: the host booked the place or asked for shares (CLAUDE.md "Beitreten und Bezahlen getrennt") – joining owes nothing.
  if (isHost) {
    const requests = data.joinRequests.filter((r) => r.stayId === stay.id && (r.status === "pending" || r.status === "waitlist_requested")).length;
    if (requests > 0) out.push({ key: `requests-${stay.id}`, kind: "requests", count: requests });
    const claimed = data.payments.filter((p) => p.stayId === stay.id && p.status === "pending" && p.claimedPaidAt).length;
    if (claimed > 0) out.push({ key: `confirm-${stay.id}`, kind: "confirmPaid", count: claimed });
  }
  // "Who picks first?" (lib/lottery.ts): open three days before move-in – your answer is missing.
  if (crew.includes(me) && lotteryApplies(stay, crew.length)) {
    if (lotteryPhase(stay, nowMs) === "waiting" && !stay.lottery?.choices[me]) out.push({ key: `lottery-${stay.id}`, kind: "lottery" });
    if (pickingOpen(stay, nowMs) && nextPicker(stay, crew) === me) out.push({ key: `pick-${stay.id}`, kind: "roomPick" });
  }
  const thread = getCrewThread(data, stay.id);
  for (const m of (thread?.messages ?? []).filter((x): x is PollMessage => x.card?.kind === "poll")) {
    if (m.card.deadline && m.card.deadline < nowIso) continue;
    if (m.card.options.some((o) => o.votes.includes(me))) continue;
    out.push({ key: `vote-${m.id}`, kind: "vote", question: m.card.question });
  }
  for (const task of stay.tasks ?? []) if (!task.done && task.assigneeId === me) out.push({ key: `task-${task.id}`, kind: "task", title: task.title, taskId: task.id });
  return out;
}

/** Every House of one person (host or in the crew, not over, not an example) with what it needs. */
export function allHouseNeeds(data: Data, me: string | null, nowMs: number): { stay: Stay; needs: HouseNeed[] }[] {
  if (!me) return [];
  const today = new Date(nowMs).toISOString().slice(0, 10);
  return data.stays
    .filter((s) => !s.isExample && !s.cancelledAt && s.status !== "draft" && s.endDate >= today)
    .map((stay) => ({ stay, needs: houseNeedsOf(data, stay, me, nowMs) }))
    .filter((x) => x.needs.length > 0);
}
