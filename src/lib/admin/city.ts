// Admin › Vision › Simpulo City – living together locally (CLAUDE.md "Vision › Simpulo City"): display only, nothing built. German admin
// content as constants (like config/admin/heart.ts); the view (components/admin/vision/CityView.tsx) only reads it.

export const city = {
  title: "Simpulo City",
  untertitel: "Zusammenleben lokal",
  leitsatz: "Ein Prinzip, überall: Zusammenleben auf Zeit. Reise oder Heimatstadt ist nur eine Einstellung.",
  /** 1) ONE engine, three examples */
  engine: ["Intent", "Gruppe", "Ort", "Pool", "Auszahlung"],
  beispiele: [
    { ort: "Bali", dauer: "1 Monat", art: "Reise" },
    { ort: "Lissabon", dauer: "3 Monate", art: "Reise / Stadt" },
    { ort: "Leipzig", dauer: "9 Monate", art: "City" },
  ],
  /** 2) Travel vs. City */
  vergleich: {
    spalten: ["", "Reise", "City"],
    zeilen: [
      ["Dauer", "Tage bis wenige Monate", "3–12+ Monate"],
      ["Zahlung in den Pool", "einmal", "monatlich, Abo pro Mitglied"],
      ["Auszahlung", "einmal", "monatlich an den Vermieter"],
      ["Kaution", "selten", "ja, im Pool gehalten"],
      ["Vermieter", "irgendwo (Link, Place)", "direkt bei Simpulo gelistet"],
    ],
  },
  /** 3) Money flow City */
  geldfluss: ["Mitglieder zahlen monatlich ihren Anteil", "Pool", "Simpulo zahlt die volle Miete an den Vermieter (Stripe Connect)"],
  notloesung: { titel: "Variante B", text: "Ein Mitglied überweist die Miete selbst.", status: "nur Notlösung" },
  /** 4) Landlords */
  vermieter: {
    vorteile: ["Listet kostenlos – 0 % für immer (wie Places)", "Volle Miete aus einer Hand", "Pünktlich, jeden Monat"],
    zielgruppe: ["Möblierte Wohnungen auf Zeit", "Hausverwaltungen", "Private Vermieter mit großen Wohnungen"],
  },
  /** 5) Members */
  mitglieder: [
    { titel: "Gruppe vor der Wohnung", text: "Die Gruppe findet sich, bevor es die Wohnung gibt." },
    { titel: "Seat transfer", text: "Wechsel innerhalb der Stadt einfach – der Platz geht weiter." },
    { titel: "Rückkehrer", text: "„Back in Berlin, keep living with people.“" },
  ],
  /** 6) Open questions – all open */
  offen: [
    "Wer ist Mieter im Vertrag: die Gruppe, eine Person oder Simpulo?",
    "Ausfall einer Zahlung: Kaution als Puffer, Seat transfer, später eine Simpulo-Garantie?",
    "Anmeldung / Wohnungsgeberbestätigung pro Mitglied",
    "Fee für lange Dauer: weniger Prozent oder eine feste Monatsgebühr?",
    "Mietrecht, Untervermietung, Zweckentfremdung je Stadt → Anwalt",
  ],
  offenStatus: "offen",
  /** 7) Phases */
  phasen: [
    { wann: "Jetzt", text: "Nicht bauen – Datenmodell offen halten: Dauer bis 12+ Monate, monatliche Zahlung, Heimatstadt als Ort." },
    { wann: "Phase 2–3", text: "Start in EINER Stadt mit Partner-Vermietern." },
  ],
  /** 8) The audiences' local branch */
  zweig: { titel: "Lokaler Zweig „Simpulo City“", text: "Junge Leute mit Job oder Studium, 3–12 Monate in ihrer Stadt." },
  /** The card */
  karte: [
    { label: "Prinzip", value: "Eine Engine, Reise oder Stadt" },
    { label: "Dauer", value: "3–12+ Monate" },
    { label: "Wann", value: "Phase 2–3, eine Stadt" },
  ],
  labels: {
    engine: "Eine Engine",
    vergleich: "Reise vs. City",
    geldfluss: "Geldfluss City",
    vermieter: "Vermieter",
    zielgruppe: "Zielgruppe",
    mitglieder: "Mitglieder",
    offen: "Offene Fragen",
    phasen: "Phasen",
  },
} as const;
