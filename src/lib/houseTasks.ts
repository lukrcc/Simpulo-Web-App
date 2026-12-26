// What a House needs from you right now – Your houses ("NEEDS YOU", the dot on a House's card) – and the ways to a House's page.
import { checkoutHref } from "./checkout";
import { crewThreadId } from "./links";
import { openVote } from "./crewVotes";
import { requestExpiresAt } from "./requests";
import { houseStateOf } from "./housePhase";
import { crewInOf, getMyPayment, paymentProgress, type StoreData } from "./store";
import type { Payment, Stay } from "./types";
import { openSpots } from "./utils";
import { hasOffer } from "./waitlist";

export type HouseTaskKind =
  // Hosting
  | "finish"
  | "requests"
  | "choosePlace"
  | "voting"
  | "paymentsOpen"
  | "book"
  // Joined
  | "invite"
  | "pay"
  | "offer";

export interface HouseTask {
  id: string;
  kind: HouseTaskKind;
  stay: Stay;
  /** For the sentence: a count, a date */
  count?: number;
  date?: string;
  /** Where the task is done */
  href: string;
  /** "pay": the start check's rest (the checkout's ?rest=1) */
  rest?: boolean;
}

type TaskData = StoreData & { payments: Payment[] };

/** What a link asks the House page for (?focus= in older links): pay opens the pay sheet, the others scroll to their section. */
export type HouseFocus = "pay" | "requests" | "invite" | "booking" | "chat";
/** The former tab names (kept for the callers): they now pick the section the House page scrolls to. */
export const HUB_TABS = ["overview", "crew", "money", "plan", "place", "settings"] as const;
export type HubTab = (typeof HUB_TABS)[number];
/** The House page's anchors (CLAUDE.md "Manage-Seite entfernt"): #house-requests, #house-crew, #house-place, #house-costs, #house-plan, #house-rules, #house-dates. */
export type HouseSection = "requests" | "crew" | "place" | "costs" | "plan" | "rules" | "dates";

/** The section a focus, an older tab name or a tile name means. */
export function sectionOf(focus?: string | null): HouseSection | null {
  if (!focus) return null;
  if (focus === "requests") return "requests";
  if (focus === "invite" || focus === "crew") return "crew";
  if (focus === "place" || focus === "booking") return "place";
  if (focus === "pay" || focus === "money" || focus === "costs") return "costs";
  if (focus === "plan" || focus === "votes" || focus === "tasks" || focus === "voting") return "plan";
  if (focus === "rules") return "rules";
  if (focus === "next" || focus === "dates") return "dates";
  return null;
}

/** THE way to a House (CLAUDE.md "Manage-Seite entfernt"): its public page, at a section – there is no other page of a House. */
export const houseHref = (stay: Pick<Stay, "slug">, section?: HouseSection | null) => `/house/${stay.slug}${section ? `#house-${section}` : ""}`;

/** The House page for a focus or a former tab: pay opens the pay sheet there, chat goes to the House chat in Messages. */
export const hubHref = (stay: Pick<Stay, "id" | "slug">, tab: HubTab | "chat" = "overview", focus?: HouseFocus) => {
  if (focus === "pay") return checkoutHref(stay);
  if (focus === "chat" || tab === "chat") return `/messages/${crewThreadId(stay.id)}`;
  return houseHref(stay, sectionOf(focus) ?? sectionOf(tab));
};
/** Which former tab answers a focus (kept for the callers): requests and invites the crew, paying and the booking the costs. */
export const tabOfFocus = (focus?: HouseFocus | string | null): HubTab =>
  focus === "requests" || focus === "invite" ? "crew" : focus === "pay" || focus === "booking" ? "money" : "overview";
/** The host's tasks: the House page at the section that answers it. */
export const hostManageHref = (stay: Pick<Stay, "id" | "slug">, focus?: HouseFocus) => hubHref(stay, tabOfFocus(focus), focus);
/** The House page by the older area names too: chat → Messages, plan → #house-plan. */
export const areaHref = (stay: Pick<Stay, "id" | "slug">, tab?: "chat" | "plan" | "crew" | "place" | "moments" | "manage", focus?: HouseFocus) =>
  hubHref(stay, tab === "chat" || tab === "plan" || tab === "crew" ? tab : tabOfFocus(focus), focus);
/** Needs you: an entry leads to its House page at the section of its step. */
export const stepHref = (stay: Pick<Stay, "id" | "slug">, step?: HouseFocus) => hubHref(stay, tabOfFocus(step), step);

/** Old links (/houses/[id], /manage/[id], /h/[id], ?tab=, ?focus=, ?step=, ?movein=) → the House page: the same sheet, section, bow step. */
export function legacyHouseHref(stay: Pick<Stay, "id" | "slug">, params: URLSearchParams): string {
  const focus = params.get("focus") ?? params.get("step") ?? params.get("tab");
  if (focus === "chat") return `/messages/${crewThreadId(stay.id)}`;
  const keep = new URLSearchParams();
  for (const key of ["movein", "rest", "pi", "payment_intent", "payment_intent_client_secret", "redirect_status", "card", "arc"]) {
    const v = params.get(key);
    if (v !== null) keep.set(key, v);
  }
  if (focus === "pay" && !keep.has("movein")) keep.set("movein", stay.id);
  const query = keep.toString();
  const section = sectionOf(focus);
  return `/house/${stay.slug}${query ? `?${query}` : ""}${section ? `#house-${section}` : ""}`;
}
/** The focus that answers a task. */
export const focusOfTask = (kind: string): HouseFocus | undefined =>
  kind === "pay" || kind === "offer" ? "pay" : kind === "requests" ? "requests" : kind === "invite" ? "invite" : kind === "book" || kind === "choosePlace" || kind === "paymentsOpen" ? "booking" : undefined;

/** The host's open tasks for one House, most pressing first. */
export function hostTasks(data: TaskData, stay: Stay): HouseTask[] {
  const id = (kind: HouseTaskKind) => `${stay.id}-${kind}`;
  if (stay.status === "draft") return [{ id: id("finish"), kind: "finish", stay, href: `/manage/${stay.id}/edit` }];
  if (stay.status !== "published" && stay.status !== "booked") return [];
  const tasks: HouseTask[] = [];
  const open = data.joinRequests.filter((r) => r.stayId === stay.id && (r.status === "pending" || r.status === "waitlist_requested"));
  // The date: when the first open request expires (48h after it came in) – Needs you sorts by it.
  const firstExpiry = open.filter((r) => r.status === "pending").map(requestExpiresAt).toSorted()[0];
  if (open.length > 0) tasks.push({ id: id("requests"), kind: "requests", stay, count: open.length, date: firstExpiry, href: hostManageHref(stay, "requests") });
  const full = stay.spotsFilled >= stay.spotsTotal;
  if (stay.accommodationStatus !== "locked") {
    if (openVote(stay, "accommodation")) tasks.push({ id: id("voting"), kind: "voting", stay, href: hubHref(stay, "plan") });
    else if (full) tasks.push({ id: id("choosePlace"), kind: "choosePlace", stay, href: hostManageHref(stay, "booking") });
  } else {
    const progress = paymentProgress(data, stay.id);
    if (stay.allPaidAt && !stay.bookingConfirmedAt) tasks.push({ id: id("book"), kind: "book", stay, href: hostManageHref(stay, "booking") });
    else if (stay.paymentDueAt && !progress.allPaid && houseStateOf(stay, data.payments, crewInOf(data, stay), data.currentUserId).phase === "pay") tasks.push({ id: id("paymentsOpen"), kind: "paymentsOpen", stay, count: progress.count - progress.paidCount, date: stay.paymentDueAt, href: hostManageHref(stay, "booking") });
  }
  return tasks;
}

/** Days before the start from which an emptyish House asks to be filled. */
export const FILL_WITHIN_DAYS = 30;
/** Under this share of the crew in: "Fill {n} spots". */
export const FILL_BELOW_SHARE = 0.5;

/** A House of yours that should fill up: free spots, starting within 30 days, under half full (Needs you › "Fill 3 spots"). */
export function needsFill(stay: Stay, today: string): boolean {
  if (stay.status !== "published" && stay.status !== "booked") return false;
  if (stay.startDate <= today) return false;
  const days = (Date.parse(stay.startDate) - Date.parse(today)) / 86_400_000;
  return days <= FILL_WITHIN_DAYS && openSpots(stay) > 0 && stay.spotsFilled / stay.spotsTotal < FILL_BELOW_SHARE;
}

/** A guest's open task for one House: answer an invite, pay the share, take a spot offered from the waitlist. */
export function guestTasks(data: TaskData, stay: Stay, now: string): HouseTask[] {
  const me = data.currentUserId;
  const request = data.joinRequests.findLast((r) => r.stayId === stay.id && r.userId === me);
  if (!request) return [];
  if (request.status === "invited") return [{ id: `${stay.id}-invite`, kind: "invite", stay, href: houseHref(stay) }];
  if (request.status === "waitlisted" && hasOffer(request, now)) return [{ id: `${stay.id}-offer`, kind: "offer", stay, date: request.offerExpiresAt, href: houseHref(stay) }];
  const payment = getMyPayment(data, stay.id);
  // The checkout (CLAUDE.md "Bezahlen im Stripe-Testmodus"): the deposit right after the host's yes, the rest when the start check couldn't
  // charge it (failed, or a method that can't be charged again – from the start check's day).
  const rec = payment?.checkout;
  if (request.status === "accepted" && rec && (rec.restStatus === "failed" || (rec.restStatus === "link" && now.slice(0, 10) >= rec.restOn)))
    return [{ id: `${stay.id}-rest`, kind: "pay", stay, date: `${rec.restOn}T23:59:00Z`, href: checkoutHref(stay, true), rest: true }];
  // Pay only in the House's phase "pay" (lib/housePhase.ts – place picked, costs fixed) and only with an open payment of your own: the same
  // source as the House page's Needs you and Costs. Never an estimate from the budget.
  const state = houseStateOf(stay, data.payments, crewInOf(data, stay), me);
  if (request.status === "accepted" && state.payOpen) return [{ id: `${stay.id}-pay`, kind: "pay", stay, date: state.dueAt, href: hubHref(stay, "money") }];
  return [];
}

/** What a card can ask of you, each with its button and its sheet. Everything else is news – the bell's. */
export type CardTaskKind = Extract<HouseTaskKind, "requests" | "book" | "choosePlace" | "pay" | "invite" | "offer">;

export interface CardTask {
  kind: CardTaskKind;
  count?: number;
  date?: string;
  /** "pay": the rest, not the deposit (the checkout's ?rest=1) */
  rest?: boolean;
}

/** Most pressing first, when a House asks for more than one thing. */
const HOST_ORDER: CardTaskKind[] = ["book", "choosePlace", "requests"];
const GUEST_ORDER: CardTaskKind[] = ["pay", "offer", "invite"];

/** The one thing this House asks of the current user right now, or null. Hosts: book, choose the place, requests; guests: pay, a spot offered, an invite. */
export function cardTaskOf(data: TaskData, stay: Stay, now: string): CardTask | null {
  const me = data.currentUserId;
  if (!me || stay.status === "closed") return null;
  const tasks = stay.hostId === me ? hostTasks(data, stay) : guestTasks(data, stay, now);
  const order = stay.hostId === me ? HOST_ORDER : GUEST_ORDER;
  const task = tasks.filter((t) => (order as string[]).includes(t.kind)).toSorted((a, b) => order.indexOf(a.kind as CardTaskKind) - order.indexOf(b.kind as CardTaskKind))[0];
  return task ? { kind: task.kind as CardTaskKind, count: task.count, date: task.date, ...(task.rest && { rest: true }) } : null;
}

/**
 * Bell entries that only repeat a card's open task (pay, answer the invite, review requests, confirm the booking, take the spot): while
 * that task is on the House's card in Your houses, the bell leaves them out.
 */
export const TASK_NOTIFICATIONS: Partial<Record<string, CardTaskKind>> = {
  newRequest: "requests",
  reminderPendingRequests: "requests",
  waitlistRequest: "requests",
  paymentDue: "pay",
  reminderPayDue: "pay",
  reminderPayToday: "pay",
  reminderBookingUpload: "book",
  waitlistOffer: "offer",
  crewInvite: "invite",
  houseInvite: "invite",
};
