// Admin › Zeitplan – the one source for the schedule: code milestones (with their tasks and goals), the marketing start and the launch,
// the journey, ideas, and the due milestones of the preparation to-dos (config/setup-todos.ts). config/marketing.ts reads the marketing start
// and the launch from here (never twice). German like every admin text. `uncertain` = still open – drawn dashed. Every to-do's status, note
// and cost and every milestone's state are stored through the adapter (AdminData.roadmapTodos, roadmapReached, roadmapMilestones).

/** A date on the plan; `uncertain` = still open (dashed). */
export interface RoadmapDate {
  date: string;
  uncertain?: boolean;
}

/** The timeline's span (Gantt, Nov 2026 – Jun 2027). */
export const ROADMAP_RANGE = { from: "2026-11-01", to: "2027-06-30" } as const;

/** Marketing starts – its four phases follow in weeks (config/marketing.ts LAUNCH_PHASES). */
export const MARKETING_START: RoadmapDate = { date: "2027-03-01" };
/**
 * The launch: date OPEN on purpose (CLAUDE.md "Zeitplan – Meilensteine bis Produkt fertig") – never shown, no countdown. `date` stays as an
 * internal planning anchor only for the marketing maths (config/marketing.ts, prelaunch) and the drawing of the timeline's open launch bar.
 */
export const LAUNCH: RoadmapDate & { open: true } = { date: "2027-05-03", uncertain: true, open: true };
/** Product ready (M3): UI, backend, payments, mails, test and launch environment done. The overview card counts down to it. */
export const PRODUCT_READY: RoadmapDate = { date: "2027-05-01" };
/** Leaving Germany, about mid-January. */
export const DEPARTURE: RoadmapDate = { date: "2027-01-15" };

/** A task of a code milestone (Zeitplan › To-dos, source „Code“) – due on its milestone's date. */
export interface MilestoneTask {
  id: string;
  title: string;
}

/** A code milestone: its stretch (`from` → `date`), one sentence goal, its tasks (Zeitplan › Code, to-dos due on its date). */
export interface CodeMilestone {
  id: string;
  label: string;
  title: string;
  from: string;
  date: string;
  uncertain?: boolean;
  goal: string;
  tasks: readonly MilestoneTask[];
}

/**
 * Code until "Produkt fertig" (1 May 2027): M1 UI fertig → UI-Freeze, M2 Backend (two environments: test and launch), M3 Produkt fertig.
 * New ids (ui · backend · product), so marks stored for the old M1–M6 never count for these.
 */
export const CODE_MILESTONES: readonly CodeMilestone[] = [
  {
    id: "ui",
    label: "M1",
    title: "UI fertig",
    from: "2026-12-01",
    date: "2027-01-31",
    goal: "UI fertig auf Desktop, Tablet und Mobile – danach UI-Freeze: nur noch Bugfixes, neue Design-Ideen auf die Liste „Nach dem Launch“.",
    tasks: [
      { id: "desktop", title: "Desktop abnehmen" },
      { id: "tablet", title: "Tablet (iPad hochkant und quer) abnehmen" },
      { id: "phone", title: "Mobile in Safari und als Web-App abnehmen" },
      { id: "widthTest", title: "Breiten-Test grün über alle Seiten" },
      { id: "freeze", title: "UI-Freeze: ab jetzt nur Bugfixes, Ideen auf „Nach dem Launch“" },
    ],
  },
  {
    id: "backend",
    label: "M2",
    title: "Backend",
    from: "2027-02-01",
    date: "2027-04-30",
    goal: "Firebase (Datenbank, Login), Stripe, E-Mails, Testen – in zwei getrennten Umgebungen: Test-Version und Launch-Version.",
    tasks: [
      { id: "firebase", title: "Firebase: Datenbank (Firestore, Security Rules)" },
      { id: "login", title: "Firebase: Login (Magic Link, Passkey)" },
      { id: "stripe", title: "Stripe: Bezahlen und Auszahlen" },
      { id: "emails", title: "E-Mails: Versand und Vorlagen" },
      { id: "testing", title: "Testen über alle Abläufe" },
      { id: "envTest", title: "Test-Version (eigene Umgebung)" },
      { id: "envLaunch", title: "Launch-Version (eigene Umgebung)" },
    ],
  },
  {
    id: "product",
    label: "M3",
    title: "Produkt fertig",
    from: "2027-05-01",
    date: PRODUCT_READY.date,
    goal: "Das Produkt ist fertig. Der Launch folgt – sein Datum ist bewusst noch offen.",
    tasks: [],
  },
];

/**
 * The former milestones, kept as history (Zeitplan › Code „Frühere Meilensteine“): done or superseded by the plan above. Their to-dos
 * are no longer listed.
 */
export const PAST_CODE_MILESTONES: readonly { label: string; title: string; date: string; outcome: "done" | "superseded" }[] = [
  { label: "M1", title: "Footer + Dashboard", date: "2026-11-30", outcome: "done" },
  { label: "M2", title: "Desktop, iPad, Mobile final", date: "2026-12-20", outcome: "superseded" },
  { label: "M3", title: "Dark Mode, Mehrsprachigkeit, Performance, Umzugsfähigkeit", date: "2027-01-10", outcome: "superseded" },
  { label: "M4", title: "Firebase", date: "2027-02-07", outcome: "superseded" },
  { label: "M5", title: "Stripe Connect (Test)", date: "2027-02-21", outcome: "superseded" },
  { label: "M6", title: "PWA, Puffer, Code fertig", date: "2027-02-28", outcome: "superseded" },
];

/** A milestone's state (Zeitplan › Meilensteine): open · läuft (today in its stretch) · erreicht (marked) · verschoben (marked). */
export type MilestoneStatus = "open" | "running" | "reached" | "postponed";

/** The journey. */
export const TRAVEL: readonly { id: string; label: string; from: string; to: string; uncertain?: boolean }[] = [
  { id: "de", label: "Deutschland", from: ROADMAP_RANGE.from, to: DEPARTURE.date },
  { id: "bangkok", label: "Bangkok", from: DEPARTURE.date, to: "2027-03-15" },
  { id: "bali", label: "Bali", from: "2027-03-15", to: ROADMAP_RANGE.to, uncertain: true },
];

/** Ideas as markers (dashed). */
export const ROADMAP_IDEAS: readonly { id: string; title: string; date: string; uncertain?: boolean }[] = [
  { id: "baliHouse", title: "Eigenes House in Bali (April)", date: "2027-04-15", uncertain: true },
];

/** When a to-do must be done – a milestone on the timeline ("later": none). */
export type TodoDue = "beforeDeparture" | "beforeLanding" | "beforeStripeLive" | "beforeFirstHouse" | "beforeLaunch" | "later";
export const TODO_DUES: readonly { id: TodoDue; label: string; date: RoadmapDate | null }[] = [
  { id: "beforeDeparture", label: "vor Abreise", date: DEPARTURE },
  { id: "beforeStripeLive", label: "vor Stripe live", date: { date: "2027-02-28", uncertain: true } },
  { id: "beforeLanding", label: "vor öffentlicher Landingpage", date: MARKETING_START },
  // The first Houses come with the phase "Founding Hosts" (week 3 from the marketing start).
  { id: "beforeFirstHouse", label: "vor erstem House", date: { date: "2027-03-15", uncertain: true } },
  { id: "beforeLaunch", label: "vor Launch", date: LAUNCH },
  { id: "later", label: "später", date: null },
];

export type TodoStatus = "open" | "inProgress" | "done" | "later";
export const TODO_STATUSES: readonly TodoStatus[] = ["open", "inProgress", "done", "later"];

/** The launch's fallback rules are in config/marketing.ts (FALLBACK_RULES) – the timeline shows them as a hint at the launch. */
