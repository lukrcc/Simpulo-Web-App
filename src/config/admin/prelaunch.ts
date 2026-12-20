// Admin › Pre-Launch (CLAUDE.md "Admin › Pre-Launch"): the structure of the board until the launch – the count goals (never money), the four
// phases, the week plan from June to the launch, the launch day's checklist, the pitch templates per host type and how the waitlist's
// sources group. Admin-only content in German (like config/admin/marketing-plan.ts); the labels live in lib/i18n/admin.de.ts.
import { LAUNCH } from "@/config/roadmap";
import type { PrelaunchHostType } from "@/lib/data/prelaunchBoard";

/** The launch day (config/roadmap.ts – one date). */
export const PRELAUNCH_LAUNCH = LAUNCH.date;

/** Count goals for the launch day, as a range (only counts – no money goals). */
export const PRELAUNCH_GOALS = {
  houses: { from: 50, to: 100 },
  full: { from: 10, to: 15 },
  places: { from: 5, to: 10 },
  waitlist: { from: 1000, to: 2000 },
} as const;
/** The host mix: Pro hosts and creators about a third, the others two thirds. */
export const HOST_MIX_TARGET = 1 / 3;
/** How many months after the launch the start-date bars show. */
export const START_MONTHS = 6;

/** The four phases. */
export const PRELAUNCH_PHASES = [
  { id: "test", from: "2027-01-01", to: "2027-06-06", title: "Marketing light", text: "Nebenher ~1 h/Woche: Kontakte vor Ort, Creator-Liste, Building in public – das Produkt wird gebaut (Plan B)." },
  { id: "fill", from: "2027-06-07", to: "2027-08-01", title: "Pre-launch füllen", text: "Houses, Places und Warteliste füllen – Woche für Woche, parallel zur Beta." },
  { id: "launch", from: "2027-08-02", to: "2027-08-08", title: "Launch", text: "Ca. August: Phase auf Live, alle Plattformen zusammen, alle Hosts posten gleichzeitig." },
  { id: "learn", from: "2027-08-09", to: "2027-09-30", title: "Lernen und anpassen", text: "Messen, nachfragen, nachschärfen – ~20 % Puffer für Fehler, noch keine Werbung." },
] as const;

/** The week plan from June (marketing start) to the launch: per week (its Monday) a focus and 3–5 tasks. */
export const PRELAUNCH_WEEKS: readonly { week: string; focus: string; tasks: readonly string[] }[] = [
  { week: "2027-06-07", focus: "Hosts in Canggu", tasks: ["20 Hosts anschreiben", "3 Calls führen", "Founding-Host-Link verschicken", "Erstes House live"] },
  { week: "2027-06-14", focus: "Places-Pipeline", tasks: ["5 Owner ansprechen", "2 Besichtigungen", "Fotos-Termin planen"] },
  { week: "2027-06-21", focus: "Creator gewinnen", tasks: ["10 Creator anschreiben", "2 Calls", "Story-Bilder vorbereiten", "?src-Links anlegen"] },
  { week: "2027-06-28", focus: "Warteliste anschieben", tasks: ["Coworking-Treffen Canggu", "2 Communities posten", "Pre-launch-Post 3 und 4"] },
  { week: "2027-07-05", focus: "Houses füllen", tasks: ["Hosts beim Einladen helfen", "5 neue Houses", "Lücken im Startkalender schließen"] },
  { week: "2027-07-12", focus: "Ubud und Uluwatu", tasks: ["Vor Ort in Ubud", "3 Hosts onboarden", "1 Place unterschreiben"] },
  { week: "2027-07-19", focus: "Content", tasks: ["Pre-launch-Post 5–7", "Host-Videos sammeln", "Launch-Video schneiden"] },
  { week: "2027-07-26", focus: "Feinschliff", tasks: ["Alle Houses prüfen", "Places fotografiert", "Early-Access-Mail schreiben", "Hosts briefen"] },
  { week: "2027-08-02", focus: "Launch-Woche", tasks: ["Texte und Bilder an Hosts (T–7)", "Early Access (T–2)", "Erinnerung an Hosts (T–1)"] },
];

/** The launch day's checklist: when (days before the launch; 0 = the day itself, morning or evening) and what. */
export const LAUNCH_DAY_STEPS: readonly { id: string; at: "t-7" | "t-2" | "t-1" | "morning" | "evening"; text: string }[] = [
  { id: "kit", at: "t-7", text: "Texte und Bilder an alle Hosts" },
  { id: "early", at: "t-2", text: "Early Access für die Warteliste startet" },
  { id: "remind", at: "t-1", text: "Erinnerung an alle Hosts" },
  { id: "mock", at: "morning", text: "Mock-Daten entfernen" },
  { id: "live", at: "morning", text: "Phase auf Live" },
  { id: "video", at: "morning", text: "Launch-Video online" },
  { id: "hostsPost", at: "morning", text: "Hosts posten" },
  { id: "mail", at: "morning", text: "Mail an die Warteliste" },
  { id: "issues", at: "evening", text: "Probleme sammeln" },
  { id: "help", at: "evening", text: "Hosts persönlich helfen" },
];

/** The pitch templates per host type (placeholders, editable on the page). */
export const PITCH_TEMPLATES: Record<PrelaunchHostType, string> = {
  pro: "Hi {Name}, ich baue Simpulo – Houses, in denen Leute einen Monat zusammenleben. Du machst schon Programme vor Ort: Magst du als Founding Host ein House mit Host-Fee öffnen? 10 Minuten Call?",
  creator: "Hi {Name}, deine Community wohnt eh schon über die Welt verteilt. Mit Simpulo öffnest du ein House für einen Monat und lädst sie ein – kostenlos, dein Link. Kurz sprechen?",
  nomad: "Hi {Name}, wir haben uns im Coworking getroffen. Ich suche Leute, die ein House für einen Monat öffnen – du lebst mit, die Crew teilt die Miete. Lust?",
};

/** The waitlist's ?src= grouped (anything else counts as "other"). */
export const WAITLIST_SOURCE_GROUPS = {
  hostLinks: (src: string) => src.startsWith("host") || src === "invite" || src === "friend" || src === "hostkit",
  coworking: (src: string) => src.startsWith("cowork") || src === "qr" || src === "event",
  communities: (src: string) => ["reddit", "facebook", "whatsapp", "telegram", "community", "slack", "discord"].some((s) => src.startsWith(s)),
  content: (src: string) => ["instagram", "tiktok", "youtube", "twitch", "content", "story"].some((s) => src.startsWith(s)),
} as const;
export type WaitlistSourceGroup = keyof typeof WAITLIST_SOURCE_GROUPS | "other";
/** Early Access: the waitlist gets in this many hours before the public launch. */
export const EARLY_ACCESS_HOURS = 48;
export const PRELAUNCH_POSTS_TARGET = 9;
