// Admin › Marketing › Marketing-Fahrplan (CLAUDE.md "Marketing-Fahrplan"): the creator-first plan as static data – German admin content
// (like marketingStrategy.ts), shown by components/admin/MarketingRoadmap.tsx. Quotes meant for creators stay English. No numbers invented
// beyond the plan; the hub places come from config/hubs.ts.
import { REFERRAL_CAP, REFERRAL_SHARE } from "@/config/referral";

export const roadmap = {
  intro: "Creator-first: Creators & Influencer aller Plattformen sind der Einstiegsmarkt und ein dauerhafter Wachstumskanal. Die Marke bleibt offen für alle.",
  principles: [
    "International ab Tag 1, komplett auf Englisch – auch deutsche Creators werden auf Englisch angesprochen.",
    "Keine Ortsbeschränkung – aber 4–5 Hub-Orte schlagen Ideas und Find people zuerst vor, damit frühe Suchen sich überschneiden.",
  ],
  strategy: {
    points: [
      "Einstiegsmarkt: Creators & Influencer auf Instagram, YouTube, Twitch, Kick, TikTok – als dauerhafter Wachstumskanal, nicht nur zum Start.",
      "Die Marke bleibt offen für alle: „Find your people“.",
      "Unterseite „Simpulo for Creators“: „Collab houses. Grow together.“",
    ],
    pitch: "Airbnb gives you a place. Simpulo gives you the people to share it with – for a weekend or for months.",
  },
  program: {
    rules: [
      "Alle Creators dürfen teilnehmen.",
      "10 % Gebühr ohne Ausnahme – auch für Creators.",
      "Der Creator-Code gilt nicht auf eigene Buchungen.",
      "Stufen nach gebrachten Buchungen, nicht nach Followern.",
    ],
    founding: ["Abzeichen „Founding Creator“", "Höchste Stufe sofort, für 24 Monate", "Bevorzugt in Explore", "Feedback-Gruppe mit dem Team"],
    agreement: ["Kooperationspost mit @simpulo", "Nutzungsrechte am Content 12 Monate", "Werbekennzeichnung immer"],
    landing: "simpulo.com/c/<name> – die eigene Creator-Landingpage mit Code.",
    platforms: [
      { platform: "Instagram", how: "Kooperationspost + Link-Sticker in der Story" },
      { platform: "TikTok", how: "Code in der Bio + Markeninhalt-Kennzeichnung" },
      { platform: "YouTube", how: "Link und Code in der Beschreibung" },
      { platform: "Twitch / Kick", how: "Panel unter dem Stream + Chat-Befehl !simpulo + QR-Code im Overlay" },
    ],
  },
  contentKit: {
    items: [
      { title: "Ankunft / Reveal", note: "" },
      { title: "„Wie wir uns gefunden haben“", note: "Pflicht – der wichtigste Clip" },
      { title: "Gruppenfoto / Karussell", note: "" },
      { title: "Ein Tag im House", note: "" },
      { title: "Rückblick", note: "" },
    ],
    rule: "Keine Stream-Clips als Ersatz.",
  },
  userSharing: [
    "House-Einladung (Host und Mitglieder)",
    "Suche teilen („<Ort> · <Monat> – who's in?“)",
    "Andenken-Gruppenfoto (privat, Teilen freiwillig)",
    `Freund einladen – Guthaben ${Math.round(REFERRAL_SHARE * 100)} % der ersten Gebühr, max. ${REFERRAL_CAP} €`,
  ],
  ownProfile: {
    goal: "Ziel: Glaubwürdigkeit – nicht Gesicht der Marke.",
    points: ["Bio „Founder @simpulo“", "Authentische Beiträge (Lifestyle, kein Werbe-Look)", "Erklärvideo angepinnt", "Professionelle E-Mail für die Ansprache"],
    video: "Erklärvideo 60–90 Sek., Englisch: Einstieg · Problem · 3 Schritte · für wen · Link in Bio.",
    channel: ["Highlight „How Simpulo works“ auf dem Simpulo-Kanal", "Später eine YouTube-Langfassung"],
  },
  outreach: {
    funnel: [
      { label: "Liste", value: "100–150 Kontakte", width: 100 },
      { label: "Antworten", value: "~10–20 %", width: 45 },
      { label: "Founding Creators", value: "Ziel 15", width: 18 },
    ],
    sources: [
      { platform: "Twitch / Kick", where: "IRL, Just Chatting" },
      { platform: "YouTube", where: "Reise, Collabs" },
      { platform: "Instagram", where: "Coliving, Nomad, Content House" },
    ],
    rule: "Business-E-Mail vor DM. Der erste Satz ist immer persönlich (Pflicht).",
    /** English – it goes to the creator. {firstLine} is the personal sentence, written by hand every time. */
    template: "Hi {name},\n\n{firstLine}\n\nI'm building Simpulo – people find each other and live together for a while: a weekend, a month, longer. We're starting with creators, and I'd love you to be one of our first 15 Founding Creators: the badge, the top tier for 24 months, priority on Explore, and a direct line to me.\n\nOpen your own collab house, bring your people, or join one. No commitment.\n\nWould a quick call next week work?\n\nLukas\nFounder, Simpulo",
  },
  timeline: [
    { when: "Jetzt – Mai", effort: "~1 h/Woche", items: ["Eigenes Profil aufbauen", "Creator-Liste anlegen", "Beziehungen pflegen", "Erklärvideo drehen"] },
    { when: "Juni", effort: "2–3 h/Woche", items: ["Creator-Ansprache startet (Business-E-Mail vor DM)", "Liste auf 100–150 Kontakte"] },
    { when: "Juli", effort: "", items: ["Programm final, Vereinbarung", "Creator-Seite live", "Founding Creators in der geschlossenen Beta: Konto, Code, erstes House für die Launch-Woche geplant", "Beta-Aufnahmen"] },
    { when: "August · Launch", effort: "", items: ["Erklärvideo live", "Launch-Tag: koordinierte Posts aller Founding Creators", "Erste Creator-Houses"] },
    { when: "Danach", effort: "dauerhaft", items: ["Creator-Programm als Wachstumskanal", "Content-Kit je Creator-House"] },
  ],
} as const;
