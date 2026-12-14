// Admin › Marketing › Explore-System (CLAUDE.md "Marketing › Explore-System"): the plan for growing Explore from a curated feed to the
// algorithm, step by step – read only, static data (German, admin). The live configuration is Admin › Explore-Kuration
// (lib/data/exploreCuration.ts).

export type SystemCard = { id: string; title: string; kicker?: string; points?: string[]; numbered?: boolean; groups?: { label: string; text: string }[]; note?: string; figures?: { label: string; value: string }[] };

export const EXPLORE_SYSTEM: readonly SystemCard[] = [
  {
    id: "goal",
    title: "Ziel",
    kicker: "Karte 1",
    points: [
      "Explore soll vom ersten Tag an wirken, als kenne es die Zielgruppe genau.",
      "Erst kuratiere ich von Hand, dann regelbasiert, später personalisiert.",
      "Fokus zum Start: Einstiegsmarkt (Nomaden, 1–3 Monate, Fokus-Städte) plus die Leiter (Stadt → Workation → erster Monat → Nomade).",
    ],
  },
  {
    id: "layout",
    title: "Aufbau von Explore",
    kicker: "Karte 2",
    points: [
      "Begrüßung + Zeile „X people are planning …“ (nur echte Zahlen)",
      "Filter: All (Mix, Standard) · Open Houses (nur echte) · Ideas (nur Suggested)",
      "Spotlight: 8–12 kuratierte Karten",
      "Reihen nach Thema, Stadt oder Monat",
      "Reihe „Ideas to start“ (nur Suggested)",
      "Places-Reihe „Places waiting for a crew“ weiter unten",
    ],
  },
  {
    id: "taxonomy",
    title: "Reihen-System (Taxonomie)",
    kicker: "Karte 3",
    groups: [
      { label: "Nach Segment/Leiter", text: "First month abroad · Workation (2–4 Wochen) · Nomad months (1–3 Monate)" },
      { label: "Nach Vibe", text: "Calm · Focus · Social · Active" },
      { label: "Nach Thema", text: "Nur als Vibe, ohne bezahltes Angebot: Surf · Muay Thai · Founder/Builder · Writing · Fitness" },
      { label: "Nach Ort", text: "Fokus-Städte zuerst (Bangkok, Chiang Mai, Bali), dann Breite" },
      { label: "Nach Zeit", text: "Starting soon · This month · Next month" },
    ],
    note: "Regel: Jede Reihe braucht mindestens 4 Karten, sonst wird sie ausgeblendet.",
  },
  {
    id: "sorting",
    title: "Sortier-Regeln (gelten immer)",
    kicker: "Karte 4",
    numbered: true,
    points: [
      "Echtes House mit freien Plätzen vor Suggested.",
      "Echte Houses, die bald starten und fast voll sind, nach vorne.",
      "Vielfalt: nie zwei Karten derselben Stadt oder mit demselben Bild direkt nebeneinander.",
      "Saison beachten (z. B. Chiang Mai Feb–Apr nicht vorne).",
      "Suggested mit vielen Interessenten vor Suggested ohne Interessenten.",
      "Volle oder vergangene Houses nie im Spotlight.",
    ],
  },
  {
    id: "coldStart",
    title: "Kaltstart mit Suggested",
    kicker: "Karte 5",
    points: [
      "Start: fast nur Suggested, gezielt nach Einstiegsmarkt und Leiter verteilt.",
      "Echte Houses verdrängen Suggested automatisch, Reihe für Reihe.",
      "Suggested bleiben langfristig als „Ideas“ und als Startpunkt für neue Städte.",
    ],
  },
  {
    id: "personal",
    title: "Personalisierung (später)",
    kicker: "Karte 6",
    groups: [
      { label: "Signale", text: "Aus eigenen Daten: gespeicherte Pläne (Stadt, Monat, Vibe), Klicks, Saves, Interesse an Suggested, frühere Houses." },
      { label: "Einsatz", text: "Nur die Reihenfolge innerhalb meiner Reihen ändern, nicht die Reihen selbst." },
      { label: "Grenze", text: "Keine Daten von fremden Seiten, kein Tracking über andere Websites." },
    ],
  },
  {
    id: "phases",
    title: "Phasen",
    kicker: "Karte 7",
    groups: [
      { label: "Phase 1 · Handarbeit", text: "Spotlight und Reihen manuell im Admin (Seite „Explore-Kuration“)." },
      { label: "Phase 2 · Regeln", text: "Sortier-Regeln aus Karte 4 automatisch." },
      { label: "Phase 3 · Personalisiert", text: "Reihenfolge pro Nutzer nach Karte 6." },
    ],
    note: "Übergang jeweils, wenn genug echte Houses bzw. genug Daten vorhanden sind.",
  },
  {
    id: "measure",
    title: "Messen",
    kicker: "Karte 8",
    groups: [
      { label: "Pro Karte", text: "Gesehen, angeklickt, Plan gespeichert, beigetreten (mit Reihe und Position)." },
      { label: "Pro Reihe", text: "Klickrate, Saves." },
      { label: "Pro Filter", text: "Wie oft All / Open Houses / Ideas genutzt wird." },
    ],
    figures: [
      { label: "Klickrate Spotlight", value: "—" },
      { label: "Klickrate Reihen", value: "—" },
      { label: "Pläne aus Explore", value: "—" },
      { label: "Filter All / Open / Ideas", value: "—" },
    ],
    note: "Platzhalter, bis echte Daten angebunden sind.",
  },
];
