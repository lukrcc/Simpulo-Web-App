// Admin › Zeitplan – the one source for the schedule: code milestones (with their tasks and goals), the marketing start and the launch,
// the stays abroad, ideas, and the due milestones of the preparation to-dos (config/setup-todos.ts). config/marketing.ts reads the marketing start
// and the launch from here (never twice). German like every admin text. `uncertain` = still open – drawn dashed. Every to-do's status, note
// and cost and every milestone's state are stored through the adapter (AdminData.roadmapTodos, roadmapReached, roadmapMilestones).

/** A date on the plan; `uncertain` = still open (dashed). */
export interface RoadmapDate {
  date: string;
  uncertain?: boolean;
}

/** The timeline's span (Dez 2026 – Dez 2027: through the launch on 8 Sep and the loud start Oct–Nov). */
export const ROADMAP_RANGE = { from: "2026-12-01", to: "2027-12-31" } as const;

/**
 * The launch: 8 September 2027 (Wednesday) – quiet online on every platform (CLAUDE.md "Zeitplan – finale Timeline bis Launch 8. September
 * 2027"). The loud start follows in Oct–Nov (stage E10). Zeitplan counts down to it ("Tage bis Launch").
 */
export const LAUNCH: RoadmapDate = { date: "2027-09-08" };
/**
 * Marketing's four phases (config/marketing.ts LAUNCH_PHASES, eight weeks) end the day before the launch – so they start eight weeks before
 * it. Until then the side track „Marketing light" runs (MARKETING_LIGHT).
 */
export const MARKETING_START: RoadmapDate = { date: "2027-07-14", uncertain: true };
/** The launch window as words: "8. Sep 2027". */
export const LAUNCH_WINDOW = { from: LAUNCH.date, label: "8. Sep 2027" } as const;
/** Backend ready (stage E5, 30 June 2027) – the most important stage; the overview card counts down to it. */
export const PRODUCT_READY: RoadmapDate = { date: "2027-06-30" };
/** Leaving Germany: end of January (flight to Bangkok). */
export const DEPARTURE: RoadmapDate = { date: "2027-01-31" };

/** A task of a stage (Zeitplan › Etappen) – due on its stage's date, ticked off like every to-do. */
export interface MilestoneTask {
  id: string;
  title: string;
}

/** A stage of the plan to the launch: its stretch (`from` → `date`), the place, one sentence goal, its task checklist. */
export interface CodeMilestone {
  id: string;
  label: string;
  title: string;
  /** Where Lukas is during the stage */
  place: string;
  from: string;
  date: string;
  uncertain?: boolean;
  goal: string;
  tasks: readonly MilestoneTask[];
  /** The launch itself (Zeitplan › Launch, its own row on the timeline) */
  launch?: true;
  /** After the launch (marketing, no code) */
  after?: true;
}

/**
 * The final plan to the launch on 8 September 2027 (CLAUDE.md "Zeitplan – finale Timeline bis Launch 8. September 2027"): ten stages with
 * date, place and task checklist – Desktop (Dez) → Mobile Web + Datenmodell (Jan) → iOS (Feb–Mär) → PWA (Apr) → Backend (Apr–Jun, the
 * most important stage) → Organisation in Deutschland (Jul) → Puffer + Launch vorbereiten (Aug) → leise online (8. Sep) → Creators
 * (Sep–Okt) → lauter Start (Okt–Nov). New ids (s…), so ticks of the earlier plans never count.
 */
export const CODE_MILESTONES: readonly CodeMilestone[] = [
  {
    id: "sDesktop",
    label: "E1",
    title: "Desktop-UI fertig",
    place: "Deutschland",
    from: "2026-12-01",
    date: "2026-12-31",
    goal: "Desktop-UI fertig mit Mockdaten – alle Seiten und Abläufe abgenommen.",
    tasks: [
      { id: "desktop", title: "Desktop abnehmen (alle Seiten, hell und dunkel)" },
      { id: "widthTest", title: "Breiten-Test grün für die Desktop-Breiten" },
    ],
  },
  {
    id: "sMobile",
    label: "E2",
    title: "Mobile Web + Datenmodell",
    place: "Deutschland → Ende Jan Abflug Bangkok",
    from: "2027-01-01",
    date: "2027-01-31",
    goal: "Mobile Web fertig, UI-Freeze am 31.01.; Datenmodell und gemeinsamer Test-Datensatz festgelegt.",
    tasks: [
      { id: "mobile", title: "Mobile Web fertig (Safari und Web-App, Tablet)" },
      { id: "freeze", title: "UI-Freeze 31.01.: ab jetzt nur Bugfixes" },
      { id: "types", title: "Datenmodell festlegen: TypeScript-Typen (House, Member, Payment, Search …)" },
      { id: "seed", title: "Gemeinsamer Test-Datensatz als JSON (Seed fürs Backend, Quelle für iOS)" },
      { id: "trademarkCheck", title: "Marke „Simpulo“ kurz prüfen (DPMA- und EUIPO-Register)" },
    ],
  },
  {
    id: "sIos",
    label: "E3",
    title: "iOS-App nativ",
    place: "Bangkok",
    from: "2027-02-01",
    date: "2027-03-31",
    goal: "iOS-App nativ (SwiftUI, Universal iPhone + iPad) mit Mockdaten aus derselben JSON – fertig 31.03.",
    tasks: [
      { id: "swiftui", title: "SwiftUI-App Universal (iPhone + iPad) mit den Mockdaten aus der JSON" },
      { id: "parity", title: "Alle Abläufe wie im Web (Explore, House, Find people, Start a House, Messages, Houses, Profil)" },
    ],
  },
  {
    id: "sPwa",
    label: "E4",
    title: "PWA für Android",
    place: "Bangkok / Bali oder Da Nang",
    from: "2027-04-01",
    date: "2027-04-30",
    goal: "PWA-Schicht für Android (Manifest, Installation, Offline) – fertig 30.04.",
    tasks: [
      { id: "manifest", title: "Manifest und Installation (Android Chrome)" },
      { id: "offline", title: "Offline: Service Worker, Fallback-Seite" },
      { id: "appleProgram", title: "Apple Developer Program anmelden" },
      { id: "device", title: "Samsung Galaxy A35/A55 als Testgerät besorgen und testen" },
    ],
  },
  {
    id: "sBackend",
    label: "E5",
    title: "Backend + Anbindung",
    place: "Bali oder Da Nang",
    from: "2027-04-01",
    date: "2027-06-30",
    goal: "Backend fertig 30.06. – die wichtigste Etappe; ist sie früher erreicht, ist ein früherer Start möglich.",
    tasks: [
      { id: "firebase", title: "Firebase: Auth, Firestore, Storage, Cloud Functions in TypeScript" },
      { id: "stripe", title: "Stripe Connect im Testmodus" },
      { id: "emulator", title: "Emulator Suite lokal" },
      { id: "envs", title: "Zwei Umgebungen: Test und Live" },
      { id: "seedScript", title: "Seed-Skript aus dem Test-Datensatz" },
      { id: "connect", title: "Web, iOS und PWA anbinden" },
      { id: "push", title: "Push (FCM)" },
      { id: "links", title: "Universal Links (iOS) und App Links (Android)" },
      { id: "monitoring", title: "Fehler-Überwachung (Crashlytics, Sentry)" },
      { id: "budget", title: "Budget-Warnung in Firebase einrichten" },
    ],
  },
  {
    id: "sOrga",
    label: "E6",
    title: "Organisation",
    place: "Deutschland",
    from: "2027-07-01",
    date: "2027-07-31",
    goal: "Firma, Geld, Recht und Stores bereit; geschlossene Beta im kleinen Kreis.",
    tasks: [
      { id: "taxAdvisor", title: "Steuerberater: Einzelgewerbe oder GmbH/UG; Auslandstage 2027 (Steuer, Sozialversicherung) prüfen" },
      { id: "company", title: "Gewerbe ummelden bzw. Firma gründen; Geschäftskonto" },
      { id: "stripeLive", title: "Stripe live schalten (Marktplatz-Prüfung einplanen)" },
      { id: "legal", title: "AGB, Datenschutz, Impressum, Cookie-Einstellungen (Anwalt oder Rechtstexte-Dienst)" },
      { id: "trademark", title: "Marke „Simpulo“ anmelden" },
      { id: "appReview", title: "App an Apple zur Prüfung (spätestens Mitte August)" },
      { id: "playStore", title: "Play-Store-Konto + TWA" },
      { id: "beta", title: "Geschlossene Beta (kleiner Kreis)" },
      { id: "testplan", title: "Testplan Links & Plattformen durchlaufen" },
    ],
  },
  {
    id: "sBuffer",
    label: "E7",
    title: "Puffer + Launch vorbereiten",
    place: "Ausland",
    from: "2027-08-01",
    date: "2027-08-31",
    goal: "Puffer für Fehler und Rückfragen von Apple und Stripe; der Launch ist vorbereitet.",
    tasks: [
      { id: "fixes", title: "Puffer: Fehler, Rückfragen Apple/Stripe, Feinschliff" },
      { id: "video", title: "Erklärvideo" },
      { id: "posts", title: "Profil-Posts" },
      { id: "creatorPage", title: "Creator-Seite (simpulo.com/c/<name>)" },
      { id: "contentKit", title: "Content-Kit" },
      { id: "agreement", title: "Creator-Vereinbarung" },
    ],
  },
  {
    id: "launch",
    label: "E8",
    title: "Leise online",
    place: "Ausland",
    from: "2027-09-08",
    date: "2027-09-08",
    goal: "Web + Android (PWA/Play Store) + iOS (App Store) live – ohne große Ankündigung.",
    tasks: [
      { id: "live", title: "Web, Android (PWA/Play Store) und iOS (App Store) live" },
      { id: "birthdayPost", title: "Geburtstags-Post auf dem eigenen Profil" },
    ],
    launch: true,
  },
  {
    id: "sCreators",
    label: "E9",
    title: "Creators ansprechen",
    place: "Ausland",
    from: "2027-09-08",
    date: "2027-10-31",
    goal: "Creators von der Liste ansprechen und onboarden; erste Creator-Houses.",
    tasks: [
      { id: "outreach", title: "Creators von der Liste ansprechen" },
      { id: "onboard", title: "Onboarden: Konto, Code" },
      { id: "firstHouses", title: "Erste Creator-Houses" },
    ],
    after: true,
  },
  {
    id: "sLoud",
    label: "E10",
    title: "Lauter Start",
    place: "Ausland (z. B. Bali)",
    from: "2027-10-15",
    date: "2027-11-30",
    uncertain: true,
    goal: "Founding Creators posten gemeinsam, Beginn der Hochsaison – Fokus Marketing, ~20 % Zeit-Puffer für Fehler.",
    tasks: [
      { id: "jointPosts", title: "Founding Creators posten gemeinsam" },
      { id: "marketing", title: "Fokus Marketing" },
      { id: "buffer", title: "~20 % Zeit-Puffer für Fehler" },
    ],
    after: true,
  },
];

/** The launch stage (E8, 8 Sep 2027). */
export const LAUNCH_STAGE = CODE_MILESTONES.find((m) => m.launch)!;

/** The plan's principles (CLAUDE.md "Zeitplan – finale Timeline"): shown in Zeitplan › Plattform-Strategie. */
export const PLAN_PRINCIPLES: readonly string[] = [
  "Kein Launch vor fertiger iOS-App – alle Plattformen gehen am 8. September gemeinsam online.",
  "Erst leise online (8. Sep), der laute Start mit den Founding Creators folgt Okt–Nov.",
  "Backend bis 30.06. ist die wichtigste Etappe – wird sie früher fertig, ist ein früherer Start möglich.",
  "Nach dem Launch Fokus Marketing, ~20 % der Zeit als Puffer für Fehler.",
];

/** After the launch: the buffer for fixes (weeks) and its share of the time. */
export const AFTER_LAUNCH = { bufferWeeks: { from: 4, to: 6 }, bufferShare: 0.2 } as const;

/** The side track „Marketing light" (Jan–Aug, alongside): the creator list, a few posts and the explainer video on the own profile. */
export const MARKETING_LIGHT = {
  from: "2027-01-01",
  to: "2027-08-31",
  hoursPerWeek: 1,
  points: ["Creator-Liste im Dashboard füllen (Admin › Marketing › Creator-Liste)", "Ein paar Beiträge und das Erklärvideo auf dem eigenen Profil", "Bio: „Founder @simpulo · Find your people.“"],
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
  { label: "M6", title: "Plan B: Geschlossene Beta im Juli, Launch ca. August (Datum offen)", date: "2027-08-02", outcome: "superseded" },
];

/** A milestone's state (Zeitplan › Meilensteine): open · läuft (today in its stretch) · erreicht (marked) · verschoben (marked). */
export type MilestoneStatus = "open" | "running" | "reached" | "postponed";

/** Where Lukas is – the row „Aufenthalte" above the timeline. */
export const TRAVEL: readonly { id: string; label: string; from: string; to: string; uncertain?: boolean }[] = [
  { id: "de1", label: "Deutschland", from: "2026-12-01", to: "2027-01-31" },
  { id: "abroad1", label: "Ausland · Bangkok, dann Bali / Da Nang", from: "2027-02-01", to: "2027-06-30" },
  { id: "de2", label: "Deutschland", from: "2027-07-01", to: "2027-07-31" },
  { id: "abroad2", label: "Ausland", from: "2027-08-01", to: "2027-11-30", uncertain: true },
];

/** Ideas as markers (dashed). */
export const ROADMAP_IDEAS: readonly { id: string; title: string; date: string; uncertain?: boolean }[] = [
  { id: "baliHouse", title: "Eigenes House in Bali (April)", date: "2027-04-15", uncertain: true },
];

/** When a to-do must be done – a milestone on the timeline ("later": none). */
export type TodoDue = "beforeDeparture" | "beforeLanding" | "beforeStripeLive" | "beforeFirstHouse" | "beforeLaunch" | "later";
export const TODO_DUES: readonly { id: TodoDue; label: string; date: RoadmapDate | null }[] = [
  { id: "beforeDeparture", label: "vor Abreise", date: DEPARTURE },
  { id: "beforeStripeLive", label: "vor Stripe live", date: { date: "2027-07-31", uncertain: true } },
  { id: "beforeLanding", label: "vor öffentlicher Landingpage", date: MARKETING_START },
  // The first Houses come with the creators after the quiet launch (stage E9).
  { id: "beforeFirstHouse", label: "vor erstem House", date: { date: "2027-10-31", uncertain: true } },
  { id: "beforeLaunch", label: "vor Launch", date: LAUNCH },
  { id: "later", label: "später", date: null },
];

export type TodoStatus = "open" | "inProgress" | "done" | "later";
export const TODO_STATUSES: readonly TodoStatus[] = ["open", "inProgress", "done", "later"];

/** The launch's fallback rules are in config/marketing.ts (FALLBACK_RULES) – the timeline shows them as a hint at the launch. */
