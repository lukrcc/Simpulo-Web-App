// Admin › Vision › Herzstück (CLAUDE.md "Vision › Herzstück: Geldfluss & Ort"): how money and place come together – display only, no logic.
// German admin content (like foundation.ts). Change the words here; the view (components/admin/vision/HeartView.tsx) only reads them.

export const heart = {
  title: "Herzstück",
  leitfrage: "Wie kommen Geld und Ort zusammen?",
  /** a) The flow – the graphic's steps, left to right */
  ablauf: [
    { label: "Mitglieder zahlen", detail: "Anteil + 10 % über Stripe" },
    { label: "Stripe-Konto des Hosts", detail: "Auszahlung gesperrt" },
    { label: "Host bucht", detail: "Airbnb, Booking, Villa-Seite …" },
    { label: "Beleg hochladen", detail: "alle sehen „Booked ✓“" },
    { label: "Auszahlung frei", detail: "an den Host" },
  ],
  /** b) Where the place comes from */
  ort: [
    { weg: "Weg A", text: "Host fügt den Ort beim Eröffnen ein." },
    { weg: "Weg B", text: "„Crew decides“: Shortlist + Abstimmung im Chat, Host fixiert." },
  ],
  /** c) The price */
  preis: [
    "Pro Zimmer nach m², +20 % mit eigenem Bad",
    "Host kann anpassen – Summe = Gesamtmiete",
    "Schalter „gleich aufteilen“",
    "User sieht nur den Endpreis inkl. 10 %",
    "Host bekommt exakt die Gesamtmiete",
    "Stripe-Gebühren kommen aus den 10 %",
  ],
  /** d) Risks and what protects against them */
  risiken: [
    { risiko: "Host haut ab", schutz: "Auszahlung erst nach Beleg" },
    { risiko: "Preis ändert sich", schutz: "5 % Puffer, Rest zurück" },
    { risiko: "Ort ist weg", schutz: "Platz 2 der Shortlist" },
    { risiko: "Abbruch nach Buchung", schutz: "Stornoregeln vorher sichtbar" },
    { risiko: "Hürde für Hosts", schutz: "Verifizierung bei Stripe erst am Ende" },
  ],
  /** Königsweg: the virtual card per House (Stripe Issuing) – before/after, advantages, costs, open questions, when to start. Display only. */
  koenigsweg: {
    titel: "Königsweg: virtuelle Karte (Stripe Issuing)",
    status: "Später",
    vorher: ["Crew zahlt", "Host-Konto gesperrt", "Beleg", "Auszahlung", "Host bucht mit eigener Karte"],
    nachher: ["Crew zahlt", "Virtuelle Simpulo-Karte pro House (genau der Betrag)", "Host bucht direkt damit", "Simpulo sieht Zahlung (Händler, Betrag)", "„Booked ✓“ automatisch"],
    vorteile: ["Kein Vorstrecken", "Host hat das Geld nie privat", "Kein Beleg-Upload", "Karte nur für Unterkünfte und nur bis zum Betrag"],
    kosten: [
      { was: "Pro virtueller Karte", preis: "€0,10" },
      { was: "Pro Transaktion", preis: "0,2 % + €0,20" },
    ],
    kostenHinweis: "Stand Dez 2026 – Stripe-Preise prüfen.",
    offen: ["Ausgabe an Privatpersonen als Hosts erlaubt?", "Einzelgewerbe ausreichend oder GmbH nötig?", "Freigabe durch Stripe"],
    ausloeser: ["Hosts beschweren sich übers Vorstrecken", "Erster Betrugsfall", "> 30 extern gebuchte Houses pro Monat"],
    dann: "Stripe anfragen (Issuing + Connect).",
  },
  /** e) Later */
  spaeter: [{ text: "Virtuelle Karte für Hosts", detail: "Stripe Issuing – der Host bucht direkt mit dem Geld der Crew." }],
  /** f) Open questions, with the recommendation */
  offen: [{ frage: "Zahlt der Host 10 % auf sein eigenes Zimmer?", empfehlung: "Nein." }],
  /** The card: three short lines */
  karte: [
    { label: "Geld", value: "Stripe, gesperrt bis Beleg" },
    { label: "Ort", value: "Host oder Crew" },
    { label: "Offen", value: "1 Frage" },
  ],
} as const;
