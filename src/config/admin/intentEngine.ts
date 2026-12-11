// Admin › Vision › Intent-Engine (CLAUDE.md "Vision › Intent-Engine"): how people find each other before a House exists – display only, no
// logic. German admin content (like heart.ts). Change the words here; the view (components/admin/vision/IntentEngineView.tsx) only reads them.

export const intentEngine = {
  title: "Intent-Engine",
  leitfrage: "Wie finden Menschen zueinander, bevor es ein House gibt?",
  /** 1) Two layers: the network on top (finding, free), the marketplace under it (doing, 10 %). */
  schichten: [
    { name: "Netzwerk", verb: "finden", preis: "kostenlos", teile: ["Intents", "People going your way", "Groups forming"] },
    { name: "Marktplatz", verb: "machen", preis: "10 %", teile: ["Houses", "Places", "Pool", "Buchung"] },
  ],
  /** 2) Three questions. */
  fragen: [
    { frage: "Wie komme ich rein?", antworten: ["Go somewhere", "Open a House"] },
    { frage: "Was für ein House?", antworten: ["Crew House", "Hosted House"] },
    { frage: "Wer macht was?", antworten: ["Rollen"] },
  ],
  /** 3) What an intent is – the search IS the intent ("Save"). */
  intent: [
    { feld: "Where", wert: "Stadt · Region · open" },
    { feld: "When", wert: "Monat" },
    { feld: "Dauer", wert: "z. B. 1 Monat" },
    { feld: "Vibe", wert: "Tags" },
    { feld: "Budget", wert: "Spanne" },
  ],
  intentHinweis: "Suche = Intent: „Save“ speichert sie.",
  /** 4) What the engine suggests. */
  vorschlaege: [
    { was: "Open Houses", aktion: "Join" },
    { was: "Groups forming", aktion: "I'm in · Pass" },
    { was: "People", aktion: "Hi" },
  ],
  /** 5) Weighting, strongest first. */
  gewichtung: ["Zeit-Überlappung ≥ 2 Wochen", "Ort", "Vibe", "Budget", "Alter / Sprache"],
  /** 6) From intent to House. */
  ablauf: ["3× „I'm in“", "Crew in the making", "Gruppenchat", "Shortlist", "48 h Abstimmung", "Pool", "House"],
  /** 7) Rules. */
  regeln: [
    { titel: "Verfall", text: "Gruppe verfällt nach 7 Tagen ohne 3 Zusagen." },
    { titel: "Privacy", text: "Andere sehen nur Monat + Stadt." },
    { titel: "Nur verifiziert", text: "Nur verifizierte Nutzer sehen und werden gesehen." },
    { titel: "Schalter", text: "„Show me to others“ – jederzeit aus." },
  ],
  /** 8) How it starts. */
  start: { titel: "Am Anfang: Concierge", text: "Der Admin matcht von Hand. Automatisches Matching kommt später im Backend." },
  /** The card: three short lines. */
  karte: [
    { label: "Schichten", value: "Netzwerk über Marktplatz" },
    { label: "Ab", value: "3× „I'm in“ → Crew" },
    { label: "Start", value: "Concierge (manuell)" },
  ],
} as const;
