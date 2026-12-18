// Admin › Vision › Fundament (CLAUDE.md "Vision › Fundament"): the basic decision on entering the market, kept in the admin. Data, not UI – the
// view (components/admin/vision/Foundation.tsx) only lays it out. German like the rest of the admin; change it here.

export interface FoundationRow {
  label: string;
  value: string;
}

export const foundation = {
  /** The guiding question for every decision. */
  leitfrage: "Hilft es einem Nomaden in Canggu, sein nächstes House zu füllen oder zu finden?",
  steckbrief: [
    { label: "Wer", value: "Remote-Worker & Nomaden, ca. 25–40" },
    { label: "Was", value: "ein gemeinsames Zuhause: Villa, Haus, großes Apartment" },
    { label: "Wie", value: "eigenes Zimmer für jeden, Rest wird geteilt" },
    { label: "Dauer", value: "1 Monat (Einheit), mindestens 3 Wochen" },
    { label: "Crew", value: "4–6 Leute" },
    { label: "Wo", value: "aktiv: Südostasien · offen: überall" },
    { label: "Geld", value: "10 % auf das Buchungsvolumen" },
  ] satisfies FoundationRow[],
  /** The Vision card's three rows, short enough for it: Wer · Dauer · Wo. */
  karte: [
    { label: "Wer", value: "Remote-Worker & Nomaden" },
    { label: "Dauer", value: "1 Monat, min. 3 Wochen" },
    { label: "Wo", value: "aktiv: Südostasien" },
  ] satisfies FoundationRow[],
  houseArten: [
    { name: "Crew House", what: "Leute wohnen zusammen, der Host verdient nichts und spart", share: "die große Masse", role: "Motor", roleText: "Volumen, Wiederkehr, Netzwerk" },
    { name: "Hosted House", what: "der Host bietet Coaching, Yoga oder ein Programm und verdient eine Host Fee", share: "kleiner Anteil (Annahme 10–20 %)", role: "Zündung", roleText: "Publikum, erste Gäste" },
  ],
  orte: [
    { label: "Aktiv", value: "wo Lukas vor Ort ist: Bali, Bangkok, Chiang Mai" },
    { label: "Offen", value: "überall – jeder kann eröffnen, kein Push" },
    { label: "Signal", value: "„Nachfrage ohne Angebot“ im Admin zeigt den nächsten Hub" },
  ] satisfies FoundationRow[],
  /** Target marks, no forecast. */
  phasen: [
    { no: 1, places: "Canggu", from: 0, to: 30, goal: "beweisen" },
    { no: 2, places: "+ Ubud, Uluwatu", from: 30, to: 80, goal: "Bali besitzen" },
    { no: 3, places: "+ Bangkok, Chiang Mai, Koh Phangan", from: 80, to: 200, goal: "Kreislauf schließen" },
    { no: 4, places: "+ Lisbon, Mexico City, Medellín", from: 200, to: 500, goal: "zweiter Kreislauf" },
  ],
  /** Fields parked on purpose – and when they come back. The last two came over from Vision › Zielgruppen (Lebensumbrüche, Lokal ohne Reise). */
  parkliste: [
    { field: "Wochenendtrips Europa", when: "wenn Expats aus Hubs kurze Trips wollen" },
    { field: "Saison-Houses Ski/Surf", when: "Kandidat nach Phase 3" },
    { field: "Überwintern 60+", when: "Kandidat, eigene Ansprache nötig" },
    { field: "Studenten, Familien, Firmen", when: "nach Phase 4" },
    { field: "Retreats, Offsites", when: "wenn Hosts von selbst fragen" },
    { field: "Lebensumbrüche (Sabbatical, Neustart, neu in der Stadt)", when: "Kandidat, wenn der Kern trägt" },
    { field: "Lokal ohne Reise", when: "geparkt – ein House braucht mindestens eine Nacht" },
    { field: "Hub: Houses vor Ort verbinden (Events, House-Hopping)", when: "ab Phase 2" },
    // The iOS app is no longer parked – it's code milestone M4 before the launch (CLAUDE.md "Zeitplan – Plattform-Strategie").
    { field: "Android-App nativ (statt PWA + TWA)", when: "erst bei Signal (Wachstum › Plattformen)", status: "Idee" },
  ],
  weg: {
    stufen: [
      { title: "Hosts mieten und füllen", text: "der Marktplatz" },
      { title: "Simpulo mietet langfristig und füllt selbst", text: "wenig Kapital, Test" },
      { title: "Simpulo Places", text: "eigene Häuser mit Gym, Pool, Arbeitsplätzen" },
    ],
    hinweis: "Der Marktplatz bleibt Kern.",
  },
} as const;
