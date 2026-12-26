// What a House needs from one person right now (CLAUDE.md "Nachrichten vs. Aufgaben vs. House-Seite") – ONE pure list behind the House
// page's "Needs you", the Houses tab badge and the lines of Your houses' "Needs you" (draw, pick a room). A task may also stand as a card in
// the House chat, but never only there. No clock inside: the caller passes now.
import { lotteryApplies, lotteryPhase, nextPicker, pickingOpen } from "@/lib/lottery";
import { houseStateOf } from "@/lib/housePhase";
import { hostTasks } from "@/lib/houseTasks";
import { requestExpiresAt } from "@/lib/requests";
import { crewInOf, getCrew, getCrewThread, type StoreData } from "@/lib/store";
import type { ChatCard, Message, Payment, Stay, Thread } from "@/lib/types";

export type HouseNeedKind = "pay" | "joinRequest" | "confirmPaid" | "choosePlace" | "book" | "lottery" | "roomPick" | "vote" | "task";

export type HouseNeed =
  | { key: string; kind: "pay"; amount: number; currency: string }
  /** The open join requests of a House you host, bundled (CLAUDE.md "Beitrittsanfragen in Needs you"): who asks, the one pending request
   *  to answer right in the line when it's just one, the deadline (the first one's expiry). */
  | { key: string; kind: "joinRequest"; count: number; userIds: string[]; requestId?: string; dueAt?: string }
  | { key: string; kind: "confirmPaid"; count: number }
  /** Choose the place: its deadline when the crew votes on the place (`accommodationVote.deadline`, YYYY-MM-DD). */
  | { key: string; kind: "choosePlace" | "book" | "lottery" | "roomPick"; dueAt?: string }
  | { key: string; kind: "vote"; question: string }
  | { key: string; kind: "task"; title: string; taskId: string };

type Data = StoreData & { payments: Payment[]; threads: Thread[] };
type PollMessage = Message & { card: Extract<ChatCard, { kind: "poll" }> };

/** The kinds that count into the Houses tab badge (a vote and a task of your own stay on the House page). */
export const BADGE_NEEDS: readonly HouseNeedKind[] = ["pay", "joinRequest", "confirmPaid", "choosePlace", "book", "lottery", "roomPick"];

export function houseNeedsOf(data: Data, stay: Stay, me: string | null, nowMs: number): HouseNeed[] {
  if (!me) return [];
  const isHost = stay.hostId === me;
  const crew = getCrew(data, stay).map((u) => u.id);
  if (!isHost && !crew.includes(me)) return [];
  const nowIso = new Date(nowMs).toISOString();
  const out: HouseNeed[] = [];
  // The same source as Your houses (lib/housePhase.ts): an open share only in phase "pay".
  const state = houseStateOf(stay, data.payments, crewInOf(data, stay), me);
  if (state.payOpen && state.amount !== null) out.push({ key: `pay-${stay.id}`, kind: "pay", amount: state.amount, currency: stay.currency });
  // Only an owed share is a need: the host booked the place or asked for shares (CLAUDE.md "Beitreten und Bezahlen getrennt") – joining owes nothing.
  if (isHost) {
    // The same source as the Manage page's black card: pending and waitlist requests, oldest first.
    const open = data.joinRequests.filter((r) => r.stayId === stay.id && (r.status === "pending" || r.status === "waitlist_requested")).toSorted((a, b) => a.createdAt.localeCompare(b.createdAt));
    if (open.length > 0) {
      const pending = open.filter((r) => r.status === "pending");
      out.push({ key: `requests-${stay.id}`, kind: "joinRequest", count: open.length, userIds: open.map((r) => r.userId), requestId: open.length === 1 ? pending[0]?.id : undefined, dueAt: pending.map(requestExpiresAt).toSorted()[0] });
    }
    const claimed = data.payments.filter((p) => p.stayId === stay.id && p.status === "pending" && p.claimedPaidAt).length;
    if (claimed > 0) out.push({ key: `confirm-${stay.id}`, kind: "confirmPaid", count: claimed });
    // Choose the place / confirm the booking – their own entries, never hiding the requests (a card shows one task, Needs you shows all).
    const vote = stay.accommodationVote;
    const placeDue = vote && !vote.closedAt && !vote.decidedOptionId ? vote.deadline : undefined;
    for (const task of hostTasks(data, stay)) if (task.kind === "choosePlace" || task.kind === "book") out.push({ key: `${task.kind}-${stay.id}`, kind: task.kind, ...(task.kind === "choosePlace" && placeDue ? { dueAt: placeDue } : {}) });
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

/** Most urgent first (CLAUDE.md "Beitrittsanfragen in Needs you"): overdue → due today → the rest (by deadline, none last). */
export function urgencyRank(dueAt: string | undefined, nowMs: number): 0 | 1 | 2 {
  if (!dueAt) return 2;
  const today = new Date(nowMs).toISOString().slice(0, 10);
  if (Date.parse(dueAt) < nowMs) return 0;
  return dueAt.slice(0, 10) === today ? 1 : 2;
}
export const byUrgency = (nowMs: number) => <T extends { due?: string }>(a: T, b: T) =>
  urgencyRank(a.due, nowMs) - urgencyRank(b.due, nowMs) || (a.due ?? "9999").localeCompare(b.due ?? "9999");
