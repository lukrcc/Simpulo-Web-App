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
      id: "web",
      title: "Web",
      decision: "Desktop + Tablet-Browser",
      points: ["Tablet ist eine Mischung aus Desktop- und Mobile-Mustern – kein drittes Layout.", "Die Web-App ist die Grundlage für Android."],
      milestone: "ui",
    },
    {
      id: "android",
      title: "Android",
      decision: "PWA + Trusted Web Activity im Play Store – keine native App",
      points: [
        "Native App erst prüfen bei: mehr als ~1/3 Android-Nutzer · Beschwerden über Performance · Bedarf an Hintergrund-Standort.",
        "Play-Konto früh anlegen, ggf. Testphase vor der Freigabe beachten.",
      ],
      milestone: "backend",
    },
    {
      id: "ios",
      title: "iOS",
      decision: "Native SwiftUI-App, Universal (iPhone + iPad)",
      points: ["Geschäftslogik ausschließlich im Backend (Cloud Functions) – die App zeigt und bedient nur.", "TestFlight-Beta mit 10–20 Seed-Houses vor dem Launch."],
      milestone: "ios",
    },
    {
      id: "noLaunchWithoutIos",
      title: "Kein Launch ohne iOS",
      decision: "Launch erst mit der iOS-App – alle Plattformen zusammen",
      points: ["Die Zielgruppe ist iPhone-lastig.", "Der Chat braucht Push."],
    },
    {
      id: "fallback",
      title: "Notlösung",
      decision: "Verzögert sich iOS: die Web-App in einer nativen Hülle (Capacitor) mit Push",
      points: ["Nur als Brücke bis zur SwiftUI-App."],
    },
  ] satisfies readonly PlatformDecision[],
} as const;
