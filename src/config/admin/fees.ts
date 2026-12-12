// Admin › Gebühren (/admin/fees, CLAUDE.md "Admin › Gebühren"): only the German words – every fee number comes from lib/fees.ts, so admin
// and app never drift apart. Change the words here; the view (components/admin/AdminFees.tsx) only reads them.

export const FEES_PAGE = {
  title: "Gebühren",
  grundregel:
    "Anbieter zahlen am Anfang nichts. Mitglieder zahlen 10 %, bei langen Aufenthalten weniger (ab Monat 4: 8 %, ab Monat 6: 5 %). Wer verdient, zahlt 10 % auf seinen Verdienst. Preis und Ort spielen keine Rolle.",
  quelle: "Werte aus lib/fees.ts – App und Admin lesen dieselben Zahlen. Staffel vorläufig.",
  regelKostenlos: "Leute finden ist IMMER kostenlos.",
  anbieter: {
    titel: "Anbieter",
    spalten: { wer: "Wer", jetzt: "jetzt", spaeter: "später" },
    namen: { founding_owner: "Founding Owner", private_owner: "Privater Owner", villa_manager: "Villa-Verwalter", furnished_city: "Möbliert, Stadt" },
    fuerImmer: "für immer",
    werkzeuge: "Werkzeuge für Anbieter: kostenlos",
  },
  mitglieder: {
    titel: "Mitglieder",
    hinweis: "pro Person, nach Dauer des eigenen Aufenthalts – unabhängig von Ort und Preis",
    wer: "Wer",
    monat: (from: number, to: number | null) => (to === null ? `ab Monat ${from}` : `Monat ${from}–${to}`),
    verdienst: "auf Verdienst",
    namen: { member: "Mitglied", crew_host: "Crew-Host", hosted_host: "Hosted-Host" },
  },
  staffel: { titel: "Staffel nach Monat", monat: (m: number) => `M${m}` },
  beispiele: {
    titel: "Beispielrechnungen",
    spalten: { was: "Beispiel", miete: "Anteil/Monat", dauer: "Dauer", fee: "Fee gesamt" },
    monate: (n: number) => (n === 1 ? "1 Monat" : `${n} Monate`),
    liste: [
      { name: "Luxus", monthlyShare: 3000, months: 1 },
      { name: "Bali", monthlyShare: 960, months: 1 },
      { name: "Lissabon", monthlyShare: 1200, months: 5 },
      { name: "Leipzig", monthlyShare: 600, months: 12 },
    ],
  },
  abrechnung: {
    titel: "Monatliche Abrechnung",
    regel: "Aufenthalte über einen Monat werden monatlich im Voraus bezahlt – Anteil + Fee des Monats.",
    offenTitel: "Offen",
    punkte: { dueDate: "Fälligkeit", failedPayment: "Zahlung fehlgeschlagen", earlyMoveOut: "Vorzeitiger Auszug", deposit: "Kaution" },
  },
  offen: {
    titel: "Offene Gebühren-Punkte",
    namen: { founding_host_earnings: "Verdienst der Founding Hosts", private_house: "Privates House", team_house: "Team-House" },
  },
  zeitleiste: {
    titel: "Monetarisierung",
    schritte: [
      { phase: "Launch", text: "Nur Fees", warnung: false },
      { phase: "Später", text: "Team House", warnung: false },
      { phase: "Später", text: "Anteil aus Stripe Issuing", warnung: false },
      { phase: "Später", text: "Partner", warnung: true },
    ],
    warnungText: "prüfen – darf Vertrauen und Ranking nicht kaufen",
  },
  transparenz: {
    titel: "Transparenz",
    punkte: ["Überall der Gesamtpreis inkl. Fee", "Aufschlüsselung beim Antippen", "Rechtsprüfung der Preisangaben vor dem Launch"],
  },
} as const;
