// Admin › Wachstum › Labore (/admin/labore): every text and value of the page as data (German, admin only). The components only render it.
// The labs are Simpulo's fields of growth – from the marketplace (the foundation) over crew, arc and space (the core) and places, trust,
// life phases (extended) to community (the top); impact runs through all of them as a band. Positions on the map and the market sizes are
// estimates, never measurements ("Einschätzung", "keine Marktstudie").
import type { Moment } from "@/config/data-points";

export type LabLevel = "foundation" | "core" | "extended" | "top" | "band";
export type LabId = "marketplace" | "crew" | "arc" | "space" | "places" | "trust" | "phases" | "community" | "impact" | "teams";
export type TestValue = "yes" | "no" | "open";
/**
 * Where a lab stands on its way to money: an idea · being tested · earning (Einnahme). "Einnahme" only when the test's "zahlender Käufer" is
 * ja (lib/admin/labState.ts) – then the lab is a source of revenue on Geld. The value here is the start; Admin › Labore changes it by click.
 */
export type LabStatus = "idea" | "test" | "revenue";
export const LAB_STATUSES: readonly LabStatus[] = ["idea", "test", "revenue"];

export interface Lab {
  id: LabId;
  number: number;
  name: string;
  level: LabLevel;
  question: string;
  data: string;
  internal: string;
  external: string;
  physical: string;
  /** "Ab wann" – only where the brief names it */
  from: string | null;
  /** Upper bound per year (theoretical) */
  ceiling: string;
  /** The five questions of the lab test, each yes / no / open – all start open */
  test: Record<TestKey, TestValue>;
  /**
   * Annahme (nicht aus der Vorgabe): which moments of config/data-points.ts feed this lab – derived from its "Daten" field, for the lines of
   * the tab Fluss. Change here when the real assignment is decided.
   */
  moments: readonly Moment[];
  /** Where the lab stands (Idee · Test · Einnahme) – "idea" unless a decision says otherwise; the marketplace is being tested with the first Houses. */
  status: LabStatus;
  /** The next step – a short proposal for every lab (never "noch offen") */
  next: string;
  /** The same step in two or three words – one line on the lab's card */
  nextShort: string;
  /** A business idea's structured brief under the lab's way (Teams) – shown as blocks, never as running text */
  dossier?: LabDossier;
}

/** A business field's brief (CLAUDE.md "Labor Teams (B2B)"): short, models, what not, why, revenue, phases, next steps, open questions. */
export interface LabDossier {
  short: string;
  models: readonly { key: string; name: string; summary: string; organizes: string; pays: string; needs: string; note: string }[];
  not: { what: string; why: string };
  why: readonly string[];
  revenue: readonly string[];
  phases: readonly { no: number; title: string; text: string }[];
  next: readonly string[];
  open: readonly string[];
}

export type TestKey = "uniqueData" | "strengthensCore" | "littleCapital" | "littlePersonalData" | "payingBuyer";
export const TEST_KEYS: readonly TestKey[] = ["uniqueData", "strengthensCore", "littleCapital", "littlePersonalData", "payingBuyer"];
const OPEN_TEST: Record<TestKey, TestValue> = { uniqueData: "open", strengthensCore: "open", littleCapital: "open", littlePersonalData: "open", payingBuyer: "open" };

export const LABS: readonly Lab[] = [
  { id: "marketplace", number: 0, name: "Marktplatz", level: "foundation", question: "Wann wird ein House schnell voll?", data: "Preise, Orte, Themen, Anfragen, Vormerkungen", internal: "Preisvorschlag, Vorhersage, Frühwarnung, Explore-Reihenfolge", external: "Werkzeuge für Gruppenreisen", physical: "–", from: "ab dem ersten House", ceiling: "10–25 Mrd. €", test: OPEN_TEST, moments: ["search", "create", "request"], status: "test", next: "Frühwarnung an den ersten 50 Houses prüfen", nextShort: "Frühwarnung prüfen" },
  { id: "crew", number: 1, name: "Crew", level: "core", question: "Wer passt zusammen?", data: "–", internal: "Crew Engine, Houses aus Nachfrage", external: "Matching als Dienst (Unis, Coliving, Firmen, Senioren-WGs)", physical: "–", from: null, ceiling: "1–5 Mrd. €", test: OPEN_TEST, moments: ["onboarding", "request", "afterTheStay"], status: "idea", next: "Verbindungsrate je Crew-Mischung auswerten", nextShort: "Mischung auswerten" },
  { id: "arc", number: 2, name: "Bogen", level: "core", question: "Wie entsteht Verbindung?", data: "–", internal: "Bogen passt sich an", external: "Protokoll für Verbindung (Offsites, Einarbeitung, Konferenzen, Retreats, Klassen 18+)", physical: "Fragenkarten, Welcome-Box, Album", from: null, ceiling: "0,5–3 Mrd. €", test: OPEN_TEST, moments: ["inTheHouse", "afterTheStay"], status: "idea", next: "„Absicht erreicht“ nach 10 Houses auswerten", nextShort: "Absicht auswerten" },
  { id: "space", number: 3, name: "Raum", level: "core", question: "Welcher Raum verbindet?", data: "–", internal: "Hinweise für Hosts", external: "Musterbuch, Entwurfssoftware 2D/3D, Planung gegen Beteiligung", physical: "Tisch, Möbel, Simpulo-Räume, Hof", from: null, ceiling: "2–20 Mrd. €", test: OPEN_TEST, moments: ["create", "inTheHouse"], status: "idea", next: "Raum-Angaben von 20 Houses sammeln", nextShort: "Raum erfassen" },
  { id: "places", number: 4, name: "Orte", level: "extended", question: "Wo wollen Menschen zusammen sein?", data: "–", internal: "Landkarte der Nachfrage, Partnerhäuser", external: "Daten-Berichte für Regionen, leere Dörfer", physical: "Certified Places, Bus/Van, Boot", from: null, ceiling: "0,3–2 Mrd. €", test: OPEN_TEST, moments: ["search", "create"], status: "idea", next: "Nachfrage je Stadt mit der Warteliste abgleichen", nextShort: "Nachfrage abgleichen" },
  { id: "trust", number: 5, name: "Vertrauen", level: "extended", question: "Wem kann man vertrauen?", data: "–", internal: "Frühwarnung, Sicherheit", external: "Ruf als Mitbewohner als Dienst", physical: "–", from: null, ceiling: "0,2–1 Mrd. €", test: OPEN_TEST, moments: ["request", "afterTheStay", "support"], status: "idea", next: "Meldegründe der ersten 3 Monate sichten", nextShort: "Meldegründe sichten" },
  { id: "phases", number: 6, name: "Lebensphasen", level: "extended", question: "Wer braucht Menschen in einem Übergang?", data: "–", internal: "Houses für Neu in der Stadt, Ausland, Sprache, Ruhestand, Longevity", external: "Programme für Arbeitgeber, Unis, Sprachschulen", physical: "–", from: null, ceiling: "1–10 Mrd. €", test: OPEN_TEST, moments: ["onboarding", "search"], status: "idea", next: "Ein House „Neu in der Stadt“ testen", nextShort: "Test-House planen" },
  { id: "community", number: 7, name: "Gemeinschaft", level: "top", question: "Wie wird aus einer Crew ein Zuhause?", data: "–", internal: "Werkzeuge für Langzeit-Crews", external: "Genossenschaft, Betrieb", physical: "Festival, Stadthof, Dorf", from: null, ceiling: "5–50 Mrd. €", test: OPEN_TEST, moments: ["afterTheStay"], status: "idea", next: "Crews mit 2+ gemeinsamen Houses befragen", nextShort: "Crews befragen" },
  // Teams (B2B, CLAUDE.md "Labor Teams (B2B)"): a sales channel for the B2C product – a lab next to the marketplace, not in the pyramid.
  {
    id: "teams",
    number: 9,
    name: "Teams",
    level: "foundation",
    question: "Wie bringen Remote-Firmen ihre Leute in Houses?",
    data: "–",
    internal: "Private Houses mit Firmen-Label, Zuschuss-Codes",
    external: "Workation-Benefit für Remote-Firmen",
    physical: "–",
    from: "ab ca. Mitte 2027",
    ceiling: "noch offen",
    test: OPEN_TEST,
    moments: ["create", "request"],
    status: "idea",
    next: "5–10 Kollegen-Interviews, gezielt Modell A testen",
    nextShort: "Interviews führen",
    dossier: {
      short: "B2B als Vertriebskanal für das B2C-Produkt: Remote-Firmen ermöglichen ihren Mitarbeitern Workations mit Simpulo.",
      models: [
        { key: "A", name: "Selbst", summary: "Kollegen organisieren selbst ein privates House.", organizes: "die Kollegen selbst", pays: "jeder selbst", needs: "House nur auf Einladung + Firmen-Label", note: "Sofort testbar." },
        { key: "B", name: "Benefit", summary: "Die Firma gibt ein Workation-Budget pro Mitarbeiter (Zuschuss-Code); Mitarbeiter buchen selbst beliebige Houses – mit Kollegen oder anderen.", organizes: "jeder Mitarbeiter selbst", pays: "Mitarbeiter, die Firma über den Zuschuss-Code", needs: "Zuschuss-Codes", note: "Kein Team-Admin, keine Firmenrechnung pro Buchung." },
      ],
      not: { what: "„Firma bucht und zahlt ein House für alle“", why: "Dafür reicht Airbnb – Simpulos Kern (Leute finden, Kosten teilen, gemeinsam organisieren) bringt dort keinen Mehrwert." },
      why: ["Selten will ein ganzes Team gleichzeitig weg – einzelne Mitarbeiter brauchen andere Leute zum Zusammenwohnen.", "Mitarbeiter verschiedener Firmen landen im selben House – ein größeres Netzwerk."],
      revenue: ["Normale Simpulo-Gebühr pro Buchung.", "Das Benefit-Budget bringt zusätzliche Buchungen."],
      phases: [
        { no: 1, title: "B2C zuerst", text: "Das Produkt für Einzelne läuft." },
        { no: 2, title: "Pilot", text: "1–2 Remote-Firmen mit Modell A – eigener Arbeitgeber, Netzwerk." },
        { no: 3, title: "Benefit", text: "Angebot an Remote-Firmen, ab ca. Mitte 2027." },
      ],
      next: ["Kollegen-Interviews (5–10), gezielt Modell A testen.", "Landingpage „Simpulo for Teams“ mit Warteliste."],
      open: ["A1-Bescheinigung und Steuer bei Arbeit im Ausland.", "Geldwerter Vorteil beim Zuschuss.", "Wie Zuschuss-Codes technisch und rechtlich abgerechnet werden."],
    },
  },
  { id: "impact", number: 8, name: "Wirkung", level: "band", question: "Was bewirkt Simpulo?", data: "Verbindungsrate", internal: "–", external: "State of Connection, Forschung mit Universitäten", physical: "Album", from: null, ceiling: "unter 0,1 Mrd. € direkt", test: OPEN_TEST, moments: ["afterTheStay"], status: "idea", next: "30-Tage-Frage „noch in Kontakt“ auswerten", nextShort: "Kontakt auswerten" },
];

export const labOf = (id: LabId) => LABS.find((l) => l.id === id)!;

export const LABS_TEXT = {
  tabs: { pyramid: "Pyramide", map: "Karte", labs: "Labore", flow: "Fluss", potential: "Potenzial" },
  dossier: { models: "Modelle", organizes: "Wer organisiert", pays: "Wer zahlt", needs: "Was Simpulo braucht", not: "Bewusst nicht", why: "Warum es passt", revenue: "Einnahmen", phases: "Phasen", next: "Nächste Schritte", open: "Offene Fragen" },
  level: { foundation: "Fundament", core: "Kern", extended: "Erweitert", top: "Spitze", band: "Band" },
  fields: { level: "Ebene", question: "Frage", data: "Daten", internal: "Intern", external: "Extern", physical: "Physisch", from: "Ab wann", ceiling: "Markt", test: "Labor-Test" },
  /** The lab's way in four columns (Detail): ① Daten → ② Intern → ③ Extern → ④ Test */
  way: {
    data: { title: "Daten", line: "was wir sammeln" },
    internal: { title: "Intern", line: "was es in Simpulo verbessert" },
    external: { title: "Extern", line: "was man verkaufen könnte" },
    test: { title: "Test", line: "die fünf Prüffragen" },
    toggleTest: (question: string, value: string) => `${question} – ${value}, klicken zum Ändern`,
    linkTo: (target: string) => `Im Algorithmus: ${target}`,
  },
  statusLabel: "Status",
  /** Why "Einnahme" can't be chosen yet */
  revenueLocked: "Einnahme erst, wenn der Test „zahlender Käufer?“ ja ist.",
  test: { uniqueData: "einzigartige Daten?", strengthensCore: "stärkt den Kern?", littleCapital: "wenig Kapital?", littlePersonalData: "wenig persönliche Daten?", payingBuyer: "zahlender Käufer?" },
  testValue: { yes: "ja", no: "nein", open: "offen" },
  status: { idea: "Idee", test: "Test", revenue: "Einnahme" } satisfies Record<LabStatus, string>,
  pick: "Wähle links ein Labor.",
  /** Tab Pyramide */
  pyramid: {
    levels: [
      { level: "top", label: "SPITZE", labs: ["community"], line: "Zusammenleben nach Wahl, Wahlfamilien", role: "das Ziel", star: true },
      { level: "extended", label: "ERWEITERT", labs: ["places", "trust", "phases"], line: null, role: "sichern und öffnen das Wachstum", star: false },
      { level: "core", label: "KERN", labs: ["crew", "arc", "space"], line: null, role: "machen jedes House besonders", star: false },
      { level: "foundation", label: "FUNDAMENT", labs: ["marketplace"], line: "Houses füllen, Geld, Daten", role: "trägt alles", star: false },
    ] as const,
    band: "WIRKUNG: der Beweis auf jeder Stufe",
    sentence: "Gemeinschaft ist das Wofür, Marktplatz das Womit.",
    open: (name: string) => `${name} öffnen`,
  },
  /** Tab Karte */
  map: {
    x: "Nähe und Sicherheit",
    xFrom: "weit weg",
    xTo: "nah",
    y: "Potenzial",
    note: "Einschätzung",
    orderTitle: "Reihenfolge Bauen",
    order: [["crew", "arc"], ["trust", "places"], ["phases"], ["community", "space"]] as readonly (readonly LabId[])[],
    throughout: "Wirkung durchgehend",
  },
  /** Tab Fluss */
  flow: {
    data: "Daten",
    labs: "Labore",
    products: "Produkte",
    productKinds: { internal: "Intern", external: "Extern", physical: "Physisch" },
    treeTitle: "Physische Produkte",
    trunk: "Marktplatz (Stamm, digital)",
    sentence: "Je kleiner, desto früher. Je größer, desto mehr Beweis vorher.",
    assumption: "Linien Daten → Labore: Annahme aus dem Feld „Daten“ je Labor.",
  },
  /** Tab Potenzial */
  potential: {
    cols: { rank: "Rang", lab: "Labor", market: "Markt dahinter", earn: "Wie Simpulo verdient", ceiling: "Markt" },
    note: "Theoretische Obergrenzen, Schätzung, keine Marktstudie.",
  },
} as const;

/** Tab Karte: the labs as points – x "Nähe und Sicherheit" (0 weit weg → 1 nah), y "Potenzial" (0–1). An estimate, not measured. */
export const LAB_MAP: Record<LabId, { x: number; y: number }> = {
  marketplace: { x: 0.9, y: 0.8 },
  crew: { x: 0.85, y: 0.25 },
  arc: { x: 0.78, y: 0.18 },
  trust: { x: 0.55, y: 0.17 },
  places: { x: 0.48, y: 0.24 },
  phases: { x: 0.5, y: 0.5 },
  space: { x: 0.16, y: 0.84 },
  community: { x: 0.08, y: 0.95 },
  impact: { x: 0.92, y: 0.05 },
  teams: { x: 0.7, y: 0.4 },
};

/** Tab Fluss, below it: the tree of physical products – the marketplace as the digital trunk, the branches by lab. */
export const PHYSICAL_TREE: readonly { lab: LabId; items: readonly string[]; note?: string }[] = [
  { lab: "arc", items: ["Karten", "Box", "Album"] },
  { lab: "space", items: ["Tisch", "Möbel", "Räume"] },
  { lab: "places", items: ["Certified Places", "Bus", "Boot"] },
  { lab: "community", items: ["Festival", "Stadthof", "Dorf"] },
  { lab: "impact", items: ["Album"], note: "Erinnerung" },
];

/** Tab Potenzial: by rank; the foundation (marketplace) on top, set apart. `from`/`to` in bn € for the log bar (null: below the axis). */
export const POTENTIAL: readonly { rank: number | null; lab: LabId; name?: string; market: string; earn: string; ceiling: string; from: number; to: number }[] = [
  { rank: null, lab: "marketplace", market: "–", earn: "–", ceiling: "10–25 Mrd. €", from: 10, to: 25 },
  { rank: 1, lab: "community", market: "Wohnen, die größte Ausgabe der meisten Menschen", earn: "kleiner Anteil an Miete und Kosten von Langzeit-Gemeinschaften", ceiling: "5–50 Mrd. €", from: 5, to: 50 },
  { rank: 2, lab: "space", market: "Bau von Wohnformen für Gemeinschaft: Coliving, Studenten-, Senioren-Wohnen", earn: "Entwurfs-Lizenzen, Beteiligung, Buchungen in neuen Gebäuden", ceiling: "2–20 Mrd. €", from: 2, to: 20 },
  { rank: 3, lab: "phases", market: "Umzug von Mitarbeitern, Studium im Ausland, Wohnen im Alter", earn: "Programme und Houses für Übergänge, bezahlt von Arbeitgebern, Unis, Bewohnern", ceiling: "1–10 Mrd. €", from: 1, to: 10 },
  { rank: 4, lab: "crew", name: "Crew (nach außen)", market: "Matching für Wohnheime, Coliving, Teams", earn: "Gebühr pro Zuordnung oder Abo", ceiling: "1–5 Mrd. €", from: 1, to: 5 },
  { rank: 5, lab: "arc", market: "Firmen-Offsites, Einarbeitung, Teamentwicklung", earn: "Lizenz für Abläufe, Schulung, Zertifizierung", ceiling: "0,5–3 Mrd. €", from: 0.5, to: 3 },
  { rank: 6, lab: "places", market: "Tourismus-Marketing, Standortanalyse", earn: "Daten-Berichte, Partnerschaften mit Regionen und Gemeinden", ceiling: "0,3–2 Mrd. €", from: 0.3, to: 2 },
  { rank: 7, lab: "trust", market: "Sicherheit und Identität im Teilen und Wohnen", earn: "Vertrauens-Dienst für andere Plattformen und Vermieter", ceiling: "0,2–1 Mrd. €", from: 0.2, to: 1 },
  { rank: 8, lab: "impact", market: "Forschung, Stiftungen", earn: "Fördergelder, Partnerschaften", ceiling: "unter 0,1 Mrd. € direkt, großer indirekter Wert für Marke und Vertrauen", from: 0.02, to: 0.1 },
];

/**
 * Spalte „Intern“: an entry of a lab's internal field (split at ", ") that has a place in Admin › Algorithmus links there – a model or a
 * decision of the flow, selected (?select=). Entries without a place stay text.
 */
export const INTERNAL_LINKS: Readonly<Record<string, { select: string; label: string }>> = {
  "Explore-Reihenfolge": { select: "decision:Explore-Reihen", label: "Explore-Reihen" },
  "Crew Engine": { select: "model:crewFit", label: "Crew-Passung" },
  "Houses aus Nachfrage": { select: "model:demandMap", label: "Nachfrage-Karte" },
  "Hinweise für Hosts": { select: "decision:Einrichtungs-Hinweise für Hosts", label: "Einrichtungs-Hinweise für Hosts" },
  "Landkarte der Nachfrage": { select: "model:demandMap", label: "Nachfrage-Karte" },
  "Partnerhäuser": { select: "model:placeFit", label: "Ort-Eignung" },
};

/** The link into Algorithmus › Fluss with the model or decision selected. */
export const algorithmHref = (select: string) => `/admin/data?topic=flow&tab=flow&select=${encodeURIComponent(select)}`;

