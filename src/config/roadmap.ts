// Admin › Zeitplan – the one source for the schedule: code milestones (with their tasks and goals), the marketing start and the launch,
// the journey, ideas, and the due milestones of the preparation to-dos (config/setup-todos.ts). config/marketing.ts reads the marketing start
// and the launch from here (never twice). German like every admin text. `uncertain` = still open – drawn dashed. Every to-do's status, note
// and cost and every milestone's state are stored through the adapter (AdminData.roadmapTodos, roadmapReached, roadmapMilestones).

/** A date on the plan; `uncertain` = still open (dashed). */
export interface RoadmapDate {
  date: string;
  uncertain?: boolean;
}

/** The timeline's span (Gantt, Nov 2026 – Dec 2027: through the iOS app and the launch around August). */
export const ROADMAP_RANGE = { from: "2026-11-01", to: "2027-12-31" } as const;

/**
 * Marketing starts – its four phases follow in weeks (config/marketing.ts LAUNCH_PHASES) and end in the week before the launch. Moved with
 * the launch from March to June 2027 (CLAUDE.md "Zeitplan – Plattform-Strategie"): eight weeks before an August launch.
 */
export const MARKETING_START: RoadmapDate = { date: "2027-06-07", uncertain: true };
/**
 * The launch: date OPEN on purpose (CLAUDE.md "Zeitplan – Meilensteine bis Produkt fertig") – never shown, no countdown. `date` stays as an
 * internal planning anchor only for the marketing maths (config/marketing.ts, prelaunch) and the drawing of the timeline's open launch bar.
 */
export const LAUNCH: RoadmapDate & { open: true } = { date: "2027-08-02", uncertain: true, open: true };
/** The launch window: "ca. August 2027" – every platform at once (web, Android, iOS), after the iOS app. Its date stays open. */
export const LAUNCH_WINDOW = { from: "2027-08-01", label: "ca. Aug 2027" } as const;
/** Product ready (M3): web + Android, backend, payments, mails, test and live environment done. The overview card counts down to it. */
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
 * Code (CLAUDE.md "Zeitplan – Plattform-Strategie"): M1 Web-UI fertig (mock data) → UI-Freeze · M2 Backend + Android (PWA + Trusted Web
 * Activity) · M3 Produkt fertig (web + Android) · M4 iOS app (native SwiftUI against the finished backend, TestFlight). The launch – every
 * platform at once – around August 2027, its date open. New ids (ui · backend · product · ios), so marks for the old M1–M6 never count.
 */
export const CODE_MILESTONES: readonly CodeMilestone[] = [
  {
    id: "ui",
    label: "M1",
    title: "Web-UI fertig",
    from: "2026-12-01",
    date: "2027-01-31",
    goal: "Web-UI fertig auf Desktop, Tablet und Mobile – mit Mockdaten. Danach UI-Freeze: nur noch Bugfixes, neue Design-Ideen auf „Nach dem Launch“.",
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
    title: "Backend + Android",
    from: "2027-02-01",
    date: "2027-04-30",
    goal: "Firebase, Login, Stripe Connect, Tests – zwei Umgebungen (Test + Live = zwei Firebase-Projekte). Android als PWA + Trusted Web Activity im Play Store.",
    tasks: [
      { id: "firebase", title: "Firebase: Datenbank (Firestore, Security Rules)" },
      { id: "login", title: "Firebase: Login (Magic Link, Passkey)" },
      { id: "stripe", title: "Stripe Connect: Bezahlen und Auszahlen" },
      { id: "emails", title: "E-Mails: Versand und Vorlagen" },
      { id: "testing", title: "Testen über alle Abläufe" },
      { id: "envTest", title: "Test-Umgebung (eigenes Firebase-Projekt)" },
      { id: "envLaunch", title: "Live-Umgebung (eigenes Firebase-Projekt)" },
      { id: "playAccount", title: "Google-Play-Konto früh anlegen (ggf. Testphase mit Testern vor der Freigabe beachten)" },
      { id: "twa", title: "Android: PWA + Trusted Web Activity bauen und im Play Store einreichen" },
    ],
  },
  {
    id: "product",
    label: "M3",
    title: "Produkt fertig (Web + Android)",
    from: "2027-05-01",
    date: PRODUCT_READY.date,
    goal: "Web und Android sind fertig. Danach folgt die iOS-App gegen das fertige Backend.",
    tasks: [],
  },
  {
    id: "ios",
    label: "M4",
    title: "iOS-App",
    from: "2027-05-02",
    date: "2027-07-31",
    uncertain: true,
    goal: "iOS-App nativ (SwiftUI, Universal iPhone + iPad) gegen das fertige Backend; TestFlight-Beta mit 10–20 Seed-Houses. Danach der Launch auf allen Plattformen (ca. August, Datum offen).",
    tasks: [
      { id: "swiftui", title: "SwiftUI-App (Universal iPhone + iPad) gegen die Cloud Functions" },
      { id: "push", title: "Push für Chat und Fristen (APNs)" },
      { id: "testflight", title: "TestFlight-Beta mit 10–20 Seed-Houses" },
      { id: "appReview", title: "App-Store-Prüfung einplanen" },
    ],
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
  { label: "M3", title: "Produkt fertig (nur Web), Launch Anfang Mai", date: "2027-05-01", outcome: "superseded" },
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
  { id: "beforeStripeLive", label: "vor Stripe live", date: { date: "2027-04-30", uncertain: true } },
  { id: "beforeLanding", label: "vor öffentlicher Landingpage", date: MARKETING_START },
  // The first Houses come with the phase "Founding Hosts" (week 3 from the marketing start).
  { id: "beforeFirstHouse", label: "vor erstem House", date: { date: "2027-06-21", uncertain: true } },
  { id: "beforeLaunch", label: "vor Launch", date: LAUNCH },
  { id: "later", label: "später", date: null },
];

export type TodoStatus = "open" | "inProgress" | "done" | "later";
export const TODO_STATUSES: readonly TodoStatus[] = ["open", "inProgress", "done", "later"];

/** The launch's fallback rules are in config/marketing.ts (FALLBACK_RULES) – the timeline shows them as a hint at the launch. */
