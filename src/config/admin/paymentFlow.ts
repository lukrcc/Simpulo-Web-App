// Admin › Geld › Zahlungsfluss (CLAUDE.md "Geld › Zahlungsfluss"): a page to look things up – how money moves through a House, who needs
// what, the safety nets, the provider's building blocks, what's still open. No live numbers. German admin content as data (like
// config/admin/principles.ts); every text is editable in the admin (AdminData.paymentFlow holds the edits, the checklist's state
// AdminData.paymentFlowChecks). Rows of tables and steps are one line each, the cells split by " · ".

export interface FlowCard {
  title: string;
  /** Single texts (a field per key) */
  text: Record<string, string>;
  /** Lists – one entry per line (table rows: cells split by " · ") */
  lists: Record<string, string[]>;
}

export const PAYMENT_FLOW_CARDS = ["pool", "steps", "needs", "hostTypes", "safety", "late", "blocks", "status"] as const;
export type FlowCardId = (typeof PAYMENT_FLOW_CARDS)[number];
export type PaymentFlowContent = Record<FlowCardId, FlowCard>;

export const PAYMENT_FLOW: PaymentFlowContent = {
  pool: {
    title: "Der Pool",
    text: {
      pool: "Pool des House",
      poolNote: "liegt im Stripe-Konto des Hosts",
      host: "Host",
      place: "Unterkunft",
      placeNote: "Airbnb, Booking, Vermieter",
      fee: "Simpulo 10 %",
      motto: "Simpulo steuert das Geld, Stripe verwahrt es. Simpulo hält nie fremdes Geld.",
    },
    lists: { guests: ["Gast A", "Gast B", "Gast C"] },
  },
  steps: {
    title: "Ablauf eines House",
    text: { what: "Was passiert", where: "Wo liegt das Geld", leave: "Wer darf aussteigen" },
    lists: {
      rows: [
        "Planen · Host öffnet House (Link, Zeitraum, Miete, Crew) · kein Geld · –",
        "Zusagen · Host sagt Ja, Gast zahlt Anzahlung · im Stripe-Konto des Hosts · 48 h frei, danach verfällt die Anzahlung",
        "Book the place · Mindest-Crew + Buchungsnachweis · Anzahlungen gehen an Host-Bank, er bucht die Unterkunft · wie oben",
        "Start-Check (−7 Tage) · Endpreis, Rest automatisch abgebucht, nie über Höchstpreis · im Stripe-Konto des Hosts · nur Pass the keys",
        "Wohnen · Einzug + 24 h: Rest an Host-Bank · – · –",
      ],
    },
  },
  needs: {
    title: "Wer braucht was",
    text: { who: "Wer", need: "Braucht", when: "Wann", motto: "Einmal eingerichtet, gilt für alle Houses." },
    lists: {
      rows: [
        "Gast · kein Stripe-Konto, nur Karte/Apple Pay; Verified (Ausweis + Selfie) · einmalig beim ersten Mitmachen",
        "Crew Host · Verified + Auszahlungs-Konto (Bank) · einmalig, erst wenn die erste Anzahlung ankommt",
        "Hosted Host · wie Crew Host + Steuer-ID · einmalig, erst wenn die erste Anzahlung ankommt",
      ],
    },
  },
  hostTypes: {
    title: "Crew Host vs. Hosted Host",
    text: { left: "Crew Host", right: "Hosted Host" },
    lists: {
      rows: [
        "Geld · Miete, kein Einkommen · Miete + Host fee (Einkommen)",
        "Braucht · Anzahlung schnell für die Buchung · Auszahlung, Belege, Steuer",
        "Onboarding · so leicht wie möglich · wie ein kleines Business",
        "Hinweis im Kauf · „😊 earns nothing here“ · Zeile „{Host}'s {Leistung}“",
      ],
    },
  },
  safety: {
    title: "Sicherheit",
    text: {},
    lists: {
      items: [
        "Anzahlung (weniger Absprünge)",
        "48 h frei zurück",
        "Verfallene Anzahlung deckt das leere Zimmer",
        "Rest erst beim Start-Check",
        "Rest erst nach Einzug an den Host",
        "Buchungsnachweis vor Auszahlung",
        "Verified für alle",
        "Grenzen für neue Hosts",
        "3D Secure und Radar",
        "Rücklage für Rückbuchungen (treffen zuerst Simpulo)",
      ],
    },
  },
  late: {
    title: "Nachzügler",
    text: {},
    lists: {
      cases: [
        "Vor dem Start-Check · Nur Neuberechnung, der Rest wird für alle kleiner, kein Geldfluss. Beispiel: 2.400 €, 3 Leute je 800 € → 4 Leute je 600 €.",
        "Nach dem Start-Check · Der Neue zahlt seinen Anteil für die Resttage, die anderen bekommen automatisch eine Teil-Erstattung.",
        "Rücktritt · Nach 48 h verfällt die Anzahlung und senkt den Anteil der anderen.",
        "Host sagt ab · Alles zurück.",
      ],
    },
  },
  blocks: {
    title: "Stripe-Bausteine",
    text: { block: "Baustein", what: "Wofür", state: "Stand", motto: "Sensible Eingaben = Stripe-Baustein im Simpulo-Design. Alle Anzeigen = eigene Simpulo-Oberfläche." },
    lists: {
      rows: [
        "Payments (Payment Element) · Anzahlung, Rest, Apple Pay · Mock",
        "Gespeicherte Zahlungsmittel · Rest automatisch · Mock",
        "Connect · Host-Konten, Pool, Auszahlungen · Mock",
        "Eingebettete Bausteine · Onboarding, Konto, Hinweise in Simpulo, keine Weiterleitung · Mock (Slots)",
        "Identity · Verified · Mock",
        "Radar · Betrug · später",
        "Webhooks · Stripe meldet Zahlungen zurück · später",
        "Tax · Umsatzsteuer auf Simpulo-Gebühr · später",
      ],
    },
  },
  status: {
    title: "Stand & offene Fragen",
    text: { file: "Prompt-Ablage: docs/later/stripe-echt.md", simulator: "Money simulator", questions: "Offene Fragen" },
    lists: {
      roadmap: ["Mock fertig", "Firebase", "Stripe Testmodus", "Stripe live"],
      questions: [
        "Stripe-Support · Marktplatz für geteilte Unterkünfte erlaubt?",
        "Stripe-Support · Geld im Host-Konto bis nach Einzug halten – wie lange?",
        "Stripe-Support · Hosts in Thailand/Indonesien möglich?",
        "Stripe-Support · Ausweis aus Identity für Connect wiederverwenden?",
        "Anwalt · Rücktrittsregeln, verfallende Anzahlung",
        "Anwalt · Airbnb-/Booking-Bedingungen",
        "Anwalt · Datenschutz Selfie",
        "Anwalt · DAC7-Meldepflicht",
        "Steuerberater · Gästegeld als durchlaufender Posten",
        "Steuerberater · Umsatzsteuer auf 10 %",
        "Steuerberater · Meldepflichten",
      ],
    },
  },
};

/** How many roadmap steps are done (the first: "Mock fertig"). */
export const PAYMENT_FLOW_DONE_STEPS = 1;
