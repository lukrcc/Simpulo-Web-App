// Admin › Vision › Launch-Strategie (CLAUDE.md "Vision › Launch-Strategie"): how Simpulo starts – display only, the Ist numbers are mock
// (lib/mock-launchStrategy.ts) until intents exist. German admin content (like heart.ts); the view only reads it.

export const launchStrategy = {
  title: "Launch-Strategie",
  leitfrage: "Wie wird Simpulo dicht, ohne an einem Ort zu kleben?",
  /** 1) The principle. */
  prinzip: {
    titel: "Global, aber dicht",
    statt: "Dichte über einen Ort",
    sondern: ["Hosts", "Zeitfenster (Season 1)"],
    basis: "Bangkok / Bali als persönliche Basis",
  },
  /** 2) The 8-week acquisition, with the goal per stage (`ziel` = the key of the Ist number it counts towards). */
  wochen: [
    { wochen: "W1–2", titel: "Warteliste mit Intent", schritte: ["Gründer als Gesicht"], ziele: [{ key: "intents", wert: 300 }] },
    { wochen: "W3–5", titel: "Vor Ort", schritte: ["Nomaden-Gruppen", "Coworkings", "Villen"], ziele: [{ key: "intents", wert: 1000 }, { key: "villas", wert: 20 }] },
    { wochen: "W6–7", titel: "Gruppen bilden", schritte: ["Häufungen auswerten", "Gruppen vorbereiten", "5–10 Creator für Hosted Houses"], ziele: [{ key: "groups", wert: 30 }] },
    { wochen: "W8", titel: "Launch Season 1", schritte: ["3–5 Ziele mit den meisten Intents"], ziele: [{ key: "houses", wert: 10 }] },
  ],
  /** 3) Three growth loops. */
  kreislaeufe: [
    { name: "Füll-Kreis", beispiel: "„Share to fill your House“", schritte: ["House offen", "Mitglieder teilen", "Neue füllen"] },
    { name: "Daten-Kreis", beispiel: "„38 people want Bali in March“ als Content", schritte: ["Intents", "Content", "Mehr Intents"] },
    { name: "Ruf-Kreis", beispiel: "Lived in, Bewertungen", schritte: ["House gelebt", "Ruf wächst", "Mehr Vertrauen"] },
  ],
  /** 4) The wall against going around Simpulo – five layers, bottom to top, then the signals. */
  schutzwall: ["Fee klar on top", "Geld geschützt", "Kontaktdaten erst nach Zahlung", "Host profitiert", "Ruf nur über Simpulo"],
  signale: ["House ohne Zahlung = „not confirmed“", "Host-Muster im Frühwarnsystem"],
  /** 5) Founding Hosts – placeholder. */
  founding: { titel: "Founding Hosts", text: "Programm-Platzhalter – Vorteile werden später festgelegt." },
  /** 6) The Ist numbers' labels. */
  ist: { intents: "Intents", villas: "Villen", groups: "Gruppen", houses: "Bezahlte Houses" },
  istHinweis: "Beispielwerte, bis es Intents gibt.",
} as const;

export type LaunchStrategyKey = keyof typeof launchStrategy.ist;

/** Each Ist number's goal: the last (highest) goal it has on the timeline. */
export const launchGoalOf = (key: LaunchStrategyKey) =>
  Math.max(0, ...launchStrategy.wochen.flatMap((w) => w.ziele.filter((z) => z.key === key).map((z) => z.wert)));
