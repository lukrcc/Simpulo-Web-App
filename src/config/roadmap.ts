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
/** The launch window: "ca. August 2027" – every platform at once (web, Android, iOS), after the closed beta. Its date stays open. */
export const LAUNCH_WINDOW = { from: "2027-08-01", label: "ca. Aug 2027" } as const;
/** Product ready (Plan B, CLAUDE.md "Zeitplan – Plan B"): every platform – web, iOS app, Android PWA – on the finished backend, both
 *  environments live. The overview card counts down to it; then the closed beta (July) and the launch (ca. August). */
export const PRODUCT_READY: RoadmapDate = { date: "2027-06-30" };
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
 * Code – Plan B „Frontend komplett zuerst" (CLAUDE.md "Zeitplan – Plan B"): Desktop-UI (Dez) → Mobile Web + Datenmodell + Test-Datensatz
 * (Jan) → iOS-App nativ mit denselben Mockdaten (Feb–Mär, fest 8 Wochen) → PWA-Schicht für Android (Apr) → Backend und Anbindung aller
 * Plattformen (Apr–Jun) → geschlossene Beta (Jul) → Launch ca. August. New ids, so marks for the earlier plans never count.
 */
export const CODE_MILESTONES: readonly CodeMilestone[] = [
  {
    id: "bDesktop",
    label: "M1",
    title: "Desktop-UI fertig",
    from: "2026-12-01",
    date: "2026-12-31",
    goal: "Desktop-UI fertig mit Mockdaten – alle Seiten und Abläufe abgenommen.",
    tasks: [
      { id: "desktop", title: "Desktop abnehmen (alle Seiten, hell und dunkel)" },
      { id: "widthTest", title: "Breiten-Test grün für die Desktop-Breiten" },
    ],
  },
  {
    id: "bMobile",
    label: "M2",
    title: "Mobile Web + Datenmodell",
    from: "2027-01-01",
    date: "2027-01-31",
    goal: "Mobile Web fertig. Datenmodell als TypeScript-Typen (House, Member, Payment, Search …) und ein gemeinsamer Test-Datensatz als JSON festgelegt – später der Seed fürs Backend.",
    tasks: [
      { id: "phone", title: "Mobile in Safari und als Web-App abnehmen" },
      { id: "tablet", title: "Tablet (iPad hochkant und quer) abnehmen" },
      { id: "types", title: "Datenmodell festlegen: TypeScript-Typen House, Member, Payment, Search …" },
      { id: "seed", title: "Gemeinsamer Test-Datensatz als JSON (Seed fürs Backend, Quelle für iOS)" },
      { id: "freeze", title: "UI-Freeze Web: ab jetzt nur Bugfixes" },
    ],
  },
  {
    id: "bIos",
    label: "M3",
    title: "iOS-App nativ",
    from: "2027-02-01",
    date: "2027-03-31",
    goal: "iOS-App nativ (SwiftUI, Universal iPhone + iPad) mit Mockdaten aus derselben JSON – fest 8 Wochen.",
    tasks: [
      { id: "swiftui", title: "SwiftUI-App Universal (iPhone + iPad) mit den Mockdaten aus der JSON" },
      { id: "parity", title: "Alle Abläufe wie im Web (Explore, House, Find people, Start a House, Messages, Houses, Profil)" },
      { id: "appleAccount", title: "Apple-Developer-Konto anlegen" },
    ],
  },
  {
    id: "bPwa",
    label: "M4",
    title: "PWA für Android",
    from: "2027-04-01",
    date: "2027-04-30",
    goal: "PWA-Schicht für Android: Manifest, Installation, Offline; Push folgt mit dem Backend. Testgerät Samsung Galaxy A35/A55.",
    tasks: [
      { id: "manifest", title: "Manifest und Installation (Android Chrome)" },
      { id: "offline", title: "Offline: Service Worker, Fallback-Seite" },
      { id: "device", title: "Testgerät Samsung Galaxy A35/A55 besorgen und testen" },
    ],
  },
  {
    id: "bBackend",
    label: "M5",
    title: "Backend + Anbindung",
    from: "2027-04-01",
    date: "2027-06-30",
    goal: "Firebase, Login, Stripe Connect, Cloud Functions in TypeScript, zwei Umgebungen (Test/Live), Emulator Suite lokal. Web, iOS und PWA angebunden; Universal Links / App Links; Testplan Links & Plattformen.",
    tasks: [
      { id: "firebase", title: "Firebase: Firestore, Security Rules, Emulator Suite lokal" },
      { id: "login", title: "Login (Magic Link, Apple, Google)" },
      { id: "functions", title: "Cloud Functions in TypeScript (Geschäftslogik nur im Backend)" },
      { id: "stripe", title: "Stripe Connect: Bezahlen und Auszahlen" },
      { id: "envs", title: "Zwei Umgebungen: Test und Live (je ein Firebase-Projekt)" },
      { id: "connect", title: "Web, iOS und PWA anbinden (Seed aus der JSON)" },
      { id: "push", title: "Push: APNs (iOS) und Web-Push (PWA)" },
      { id: "links", title: "Universal Links (iOS) und App Links (Android)" },
      { id: "testplan", title: "Testplan Links & Plattformen durchlaufen" },
    ],
  },
  {
    id: "bBeta",
    label: "M6",
    title: "Geschlossene Beta",
    from: "2027-07-01",
    date: "2027-07-31",
    goal: "Geschlossene Beta 2–4 Wochen mit 20–30 Personen: TestFlight und Einladung für Web/Android. Danach der Launch (ca. August).",
    tasks: [
      { id: "testers", title: "20–30 Beta-Personen einladen (TestFlight, Web/Android-Link)" },
      { id: "feedback", title: "Rückmeldungen sammeln und Fehler beheben" },
      { id: "appReview", title: "App-Store-Prüfung einplanen" },
    ],
  },
];

/** Plan B's principles (CLAUDE.md "Zeitplan – Plan B"): shown in Zeitplan › Plattform-Strategie. */
export const PLAN_PRINCIPLES: readonly string[] = [
  "Kein Soft Launch vor fertiger iOS-App – alle Plattformen starten gemeinsam.",
  "Kein paralleles Entwickeln nach dem Launch geplant: danach Fokus Marketing.",
  "Nach dem Launch ~20 % der Zeit als Puffer für Fehler in den ersten 4–6 Wochen.",
];

/** After the launch: the buffer for fixes (weeks) and its share of the time. */
export const AFTER_LAUNCH = { bufferWeeks: { from: 4, to: 6 }, bufferShare: 0.2 } as const;

/** The side track „Marketing light" (~1 h a week) until marketing starts: contacts on site, the creator list, building in public. */
export const MARKETING_LIGHT = {
  from: "2026-12-01",
  /** Until the day before MARKETING_START */
  to: "2027-06-06",
  hoursPerWeek: 1,
  points: ["Kontakte vor Ort (Bangkok, Bali)", "Creator-Liste anlegen und pflegen", "Building in public (kurze Updates)"],
} as const;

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
  { label: "M1", title: "Web-UI fertig (Desktop, Tablet, Mobile)", date: "2027-01-31", outcome: "superseded" },
  { label: "M2", title: "Backend + Android (PWA + TWA)", date: "2027-04-30", outcome: "superseded" },
  { label: "M3", title: "Produkt fertig (Web + Android), 1. Mai", date: "2027-05-01", outcome: "superseded" },
  { label: "M4", title: "iOS-App nach dem Backend (Mai–Jul)", date: "2027-07-31", outcome: "superseded" },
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
  { id: "beforeStripeLive", label: "vor Stripe live", date: { date: "2027-06-30", uncertain: true } },
  { id: "beforeLanding", label: "vor öffentlicher Landingpage", date: MARKETING_START },
  // The first Houses come with the phase "Founding Hosts" (week 3 from the marketing start).
  { id: "beforeFirstHouse", label: "vor erstem House", date: { date: "2027-06-21", uncertain: true } },
  { id: "beforeLaunch", label: "vor Launch", date: LAUNCH },
  { id: "later", label: "später", date: null },
];

export type TodoStatus = "open" | "inProgress" | "done" | "later";
export const TODO_STATUSES: readonly TodoStatus[] = ["open", "inProgress", "done", "later"];

/** The launch's fallback rules are in config/marketing.ts (FALLBACK_RULES) – the timeline shows them as a hint at the launch. */
