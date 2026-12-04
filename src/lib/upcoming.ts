// The Overview list of Your houses, defined once (CLAUDE.md "Logik der Overview-Liste"). Only what the person has to DO (action) or BE
// THERE for (date), plus a few optional set-ups without a date (optional, "Anytime"). Pure information – someone paid, someone joined, a
// payout comes – never goes into the list. Mock: the deadlines are computed here from the data (config/policies.ts UPCOMING_POLICY); the
// backend will store dueAt with each item. `push` is only prepared (true for action and date) – nothing sends a push yet.
import { UPCOMING_POLICY } from "@/config/policies";
import { shortNameOf } from "@/lib/shortName";
import type { TodoKind } from "@/config/todo";
import type { JoinRequest, Payment, Stay, User } from "./types";

export type UpcomingType = "action" | "date" | "optional";

/** What an item is about – a task kind (config/todo.ts) or a date of a House. */
export type UpcomingKind = TodoKind | "checkIn" | "moveOut" | "payRest";

export interface UpcomingItem {
  key: string;
  kind: UpcomingKind;
  type: UpcomingType;
  houseId: string | null;
  label: string;
  /** The House's full name, as the line shows it (empty: not about a House) */
  house: string;
  /** ISO – the deadline (action) or the day (date); null only for optional ("Anytime") */
  dueAt: string | null;
  /** Prepared: a push for this item (action and date) – no push is sent yet */
  push: boolean;
}

/** Set-ups that can wait – the only ones without a date ("Anytime"). */
export const OPTIONAL_KINDS: readonly TodoKind[] = ["verify", "profile", "payouts", "fill"];

const HOUR = 3_600_000;
const plusHours = (iso: string, h: number) => new Date(Date.parse(iso) + h * HOUR).toISOString();
const minusDays = (day: string, d: number) => new Date(Date.parse(`${day}T12:00:00Z`) - d * 24 * HOUR).toISOString();

/**
 * An action's deadline (mock): pay the deposit = the yes + 48 h (the House's payment window, else the request + 48 h) · review requests = the
 * oldest open request + 48 h · pick one = 24 h · "Keep it going?" = move out − 7 days · the rest = the start check (its own date) · otherwise
 * the deadline the item brings, else now (an action is due now).
 */
export function dueAtOf(kind: TodoKind, ctx: { stay?: Stay; own?: string; joinRequests: readonly JoinRequest[]; me: string | null; now: string }): string {
  const { stay, own, joinRequests, me, now } = ctx;
  switch (kind) {
    case "pay":
    case "offer": {
      if (own) return own;
      if (stay?.paymentDueAt) return stay.paymentDueAt;
      const mine = stay && joinRequests.find((r) => r.stayId === stay.id && r.userId === me);
      return mine ? plusHours(mine.createdAt, UPCOMING_POLICY.payDepositHours) : now;
    }
    case "requests": {
      const open = stay ? joinRequests.filter((r) => r.stayId === stay.id && r.status === "pending").map((r) => r.createdAt).toSorted() : [];
      return open[0] ? plusHours(open[0], UPCOMING_POLICY.reviewHours) : (own ?? now);
    }
    case "overlap":
      return plusHours(now, UPCOMING_POLICY.pickOneHours);
    case "handover":
    case "nextHost":
      return stay?.endDate ? minusDays(stay.endDate, UPCOMING_POLICY.keepGoingDaysBefore) : (own ?? now);
    case "invite": {
      const invite = stay && joinRequests.find((r) => r.stayId === stay.id && r.userId === me && r.status === "invited");
      return invite?.reservedUntil ?? own ?? now;
    }
    default:
      return own ?? now;
  }
}

/** Sorted by dueAt; optional (no date) last. */
export const byDue = <T extends { dueAt: string | null }>(a: T, b: T) => (a.dueAt ?? "9999").localeCompare(b.dueAt ?? "9999");
/** The list's order (CLAUDE.md "Overview-Liste: Aufgabe vs. Termin"): by day; on the same day a task before a date; optional last. */
export const byDayThenAction = <T extends { dueAt: string | null; type: UpcomingType }>(a: T, b: T) =>
  (a.dueAt?.slice(0, 10) ?? "9999").localeCompare(b.dueAt?.slice(0, 10) ?? "9999") || Number(a.type === "date") - Number(b.type === "date") || byDue(a, b);

/** Opened, only what's due in the next UPCOMING_POLICY.windowDays (and the optional ones). */
export const withinWindow = (item: { dueAt: string | null }, now: string) => item.dueAt === null || Date.parse(item.dueAt) <= Date.parse(now) + UPCOMING_POLICY.windowDays * 24 * HOUR;

/** A task the person has right now (derived from the House state by the caller – needsYou, chat cards). */
export interface UpcomingTask {
  key: string;
  kind: TodoKind;
  label: string;
  houseId?: string;
  /** A deadline the task already brings (a poll's, the House's payment window …) */
  due?: string;
}

/**
 * The Overview list – a PURE function (CLAUDE.md "Logik der Overview-Liste", 10): nothing stored, everything from the House state. `houses`
 * are the Houses (any – it picks the person's own for the dates: hosting or accepted); the tasks come in already derived. Returns the actions with their deadlines, the
 * dates (check-in, move out – only ahead), "Pay the rest" at the start check, the optional set-ups – sorted by dueAt, optional last. Labels for
 * dates are left to the caller (they're words of the UI). The same function will run in the client with Firestore data
 * (docs/later/firebase-upcoming.md).
 */
export function getUpcoming(
  user: Pick<User, "id">,
  houses: readonly Stay[],
  ctx: { tasks: readonly UpcomingTask[]; payments: readonly Payment[]; joinRequests: readonly JoinRequest[]; now: string; restOn: (stay: Stay, payment: Payment) => string },
): UpcomingItem[] {
  const { tasks, payments, joinRequests, now } = ctx;
  const today = now.slice(0, 10);
  const houseOf = (id?: string) => (id ? houses.find((h) => h.id === id) : undefined);
  const fromTasks: UpcomingItem[] = tasks.map((task) => {
    const optional = OPTIONAL_KINDS.includes(task.kind);
    const stay = houseOf(task.houseId);
    return {
      key: task.key,
      kind: task.kind,
      type: optional ? "optional" : "action",
      houseId: task.houseId ?? null,
      label: task.label,
      house: stay ? shortNameOf(stay) : "",
      dueAt: optional ? null : dueAtOf(task.kind, { stay, own: task.due, joinRequests, me: user.id, now }),
      push: !optional,
    };
  });
  // Dates only for the person's own Houses: hosting, or accepted into the crew – and only Houses that happen (not drafts, not cancelled).
  const ownHouse = (stay: Stay) =>
    (stay.status === "published" || stay.status === "booked" || stay.status === "closed") &&
    (stay.hostId === user.id || joinRequests.some((r) => r.stayId === stay.id && r.userId === user.id && r.status === "accepted"));
  const dates: UpcomingItem[] = houses.filter(ownHouse).flatMap((stay) => [
    ...(stay.startDate >= today ? [{ key: `in-${stay.id}`, kind: "checkIn" as const, type: "date" as const, houseId: stay.id, label: "", house: shortNameOf(stay), dueAt: stay.startDate, push: true }] : []),
    ...(stay.endDate >= today ? [{ key: `out-${stay.id}`, kind: "moveOut" as const, type: "date" as const, houseId: stay.id, label: "", house: shortNameOf(stay), dueAt: stay.endDate, push: true }] : []),
  ]);
  // The rest after the start check: an action, due on its date (paid deposit, rest still scheduled).
  const rests: UpcomingItem[] = payments
    .filter((p) => p.userId === user.id && p.status === "paid" && p.checkout?.restStatus === "scheduled")
    .flatMap((p) => {
      const stay = houses.find((h) => h.id === p.stayId);
      return stay ? [{ key: `check-${p.id}`, kind: "payRest" as const, type: "action" as const, houseId: stay.id, label: "", house: shortNameOf(stay), dueAt: ctx.restOn(stay, p), push: true }] : [];
    });
  return [...fromTasks, ...dates, ...rests].toSorted(byDayThenAction);
}

/** What happens when an action's deadline has passed (CLAUDE.md "Logik der Overview-Liste", 10). */
export type ExpiryOutcome = "releaseSpot" | "remindHost" | "firstAccepted" | "endAsPlanned" | "restOverdue" | "inviteLapses" | "none";

/**
 * The deadlines that have passed and what they lead to – PURE and, in the mock, only SIMULATED: it returns the outcomes, nothing is applied.
 * The real effects stay where they are today (lib/deadlines.ts via the store's clock); with Firebase this becomes a scheduled Cloud
 * Function (docs/later/firebase-upcoming.md). Unpaid deposit → the spot is released · requests not reviewed → a reminder to the host · "Pick
 * one" not picked → the first accepted House stays · "Keep it going?" unanswered → the House ends as planned · the rest unpaid → overdue ·
 * an invite not answered → it lapses.
 */
export function expireDeadlines(items: readonly UpcomingItem[], now: string): { key: string; houseId: string | null; kind: UpcomingKind; outcome: ExpiryOutcome }[] {
  const at = Date.parse(now);
  const outcomeOf = (kind: UpcomingKind): ExpiryOutcome =>
    kind === "pay" || kind === "offer" ? "releaseSpot" : kind === "requests" ? "remindHost" : kind === "overlap" ? "firstAccepted" : kind === "handover" || kind === "nextHost" ? "endAsPlanned" : kind === "payRest" ? "restOverdue" : kind === "invite" ? "inviteLapses" : "none";
  return items
    .filter((i) => i.type === "action" && i.dueAt !== null && Date.parse(i.dueAt) < at)
    .map((i) => ({ key: i.key, houseId: i.houseId, kind: i.kind, outcome: outcomeOf(i.kind) }))
    .filter((x) => x.outcome !== "none");
}
