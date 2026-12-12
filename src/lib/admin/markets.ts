// Admin › Vision › Märkte & Gewinnbeitrag (?topic=markets, CLAUDE.md "Vision › Märkte & Gewinnbeitrag"): display only. Estimates before the
// launch – the segments, the market size per ring of the onion, and the key figures from the launch on (mock values, later real). German
// admin content; change it here, the view (components/admin/vision/MarketsView.tsx) only reads it.

export type MarketRisk = "niedrig" | "mittel" | "hoch";

export const markets = {
  title: "Märkte & Gewinnbeitrag",
  untertitel: "Welche Segmente bringen den Gewinn?",
  hinweis: "Schätzungen vor dem Launch – mit echten Daten ersetzen.",
  /** 1) The four segments – ratings on a scale of 1–5 (dots), the risk of people paying outside Simpulo as a word. */
  spalten: ["Segment", "Wie oft gebucht", "Fee pro Person", "Risiko Umgehung", "Beitrag zum Gewinn", "Ring in der Zwiebel"],
  segmente: [
    { name: "Günstig / kurz", kern: false, oft: 4, fee: 1, risiko: "niedrig" as MarketRisk, beitrag: 2, ring: "Freunde-Trips" },
    { name: "Mittel / 1–3 Monate", kern: true, oft: 4, fee: 3, risiko: "mittel" as MarketRisk, beitrag: 5, ring: "Kern · Remote" },
    { name: "Teuer / Luxus", kern: false, oft: 1, fee: 5, risiko: "mittel" as MarketRisk, beitrag: 3, ring: "Auszeit" },
    { name: "Lang / lokal (City)", kern: false, oft: 2, fee: 4, risiko: "hoch" as MarketRisk, beitrag: 3, ring: "City" },
  ],
  skala: 5,
  kernLabel: "Kern",
  /** 2) The market view: who × how long. Rows: who; columns: how long; per cell examples, an estimated market size (1–5 squares) for
   *  strangers (matching) and for friends (Private House), START on the core cell, "?" on City. Friends apply to every cell – the
   *  biggest effect on trips. */
  matrix: {
    titel: "Wer × Wie lange",
    modi: { fremde: "Mit Fremden (Matching)", freunde: "Mit Freunden (Private House)" },
    freundeHinweis: "Mit Freunden gilt für jede Zelle – der größte Effekt bei Trips.",
    zeilen: [
      { key: "flex", name: "Ortsflexibel", detail: "Nomaden + Remote" },
      { key: "bound", name: "Ortsgebunden", detail: "Job/Studium vor Ort" },
    ],
    spalten: [
      { key: "trip", name: "Trip", detail: "2 Nächte–2 Wochen" },
      { key: "stay", name: "Aufenthalt", detail: "Wochen–3 Monate" },
      { key: "live", name: "Wohnen", detail: "3–12+ Monate" },
    ],
    /** Cells by row → column: examples, size with strangers / with friends (1–5), a mark. */
    zellen: {
      flex: {
        trip: { beispiele: "Surf-Woche, Workation-Trip", fremde: 2, freunde: 4, marke: null },
        stay: { beispiele: "Ein Monat Bali, Remote-Monat Lissabon", fremde: 3, freunde: 3, marke: "START" },
        live: { beispiele: "Halbes Jahr Chiang Mai, Basis-Wechsel", fremde: 2, freunde: 2, marke: null },
      },
      bound: {
        trip: { beispiele: "Wochenende mit Kollegen, Junggesellen-Trip", fremde: 1, freunde: 5, marke: null },
        stay: { beispiele: "Praktikum, Projekt-Einsatz", fremde: 2, freunde: 2, marke: null },
        live: { beispiele: "WG auf Zeit in der eigenen Stadt (City)", fremde: 5, freunde: 3, marke: "?" },
      },
    },
    skala: 5,
    merksatz: "Eine Person wandert durch die Zellen – das Netzwerk hält sie überall.",
  },
  offeneFrage: { ring: "City", frage: "Wollen Leute in ihrer Stadt mit Fremden zusammenziehen?", status: "offen" },
  /** Link to the person view (Vision › Zielgruppen – the target groups stand for the onion's rings). */
  zielgruppenLink: "Personen-Sicht: Zielgruppen →",
  marktSicht: "Markt-Sicht",
  /** 3) Key figures from the launch on – mock values, replaced by the real numbers later. */
  kennzahlen: {
    titel: "Kennzahlen ab Launch",
    hinweis: "Beispielwerte – ab dem Launch echte Zahlen.",
    preisklassen: ["Günstig", "Mittel", "Teuer"],
    dauern: ["< 1 Mon.", "1–3 Mon.", "3–6 Mon.", "> 6 Mon."],
    buchungenPreis: { titel: "Buchungen nach Preisklasse", werte: [42, 61, 9] },
    buchungenDauer: { titel: "Buchungen nach Dauer", werte: [38, 55, 14, 5] },
    /** Revenue in € – rows: price class, columns: duration. */
    umsatz: {
      titel: "Umsatz je Preisklasse × Dauer",
      werte: [
        [1900, 2400, 600, 150],
        [2100, 6800, 2200, 900],
        [900, 1800, 400, 0],
      ],
    },
    /** Share of Houses ending "not confirmed" (no payment through Simpulo) – the signal for bypassing. */
    notConfirmed: { titel: "„not confirmed“ nach Dauer", hinweis: "Umgehungs-Signal", werte: [4, 7, 15, 26] },
    verlaengerungen: { titel: "Verlängerungen", spalten: ["nach Monat 1", "nach Monat 2", "nach Monat 3"], werte: [31, 22, 14] },
  },
  /** The card: three short lines */
  karte: [
    { label: "Kern", value: "Mittel / 1–3 Monate" },
    { label: "Start", value: "Ortsflexibel × Aufenthalt" },
    { label: "Stand", value: "Schätzung" },
  ],
} as const;
