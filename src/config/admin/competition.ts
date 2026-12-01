// Admin › Vision › Markt › Konkurrenz (CLAUDE.md "Vision › Markt: Konkurrenz"): the assessment of the competition, kept here – the view
// (components/admin/vision/Competition.tsx) only reads it. Change the content here, never in the UI.

export type CompetitionGoal = "Teile nehmen" | "beherrschen" | "Lieferant";

export const competition = {
  /** The card's extra line on the Vision overview */
  hauptgegner: "Status quo (WhatsApp + Airbnb)",
  /** By danger, 5 = the biggest */
  rangliste: [
    { gefahr: 5, wer: "WhatsApp + Facebook-Gruppen + Airbnb + Splitwise", warum: "kostenlos, alle nutzen es", antwort: "Vertrauen, Zahlung pro Zimmer, Höchstpreis, kein Chaos", ziel: "Teile nehmen" },
    { gefahr: 4, wer: "Lokale Colivings in den Hubs", warum: "gleiches Produkt (Zimmer, Monat, Community)", antwort: "made by people, mehr Auswahl, günstiger; Colivings mit freien Zimmern als Hosts gewinnen", ziel: "beherrschen" },
    { gefahr: 3, wer: "Umgehung durch die eigene Crew", warum: "nächste Runde direkt über Airbnb + WhatsApp", antwort: "Pass the keys, automatisches Füllen, Ort mit Geschichte", ziel: "beherrschen" },
    { gefahr: 2, wer: "Monatsmiete-Plattformen (z. B. Flatio, HousingAnywhere)", warum: "Zimmer ohne Crew", antwort: "die richtigen Leute", ziel: "beherrschen" },
    { gefahr: 2, wer: "Airbnb selbst", warum: "könnte Gruppen-Funktionen bauen", antwort: "Zusammenleben statt Urlaub, Netzwerk", ziel: "Lieferant" },
    { gefahr: 1, wer: "WiFi Tribe & Co.", warum: "teuer, klein", antwort: "Preis, Freiheit", ziel: "beherrschen" },
    { gefahr: 1, wer: "Joinmytrip, WeRoad", warum: "Reisen statt Wohnen", antwort: "Fokus Wohnen", ziel: "beherrschen" },
  ] as const satisfies readonly { gefahr: 1 | 2 | 3 | 4 | 5; wer: string; warum: string; antwort: string; ziel: CompetitionGoal }[],
  /** Where people live together today, what Simpulo takes and what it leaves ("–" = nothing) */
  schichten: [
    { bereich: "Finden", heute: "Facebook-Gruppen", nimmt: "Suche, Themen, Profile", laesst: "lokale Tipps" },
    { bereich: "Vertrauen", heute: "nichts", nimmt: "Lived with, Profile, Anfragen", laesst: "–" },
    { bereich: "Zahlen", heute: "Splitwise", nimmt: "Kostenteilung pro Zimmer und Tag (Stripe)", laesst: "Alltagsausgaben" },
    { bereich: "Wohnen", heute: "Airbnb", nimmt: "–", laesst: "Buchung der Unterkunft (Airbnb = Lieferant)" },
    { bereich: "Reden", heute: "WhatsApp", nimmt: "–", laesst: "Alltags-Chat (Abwandern ist ein gutes Zeichen)" },
  ],
  beobachten: [
    { wer: "Status quo", was: "Simpulo muss einfacher sein als die Gruppe, nicht nur besser" },
    { wer: "Lokale Colivings", was: "vor Ort 2–3 von innen ansehen: Preise, Bewohner, Lücken" },
  ],
  regel: "Hub für Hub gewinnen: erst Canggu beherrschen, dann den nächsten Ort.",
  schutz: "Wiederkehr: Wer zum zweiten Mal über Simpulo ein House findet, hat Gruppe und Coliving geschlagen.",
} as const;
