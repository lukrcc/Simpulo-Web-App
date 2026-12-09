// Admin › Aufgaben – the ONE place where something needs doing (CLAUDE.md "Handeln nur über Aufgaben"): reports and appeals · safety
// tickets · failed payments · tax deadlines in the next 7 days · Houses that need help (with their recommended lever) · new host
// applications · anchor suggestions for hosts · host warnings · partner steps · the other support tickets. In that order, within a kind the
// oldest first. A task marked done is gone; one put off ("Später") comes back tomorrow (AdminData.taskStates). Pure: the components render
// it, lib/admin/actions.ts changes it (and logs).
import { linkStagesOf, type LinkStageState } from "@/lib/data/linkStages";
import { accommodationLinksOf, mockAccommodationLinks } from "@/lib/data/accommodationLinks";
import { USES_MOCK_DATA } from "@/lib/appMode";
import type { MarketingPartner, PaymentIssue } from "@/lib/data";
import type { HostApplication, ModerationNotice, Report, Stay, SupportTicket } from "@/lib/types";
import { TAX_DEADLINES } from "@/config/admin";
import { taxDeadlines, type TaxDeadline } from "./ledger";
import { hostOverview, hostRows, isOpenTicket, needsHelp, valueCheck, type ValueCheckKey, type HostRow, launchCriteriaMet, partnerStepDue, type AdminInputs, type HostOverview, type NeedsYou, type RiskReason } from "./metrics";
import type { HouseLever } from "@/config/admin";

export const TASK_KINDS = ["report", "appeal", "safety", "money", "deadline", "valueWarning", "atRisk", "application", "anchor", "hostWarning", "partnerStep", "linkStage", "support"] as const;
export type TaskKind = (typeof TASK_KINDS)[number];

export type AdminTask =
  | { id: string; kind: "report"; createdAt: string; report: Report }
  /** An appeal against a statement of reasons (/notices) – open until decided */
  | { id: string; kind: "appeal"; createdAt: string; notice: ModerationNotice }
  | { id: string; kind: "safety" | "support"; createdAt: string; ticket: SupportTicket }
  | { id: string; kind: "money"; createdAt: string; issue: PaymentIssue; stay: Stay | undefined }
  | { id: string; kind: "deadline"; createdAt: string; deadline: TaxDeadline }
  /** Wert-Check's warning: revenue rose two months in a row while a value number fell (Analyse › Wert-Check) – once per month */
  | { id: string; kind: "valueWarning"; createdAt: string; month: string; checks: readonly ValueCheckKey[] }
  /** A House that needs help (Houses › Braucht Hilfe): its reasons and the recommended lever (one click in Aufgaben) */
  | { id: string; kind: "atRisk"; createdAt: string; stay: Stay; reasons: readonly RiskReason[]; lever: HouseLever; daysToStart: number; missing: number }
  /** The rules suggest Anchor for a host whose tier isn't Anchor yet (followers) – confirm or decline */
  | { id: string; kind: "anchor"; createdAt: string; host: HostRow }
  | { id: string; kind: "application"; createdAt: string; application: HostApplication }
  | { id: string; kind: "hostWarning"; createdAt: string; host: HostOverview }
  | { id: string; kind: "partnerStep"; createdAt: string; partner: MarketingPartner }
  /** A stage of the place links reached its trigger (Admin › Houses › Links › Ausbaustufen) */
  | { id: string; kind: "linkStage"; createdAt: string; stage: LinkStageState };

const DAY_MS = 86_400_000;
const daysBefore = (today: string, days: number) => new Date(Date.parse(`${today}T12:00:00Z`) - days * DAY_MS).toISOString();

/** Every task from every source, the tickets given (open ones, or the finished ones), in the list's order. */
function buildTasks(inputs: AdminInputs, paymentIssues: readonly PaymentIssue[], open: readonly SupportTicket[]): AdminTask[] {
  const tasks: AdminTask[] = [
    // Reports (Melden): open until the admin decides – first of all.
    ...inputs.reports.filter((r) => !r.decision).map((report): AdminTask => ({ id: `report:${report.id}`, kind: "report", createdAt: report.createdAt, report })),
    ...inputs.notices.filter((n) => n.appeal && !n.appeal.decision).map((notice): AdminTask => ({ id: `appeal:${notice.id}`, kind: "appeal", createdAt: notice.appeal!.at, notice })),
    ...open.filter((t) => t.category === "safety").map((ticket): AdminTask => ({ id: `ticket:${ticket.id}`, kind: "safety", createdAt: ticket.createdAt, ticket })),
    ...paymentIssues.map((issue): AdminTask => ({ id: `payment:${issue.id}`, kind: "money", createdAt: issue.at, issue, stay: inputs.stays.find((s) => s.id === issue.stayId) })),
    // A tax deadline shows up `showInTodayDays` (7) days before it (Geld › Steuern › Fristen).
    ...taxDeadlines(inputs.today, TAX_DEADLINES.showInTodayDays).map((deadline): AdminTask => ({ id: `deadline:${deadline.id}`, kind: "deadline", createdAt: deadline.date, deadline })),
    // A House that needs help (needsHelp: "✓ Erledigt" keeps it away for a few days) is as old as it has been quiet (or today).
    ...(() => {
      const warning = valueCheck(inputs)?.warning;
      return warning ? [{ id: `value:${warning.month}`, kind: "valueWarning", createdAt: `${inputs.today}T08:00:00.000Z`, month: warning.month, checks: warning.checks } satisfies AdminTask] : [];
    })(),
    ...needsHelp(inputs).map(({ stay, reasons, lever, daysToStart, missing }): AdminTask => {
      const quiet = reasons.find((r) => r.key === "quiet");
      return { id: `house:${stay.id}`, kind: "atRisk", createdAt: daysBefore(inputs.today, quiet?.key === "quiet" ? quiet.days : 0), stay, reasons, lever, daysToStart, missing };
    }),
    // The place links' stages (CLAUDE.md "Unterkunfts-Links"): a stage whose trigger is reached – a task for building it.
    ...linkStagesOf(USES_MOCK_DATA ? mockAccommodationLinks(inputs.stays, inputs.today) : accommodationLinksOf(inputs.stays, inputs.today), inputs.stays, inputs.today)
      .filter((stage) => stage.ready)
      .map((stage): AdminTask => ({ id: `linkStage:${stage.id}`, kind: "linkStage", createdAt: `${inputs.today}T08:00:00.000Z`, stage })),
    // New applications – in every phase (Hosts › Bewerbungen).
    ...inputs.admin.applications.filter((a) => a.status === "new").map((application): AdminTask => ({ id: `application:${application.id}`, kind: "application", createdAt: application.createdAt, application })),
    // Anchor suggested by the rules (followers), not confirmed yet: confirm (tier Anchor) or decline (done – it stays as it is).
    ...hostRows(inputs)
      .filter((h) => h.suggested === "anchor" && h.user.hostTier !== "anchor")
      .map((host): AdminTask => ({ id: `anchor:${host.user.id}`, kind: "anchor", createdAt: host.houses.map((x) => x.createdAt).toSorted()[0] ?? daysBefore(inputs.today, 0), host })),
    ...hostOverview(inputs)
      // A safety report on their House is already its own task.
      .filter((h) => h.warnings.some((w) => w !== "safety"))
      .map((host): AdminTask => ({ id: `host:${host.user.id}`, kind: "hostWarning", createdAt: host.newest || daysBefore(inputs.today, 0), host })),
    // A partner's next step that is due (Marketing › Partner): as old as its due day; the id carries the step, so a new step is a new task.
    ...(inputs.admin.marketingPartners ?? [])
      .filter((p) => partnerStepDue(p, inputs.today))
      .map((partner): AdminTask => ({ id: `partner:${partner.id}:${partner.nextStep!.due}:${partner.nextStep!.text.length}`, kind: "partnerStep", createdAt: `${partner.nextStep!.due}T09:00:00.000Z`, partner })),
    ...open.filter((t) => t.category !== "safety").map((ticket): AdminTask => ({ id: `ticket:${ticket.id}`, kind: "support", createdAt: ticket.createdAt, ticket })),
  ];
  return tasks.toSorted(byKindThenAge);
}

const byKindThenAge = (a: AdminTask, b: AdminTask) => TASK_KINDS.indexOf(a.kind) - TASK_KINDS.indexOf(b.kind) || a.createdAt.localeCompare(b.createdAt);

/** Every open task, in order; done ones and the ones put off until after today left out. */
export function adminTasks(inputs: AdminInputs, paymentIssues: readonly PaymentIssue[]): AdminTask[] {
  const state = inputs.admin.taskStates;
  return buildTasks(inputs, paymentIssues, inputs.admin.tickets.filter((t) => !t.inquiry && isOpenTicket(t))).filter((task) => !state[task.id]?.done && !(state[task.id]?.snoozedUntil && state[task.id]!.snoozedUntil! > inputs.today));
}

/** Aufgaben › "Später": the open tasks put off until after today (not done) – their own collapsible section under the list. */
export function snoozedAdminTasks(inputs: AdminInputs, paymentIssues: readonly PaymentIssue[]): AdminTask[] {
  const state = inputs.admin.taskStates;
  return buildTasks(inputs, paymentIssues, inputs.admin.tickets.filter((t) => !t.inquiry && isOpenTicket(t))).filter((task) => !state[task.id]?.done && Boolean(state[task.id]?.snoozedUntil && state[task.id]!.snoozedUntil! > inputs.today));
}

/** Posteingang › Erledigt: tasks marked done and the finished tickets (answered, closed, done – not merged duplicates), in the same order. */
export function doneAdminTasks(inputs: AdminInputs, paymentIssues: readonly PaymentIssue[]): AdminTask[] {
  const state = inputs.admin.taskStates;
  // Requests through "Contact Simpulo" live in Admin › Anfragen, not here (CLAUDE.md "Admin-Postfach").
  const finished = inputs.admin.tickets.filter((t) => !t.inquiry && !t.mergedInto && !isOpenTicket(t));
  const marked = buildTasks(inputs, paymentIssues, inputs.admin.tickets.filter((t) => !t.inquiry && isOpenTicket(t))).filter((task) => state[task.id]?.done);
  const tickets = finished.map((ticket): AdminTask => ({ id: `ticket:${ticket.id}`, kind: ticket.category === "safety" ? "safety" : "support", createdAt: ticket.createdAt, ticket }));
  const decided = inputs.reports.filter((r) => r.decision).map((report): AdminTask => ({ id: `report:${report.id}`, kind: "report", createdAt: report.createdAt, report }));
  const appeals = inputs.notices.filter((n) => n.appeal?.decision).map((notice): AdminTask => ({ id: `appeal:${notice.id}`, kind: "appeal", createdAt: notice.appeal!.at, notice }));
  return [...marked, ...tickets, ...decided, ...appeals].toSorted(byKindThenAge);
}

/** The day after today (YYYY-MM-DD) – "Später" shows a task again then. */
export const tomorrowOf = (today: string) => new Date(Date.parse(`${today}T12:00:00Z`) + DAY_MS).toISOString().slice(0, 10);

/**
 * THE counts of what needs you, from the task list only – so every counter agrees and a ticket counts once: the side list's "Heute" (all
 * tasks), "Support" (safety + other tickets), "Bewerbungen" (new applications), and the capsules of "Braucht dich" on the overview (their sum
 * is "Heute"). A task done or put off leaves every counter at once.
 */
export function taskCounts(tasks: readonly AdminTask[]) {
  const by = Object.fromEntries(TASK_KINDS.map((k) => [k, tasks.filter((t) => t.kind === k).length])) as Record<TaskKind, number>;
  return { total: tasks.length, byKind: by, support: by.safety + by.support, applications: by.application, safetyOpen: by.safety + by.report + by.appeal > 0 };
}

/** "Braucht dich": one capsule per kind with open tasks, in the list's order (0 left out); in pre-launch and beta then the launch criteria. */
export function needsYou(tasks: readonly AdminTask[], inputs: Pick<AdminInputs, "stays" | "admin" | "phase">): NeedsYou[] {
  const { byKind } = taskCounts(tasks);
  const keyOf = { report: "safety", appeal: "safety", safety: "safety", money: "money", deadline: "deadline", valueWarning: "money", atRisk: "atRisk", application: "applications", anchor: "hostWarning", hostWarning: "hostWarning", partnerStep: "partners", linkStage: "atRisk", support: "tickets" } as const;
  const needs: NeedsYou[] = TASK_KINDS.filter((k) => byKind[k] > 0).map((k) => ({ key: keyOf[k], count: byKind[k] }));
  if (inputs.phase !== "live") {
    const { met, total } = launchCriteriaMet(inputs);
    if (met < total) needs.push({ key: "launch", count: total - met, met, total });
  }
  return needs;
}

/** Aufgaben's tabs (besides "Alle"): Houses · Hosts · Sicherheit · Geld · Fragen. */
export type TaskArea = "houses" | "hosts" | "safety" | "money" | "questions";
export const TASK_AREAS: readonly TaskArea[] = ["houses", "hosts", "safety", "money", "questions"];

/** Which tab a task belongs to – also the hint "x offene Aufgaben → Aufgaben" on Houses and Hosts. */
export function taskArea(task: AdminTask): TaskArea {
  switch (task.kind) {
    case "report":
    case "appeal":
    case "safety":
      return "safety";
    case "money":
    case "deadline":
    case "valueWarning":
      return "money";
    case "atRisk":
    case "linkStage":
      return "houses";
    case "application":
    case "anchor":
    case "hostWarning":
    case "partnerStep":
      return "hosts";
    case "support":
      return "questions";
  }
}
