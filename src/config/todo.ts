// Regel (CLAUDE.md "To do als Spalten nach Art"): Messages = reden. To do = entscheiden oder handeln mit Folgen oder Frist. Ungelesene
// Nachrichten sind kein To do. A request or an invite is ONE object with two views – the conversation in Messages and the entry under
// To do › Decide; deciding it in one place removes it from the other (both read the same JoinRequest). A poll is a To do only with a
// deadline still ahead and your own vote missing.
// Your houses › To do: three columns in a fixed order – Pay · Decide · Set up. Every task belongs to exactly one of them (the
// table below is the one place for that); within a column the tasks are by deadline (soonest first, none last), at most four, then "+N more".

export type TodoGroup = "pay" | "decide" | "setup";

/** The three columns, in their order. */
export const TODO_GROUPS: readonly TodoGroup[] = ["pay", "decide", "setup"];

/**
 * Every task Needs you knows, by its fixed name. Some aren't produced yet (pay_balance, application_deposit, review_applications,
 * answer_question) – their column is set here already, so they land in the right place the day they come.
 */
export type TodoTask =
  | "pay_share"
  | "pay_balance"
  | "application_deposit"
  | "review_requests"
  | "review_applications"
  | "answer_invite"
  | "overlap_pick_one"
  | "answer_question"
  | "answer_poll"
  | "invite_fill"
  | "confirm_booking"
  | "setup_payouts"
  | "verify_id"
  | "complete_profile"
  // Rounds: start anyway or cancel · keep the House going · become the next host
  | "start_check"
  | "keep_going"
  | "next_host";

/**
 * The fixed assignment:
 * - Pay = pay_share, pay_balance, application_deposit (what costs money now)
 * - Decide = review_requests, review_applications, answer_invite, overlap_pick_one, answer_question (others wait on your answer)
 * - Set up = confirm_booking, setup_payouts, verify_id, complete_profile (the rest)
 */
export const TODO_TASK_GROUP: Record<TodoTask, TodoGroup> = {
  pay_share: "pay",
  pay_balance: "pay",
  application_deposit: "pay",
  review_requests: "decide",
  review_applications: "decide",
  answer_invite: "decide",
  overlap_pick_one: "decide",
  answer_question: "decide",
  answer_poll: "decide",
  // A House of yours starting within 30 days, under half full: "Fill 3 spots" (the invite sheet) – something missing in the House.
  invite_fill: "setup",
  confirm_booking: "setup",
  setup_payouts: "setup",
  verify_id: "setup",
  complete_profile: "setup",
  start_check: "setup",
  keep_going: "decide",
  next_host: "decide",
};

/** The kinds the app produces today (lib/houseTasks.ts and the account's own), each one of the tasks above. */
export type TodoKind = "pay" | "offer" | "requests" | "invite" | "overlap" | "fill" | "book" | "choosePlace" | "payouts" | "profile" | "verify" | "startCheck" | "handover" | "nextHost" | "poll";

export const TODO_TASK_OF: Record<TodoKind, TodoTask> = {
  pay: "pay_share",
  // A spot from the waitlist: taking it is paying your share.
  offer: "pay_share",
  requests: "review_requests",
  invite: "answer_invite",
  overlap: "overlap_pick_one",
  fill: "invite_fill",
  book: "confirm_booking",
  // Choosing the place is a decision (Decide), the booking proof that follows is Set up.
  choosePlace: "overlap_pick_one",
  payouts: "setup_payouts",
  profile: "complete_profile",
  verify: "verify_id",
  startCheck: "start_check",
  handover: "keep_going",
  nextHost: "next_host",
  poll: "answer_poll",
};

/** A kind's column, from the fixed assignment. */
export const TODO_GROUP = Object.fromEntries(Object.entries(TODO_TASK_OF).map(([kind, task]) => [kind, TODO_TASK_GROUP[task]])) as Record<TodoKind, TodoGroup>;

/** Under this many hours left, a deadline turns orange. */
export const TODO_URGENT_HOURS = 24;
