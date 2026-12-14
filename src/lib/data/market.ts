// Admin › Markt: the market sizing as plain data – the page (components/admin/AdminMarket.tsx) only renders it. German like every admin
// content file of this kind (lib/data/marketingStrategy.ts). Every number that's an assumption carries `assumption: true` (label „Annahme“),
// every number with a source carries `source` (label „Quelle“ + the text).

export type Basis = { assumption: true; source?: never } | { source: string; assumption?: never } | { assumption?: never; source?: never };

export const MARKET_LABELS = {
  assumption: "Annahme",
  source: "Quelle",
} as const;

/** The one source of the regions and cities. */
export const NOMAD_SOURCE = "Nomads.com-Schätzungen via Mappr, Juni 2026, gleichzeitige Remote-Worker, saisonal schwankend";

/* Card 1 – the market staircase, broad to narrow. */
export const STAIRS = {
  title: "Markt-Treppe",
  steps: [
    { id: "total", label: "Gesamtmarkt", value: "~30 Mio.", text: "ortsunabhängig + reisend (Oberbegriff)", basis: { assumption: true } },
    { id: "target", label: "Zielgruppe", value: "~3 Mio.", text: "bleiben 1+ Monat und würden teilen (~35 % × ~30 %)", basis: { assumption: true } },
    { id: "year1", label: "Ziel Jahr 1", value: "30.000", text: "Menschen in Houses", basis: {} },
    {
      id: "long",
      label: "Langfristig",
      value: "Anteil der 3 Mio.",
      text: "Jahr 1–2 klein · Jahr 3–5 ~5–10 % · Nische gewonnen 20 %+",
      basis: { assumption: true },
    },
  ] satisfies { id: string; label: string; value: string; text: string; basis: Basis }[],
};

/* Card 2 – the year-1 goal broken down. */
export const GOAL_BREAKDOWN = {
  title: "Ziel Jahr 1 heruntergebrochen",
  formula: { people: "30.000 Menschen", perHouse: "4 pro House", houses: "7.500 Houses/Jahr", basis: { assumption: true } as Basis },
  rates: [
    { label: "pro Monat", value: "Ø 625 Houses" },
    { label: "pro Woche", value: "~144 Houses" },
    { label: "pro Tag", value: "~21 Houses" },
  ],
  note: "Wachstum ist nicht gleichmäßig – das ist der Mittelwert.",
};

/* Card 3 – scenarios. */
export const SCENARIOS = {
  title: "Szenarien",
  columns: ["Szenario", "Anteil vom Ziel", "Houses/Monat", "Personen/Monat", "Umsatz/Monat", "Umsatz/Jahr"],
  rows: [
    { name: "Ziel", share: 1, houses: "625", people: "2.500", month: "75.000 €", year: "900.000 €" },
    { name: "Gut", share: 0.5, houses: "312", people: "1.250", month: "37.500 €", year: "450.000 €" },
    { name: "Realistisch", share: 0.25, houses: "156", people: "625", month: "18.750 €", year: "225.000 €" },
    { name: "Vorsichtig", share: 0.1, houses: "62", people: "250", month: "7.500 €", year: "90.000 €" },
  ],
  assumptions: { text: "30 € pro Person (10 % von 300 € Miete), 4 Personen pro House.", basis: { assumption: true } as Basis },
  rule: "Ausgaben und Lebensentscheidungen nach ‚Vorsichtig‘ planen.",
  openTitle: "Offene Punkte",
  open: [
    "Fee pro Monat oder pro Buchung?",
    "Host zahlt keine Fee (nur 3 von 4 zahlen)",
    "Stripe-Gebühren auf die Miete",
    "Creator-Provision 50 %",
    "Umsatz ≠ Gewinn",
  ],
};

/* Card 4 – rent sensitivity. */
export const RENT_SENSITIVITY = {
  title: "Miet-Sensitivität",
  columns: ["Miete/Person", "Fee 10 %", "Umsatz/Monat bei 2.500 Personen", "Umsatz/Jahr"],
  rows: [
    { rent: "300 €", fee: "30 €", month: "75.000 €", year: "900.000 €" },
    { rent: "500 €", fee: "50 €", month: "125.000 €", year: "1,5 Mio. €" },
    { rent: "800 €", fee: "80 €", month: "200.000 €", year: "2,4 Mio. €" },
  ],
  basis: { assumption: true } as Basis,
};

/* Card 5 – regions (share of the top-20 hubs). */
export type Fit = "hoch" | "mittel" | "niedrig" | "beobachten";
export const REGIONS = {
  title: "Regionen",
  subtitle: "Anteil an den Top-20-Hubs",
  rows: [
    { name: "Südostasien", share: 31, people: "~68.000", fit: "hoch", fitText: "hoch" },
    { name: "Europa", share: 31, people: "~68.000", fit: "mittel", fitText: "gemischt – Großstädte eher fest ansässig, Lissabon/Barcelona/Tiflis/Bansko passen" },
    { name: "Lateinamerika", share: 17, people: "~37.000", fit: "hoch", fitText: "hoch, wachsend" },
    { name: "Nordamerika", share: 13, people: "~28.000", fit: "niedrig", fitText: "niedrig – teuer, eher fest ansässig" },
    { name: "Rest", share: 9, people: "~21.000", fit: null, fitText: null },
    { name: "Afrika", share: null, people: "nicht in Top 20", fit: "beobachten", fitText: "beobachten (Kapstadt)" },
  ] satisfies { name: string; share: number | null; people: string; fit: Fit | null; fitText: string | null }[],
  fitLabel: "Simpulo-Passung",
  basis: { source: NOMAD_SOURCE } as Basis,
};

/* Card 6 – cities by region. */
export const CITIES = {
  title: "Städte nach Region",
  columns: ["Stadt", "Land", "gleichzeitig (geschätzt)", "Simpulo-Passung"],
  sortLabels: { region: "Nach Region", count: "Nach Anzahl" },
  groups: [
    {
      region: "Südostasien",
      cities: [
        { city: "Bangkok", country: "Thailand", count: 24103, fit: "hoch" },
        { city: "Chiang Mai", country: "Thailand", count: 20130, fit: "hoch" },
        { city: "Canggu (Bali)", country: "Indonesien", count: 15880, fit: "hoch" },
        { city: "Da Nang", country: "Vietnam", count: 7929, fit: "hoch" },
      ],
    },
    {
      region: "Lateinamerika",
      cities: [
        { city: "Mexiko-Stadt", country: "Mexiko", count: 12829, fit: "hoch" },
        { city: "Buenos Aires", country: "Argentinien", count: 12486, fit: "hoch" },
        { city: "Medellín", country: "Kolumbien", count: 11400, fit: "hoch" },
      ],
    },
    {
      region: "Europa",
      cities: [
        { city: "London", country: "Vereinigtes Königreich", count: 14250, fit: "niedrig" },
        { city: "Lissabon", country: "Portugal", count: 12632, fit: "hoch" },
        { city: "Barcelona", country: "Spanien", count: 11973, fit: "mittel" },
        { city: "Berlin", country: "Deutschland", count: 9850, fit: "niedrig" },
        { city: "Paris", country: "Frankreich", count: 8786, fit: "niedrig" },
        { city: "Tiflis", country: "Georgien", count: 6660, fit: "mittel" },
        { city: "Bansko", country: "Bulgarien", count: 4200, fit: "mittel" },
      ],
    },
    {
      region: "Nordamerika",
      cities: [
        { city: "New York", country: "USA", count: 12200, fit: "niedrig" },
        { city: "San Francisco", country: "USA", count: 11088, fit: "niedrig" },
        { city: "Toronto", country: "Kanada", count: 5035, fit: "niedrig" },
      ],
    },
    {
      region: "Rest",
      cities: [
        { city: "Dubai", country: "VAE", count: 9955, fit: "mittel" },
        { city: "Tokio", country: "Japan", count: 6600, fit: "niedrig" },
        { city: "Seoul", country: "Südkorea", count: 4530, fit: "niedrig" },
      ],
    },
    {
      region: "Afrika",
      cities: [{ city: "Kapstadt", country: "Südafrika", count: null, fit: "beobachten", note: "wachsend, beobachten" }],
    },
  ] satisfies { region: string; cities: { city: string; country: string; count: number | null; fit: Fit; note?: string }[] }[],
  note: "Simpulo startet global; der Markt bündelt sich selbst in ~20 Städten. Suggested Houses und Content auf die Städte mit Passung ‚hoch‘ legen.",
  basis: { source: NOMAD_SOURCE } as Basis,
};
