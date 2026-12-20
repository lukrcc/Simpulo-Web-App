// Admin › Zeitplan › Plattform-Strategie (CLAUDE.md "Zeitplan – Plattform-Strategie"): the decisions about web, Android and iOS as data –
// German admin content like config/admin/foundation.ts; the view (components/admin/AdminZeitplan.tsx PlatformView) only renders it.

export interface PlatformDecision {
  id: string;
  /** The platform or the rule */
  title: string;
  /** The decision in one line */
  decision: string;
  /** Short points under it */
  points: readonly string[];
  /** The code milestone it belongs to (config/roadmap.ts) – a link to Zeitplan › Code */
  milestone?: string;
}

export const PLATFORM_STRATEGY = {
  lead: "Eine Plattform-Entscheidung je Gerät – die Geschäftslogik liegt nur im Backend.",
  decisions: [
    {
      id: "frontendFirst",
      title: "Plan B",
      decision: "Frontend komplett zuerst – Web, iOS und PWA mit denselben Mockdaten, dann ein Backend für alle",
      points: ["Ein gemeinsamer Test-Datensatz (JSON) ist die Quelle für Web und iOS und später der Seed fürs Backend.", "Datenmodell als TypeScript-Typen im Januar festgelegt."],
      milestone: "bMobile",
    },
    {
      id: "web",
      title: "Web",
      decision: "Desktop + Tablet-Browser + Mobile Web",
      points: ["Tablet ist eine Mischung aus Desktop- und Mobile-Mustern – kein drittes Layout.", "Desktop im Dezember, Mobile Web im Januar."],
      milestone: "bDesktop",
    },
    {
      id: "ios",
      title: "iOS",
      decision: "Native SwiftUI-App, Universal (iPhone + iPad) – Feb–Mär, fest 8 Wochen",
      points: ["Zuerst mit den Mockdaten aus der JSON, dann ans Backend angebunden.", "Geschäftslogik ausschließlich im Backend (Cloud Functions) – die App zeigt und bedient nur.", "TestFlight in der geschlossenen Beta (Juli)."],
      milestone: "bIos",
    },
    {
      id: "android",
      title: "Android",
      decision: "PWA-Schicht (Manifest, Installation, Offline) – keine native App",
      points: ["Push folgt mit dem Backend.", "Testgerät Samsung Galaxy A35/A55.", "Play Store (Trusted Web Activity) oder native App erst bei Signal: mehr als ~1/3 Android-Nutzer · Performance-Beschwerden · Hintergrund-Standort."],
      milestone: "bPwa",
    },
    {
      id: "noLaunchWithoutIos",
      title: "Kein Soft Launch ohne iOS",
      decision: "Kein Soft Launch vor fertiger iOS-App – alle Plattformen starten gemeinsam (ca. August)",
      points: ["Die Zielgruppe ist iPhone-lastig.", "Der Chat braucht Push.", "Davor nur die geschlossene Beta (20–30 Personen)."],
      milestone: "bBeta",
    },
    {
      id: "afterLaunch",
      title: "Nach dem Launch",
      decision: "Kein paralleles Entwickeln geplant – Fokus Marketing",
      points: ["~20 % der Zeit als Puffer für Fehler in den ersten 4–6 Wochen."],
    },
  ] satisfies readonly PlatformDecision[],
} as const;
