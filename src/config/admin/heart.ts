// Admin › Vision › Herzstück (CLAUDE.md "Vision › Herzstück: Geldfluss & Ort"): how money and place come together – display only, no logic.
// German admin content (like foundation.ts). Change the words here; the view (components/admin/vision/HeartView.tsx) only reads them.

export const heart = {
  title: "Herzstück",
  leitfrage: "Wie kommen Geld und Ort zusammen?",
  /** a) The flow – the graphic's steps, left to right (DECISIONS.md: VORLÄUFIG). */
  ablauf: [
    { label: "Alle zahlen in den Pool", detail: "Anteil + 10 % – auch der Host" },
    { label: "Pool voll", detail: "alle Anteile bezahlt" },
    { label: "Auszahlung an den Host", detail: "eine Person bucht" },
    { label: "Nachweis in 72 h", detail: "Buchungsbeleg hochladen, alle sehen „Booked ✓“" },
  ],
  /** What happens when the receipt doesn't come within 72 h. */
  ohneNachweis: { titel: "Kein Nachweis nach 72 h", folgen: ["Sperre des Hosts", "Warnung im Frühwarnsystem (Houses › Braucht Hilfe)"] },
  ablaufStatus: "Vorläufig",
  /** The fees: everyone pays 10 % on their share, the host too; a Hosted House adds 10 % on what the host earns. */
  gebuehren: [
    { wer: "Jedes Mitglied", was: "10 % auf den eigenen Anteil" },
    { wer: "Host", was: "10 % auf das eigene Zimmer – wie alle" },
    { wer: "Hosted House", was: "+10 % auf den Verdienst des Hosts (Gebühr, Extras)" },
  ],
  /** b) Where the place comes from */
  ort: [
    { weg: "Weg A", text: "Host fügt den Ort beim Eröffnen ein." },
    { weg: "Weg B", text: "„Crew decides“: Shortlist + Abstimmung im Chat, Host fixiert." },
  ],
  /** Who picks the villa: host OR crew. */
  villa: {
    host: "Host wählt",
    crew: ["Shortlist", "48 h Abstimmung", "Meiste Stimmen gewinnt"],
  },
  /** Roles in the House: v1 without money, later optionally paid from the pool. */
  rollen: [
    { stufe: "v1", text: "Rollen ohne Geld" },
    { stufe: "Später", text: "optional bezahlt aus dem Pool" },
  ],
  /** c) The price */
  preis: [
    "Pro Zimmer nach m², +20 % mit eigenem Bad",
    "Host kann anpassen – Summe = Gesamtmiete",
    "Schalter „gleich aufteilen“",
    "User sieht nur den Endpreis inkl. 10 %",
    "Host bekommt die Anteile der anderen",
    "Stripe-Gebühren kommen aus den 10 %",
  ],
  /** d) Risks and what protects against them */
  risiken: [
    { risiko: "Host haut ab", schutz: "Nachweis in 72 h, sonst Sperre + Warnung" },
    { risiko: "Preis ändert sich", schutz: "5 % Puffer, Rest zurück" },
    { risiko: "Ort ist weg", schutz: "Platz 2 der Shortlist" },
    { risiko: "Abbruch nach Buchung", schutz: "Stornoregeln vorher sichtbar" },
    { risiko: "Hürde für Hosts", schutz: "Verifizierung bei Stripe erst am Ende" },
  ],
  /** Königsweg: the virtual card per House (Stripe Issuing) – before/after, advantages, costs, open questions, when to start. Display only. */
  koenigsweg: {
    titel: "Königsweg: virtuelle Karte (Stripe Issuing)",
    status: "Ziel",
    vorher: ["Crew zahlt", "Host-Konto gesperrt", "Beleg", "Auszahlung", "Host bucht mit eigener Karte"],
    nachher: ["Crew zahlt", "Virtuelle Simpulo-Karte pro House (genau der Betrag)", "Host bucht direkt damit", "Simpulo sieht Zahlung (Händler, Betrag)", "„Booked ✓“ automatisch"],
    vorteile: ["Kein Vorstrecken", "Host hat das Geld nie privat", "Kein Beleg-Upload", "Karte nur für Unterkünfte und nur bis zum Betrag"],
    kosten: [
      { was: "Pro virtueller Karte", preis: "€0,10" },
      { was: "Pro Transaktion", preis: "0,2 % + €0,20" },
    ],
    kostenHinweis: "Stand Dez 2026 – Stripe-Preise prüfen.",
    offen: ["Antrag bei Stripe nötig (Issuing)", "Connect Custom Accounts – die Haftung liegt bei Simpulo", "Evtl. UG/GmbH statt Einzelgewerbe", "Mit Anwalt klären"],
    ausloeser: ["Hosts beschweren sich übers Vorstrecken", "Erster Betrugsfall", "> 30 extern gebuchte Houses pro Monat"],
    dann: "Stripe anfragen (Issuing + Connect).",
  },
  /** e) Later */
  spaeter: [{ text: "Virtuelle Karte für Hosts", detail: "Stripe Issuing – der Host bucht direkt mit dem Geld der Crew." }],
  /** f) Open questions, with the recommendation */
  offen: [{ frage: "Zahlt der Host 10 % auf sein eigenes Zimmer?", empfehlung: "Ja – entschieden (DECISIONS.md)." }],
  /** The card: three short lines */
  karte: [
    { label: "Geld", value: "Pool → Host, Nachweis 72 h" },
    { label: "Ort", value: "Host oder Crew" },
    { label: "Ziel", value: "Stripe Issuing" },
  ],
} as const;
