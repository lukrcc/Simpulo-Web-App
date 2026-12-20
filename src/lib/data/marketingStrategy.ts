// Admin › Marketing › Strategie (CLAUDE.md "Marketing › Strategie"): the marketing strategy as static data – read only, change it here.
// German like the rest of the admin (an exception to "texts in admin.de.ts", as config/admin/marketing-plan.ts – asked for explicitly).
// No invented numbers: the key figures stay "—" until real data is connected.

export type StrategyRow = { label: string; text: string; /** A link under the text (an admin page) */ link?: { href: string; label: string } };
export type StrategyCard = { id: string; title: string; kicker?: string; rows: StrategyRow[]; note?: string };

/** The overview at the top: Fundament → three motors → "Manuell (Start)" as the base. */
export const STRATEGY_OVERVIEW = {
  foundation: { title: "Fundament", text: "Nomaden, 1–3 Monate, in Hubs" },
  motors: [
    { id: "social", title: "Social", text: "Creator-Programm" },
    { id: "seo", title: "SEO", text: "Stadt × Monat × Thema" },
    { id: "product", title: "Produkt", text: "Nutzer bringen Nutzer" },
  ],
  base: { title: "Manuell (Start)", text: "Gruppen, Treffen, von Hand verkuppeln" },
} as const;

export const STRATEGY_CARDS: readonly StrategyCard[] = [
  {
    id: "foundation",
    title: "Fundament",
    rows: [
      { label: "Aktiv vermarktet", text: "Nomaden, 1–3 Monate, in Hubs." },
      { label: "Läuft mit", text: "Freunde (auch gemischt mit Fremden), jede Dauer, überall." },
      { label: "Später", text: "Kurztrips nur mit Fremden." },
      { label: "Fokus-Städte", text: "Bangkok, Chiang Mai, Bali (Canggu, Ubud)." },
      { label: "Breite", text: "Lisbon, Medellín, Mexico City, Da Nang, Koh Phangan, Tbilisi, Cape Town." },
    ],
    note: "Chiang Mai Feb–Apr Rauchsaison.",
  },
  {
    id: "softLaunch",
    title: "Geschlossene Beta + Launch",
    rows: [
      { label: "Kein Soft Launch", text: "Kein Soft Launch vor fertiger iOS-App (Plan B): im Juli eine geschlossene Beta mit 20–30 Personen, der Launch ca. August auf allen Plattformen." },
      { label: "Start", text: "Seite geht zum Launch gefüllt online mit ca. 100 Suggested Houses (~60 Hubs, ~40 breit, 1–3 Monate)." },
      { label: "Übergang", text: "Suggested werden nach und nach durch echte Houses ersetzt, kein großer Launch-Tag." },
      { label: "Landingpage", text: "Jeder Suggested House ist Landingpage für Videos und Posts." },
    ],
  },
  {
    id: "manual",
    title: "Manuell (Start)",
    rows: [
      { label: "Online-Gruppen", text: "Facebook, Reddit, Telegram: 2–3 Posts/Woche mit Link zu einem Suggested House." },
      { label: "Treffen vor Ort", text: "Wöchentlich, ab Bangkok." },
      { label: "Von Hand verkuppeln", text: "Im Admin: 1 Std./Woche." },
      { label: "Eigenes Netzwerk", text: "Freunde und Bekannte zuerst." },
      { label: "Creator finden", text: "40–60 anschreiben → 15–20 aktiv." },
      { label: "Erste Houses", text: "Selbst hosten oder mit bekannten Hosts." },
    ],
  },
  {
    id: "social",
    title: "Social Media & Creator-Programm",
    kicker: "Motor 1",
    rows: [
      { label: "Creator", text: "Verteiler – Provision über eigenen Link, hostet nicht." },
      { label: "Simpulo-Konto", text: "Sammelpunkt für Creator-Videos." },
      { label: "Founder-Konto", text: "Persönlich." },
      { label: "Passend", text: "Nomaden/Remote-Work-Lifestyle (beste), Slow Travel, Aktivität vor Ort (Surfen, Muay Thai), Gruppenreisen." },
      { label: "Nicht", text: "Luxus-Reisen, Fitness ohne Reisebezug." },
      { label: "Link-Regeln", text: "60 Tage ab Klick, Provision auf alle Buchungen der Person in den ersten 12 Monaten, Freunde zählen mit." },
      { label: "Formate", text: "„Day in my life in [Stadt]“ · „Things I wish I knew before moving to [Ort] alone“ · „Looking for 3 people for March in [Stadt]“ (beste)." },
      { label: "Technik", text: "Instagram + YouTube als Collab-Beitrag, TikTok per Datei. Werbung kennzeichnen, Nutzungsrechte in Creator-Bedingungen, Musik nur aus kommerzieller Bibliothek, keine Clips aus fremden Videos." },
      { label: "Annahme", text: "1 Mikro-Creator ≈ 15–20 Pläne/Monat → 15–20 Creator ≈ 200–300 Pläne ≈ 15 volle Houses/Monat." },
    ],
  },
  {
    id: "channels",
    title: "Kanäle & Konten",
    rows: [
      { label: "Prinzip", text: "Marke sammelt, Founder erzählt, Creator verbreiten. Founder-Produktvideos als Collab zwischen Founder-Account und @simpulo – einmal posten, auf beiden Profilen sichtbar." },
      { label: "@simpulo · Feed", text: "Creator (Collabs + Reposts, Hauptteil) · Produkt (Founder erklärt Simpulo ruhig wie eine Präsentation, gerne mit Humor, plus Bildschirmaufnahmen, 1×/Woche) · Einladung („Suggested House of the week“ mit Link, 1×/Woche)." },
      { label: "@simpulo · Stories", text: "Neue Houses, Umfragen, Hinter-den-Kulissen, Reposts von Erwähnungen." },
      { label: "@simpulo · Highlights", text: "How it works · Find my people · Open a House · Your money is safe · Creators · News · FAQ." },
      { label: "@simpulo · Bio", text: "Ein Satz + Link + „Founder @…“." },
      { label: "Founder · Inhalt", text: "Authentisch: Fotos von unterwegs, Laptop-Momente, Orte. Kein aufwendiger Videoschnitt am Anfang. Ab und zu in die Kamera sprechen (Warum Simpulo, Wochen-Update)." },
      { label: "Founder · Highlights", text: "Building Simpulo · Bangkok · Bali · Setup." },
      { label: "Founder · Bio", text: "„Building @simpulo“." },
      { label: "Founder · Rolle", text: "Türöffner beim Anschreiben von Creatorn und Vermietern." },
      { label: "Kontakte", text: "Instagram und WhatsApp sind Kanäle, die Kontaktliste im Admin ist das Gedächtnis (siehe Seite „Kontakte“).", link: { href: "/admin/contacts", label: "Zu den Kontakten →" } },
    ],
  },
  {
    id: "seo",
    title: "SEO",
    kicker: "Motor 2",
    rows: [
      { label: "Inhalt", text: "Automatisch erzeugte Seiten Stadt × Monat × Thema + Seiten für Vermieter." },
      { label: "Technik", text: "Schnell, mobil perfekt, saubere Titel/Beschreibungen, gute Teilen-Vorschau." },
      { label: "Vertrauen", text: "Verlinkungen von Blogs, Guides, Creatorn." },
      { label: "Kosten", text: "Am Anfang 0 € (Google Search Console)." },
      { label: "Wirkung", text: "Nach 3–6 Monaten – daher ab Tag eins." },
    ],
  },
  {
    id: "product",
    title: "Produkt (Nutzer bringen Nutzer)",
    kicker: "Motor 3",
    rows: [
      { label: "Bausteine", text: "Einladen nach dem Beitritt, Teilen-Links mit Vorschau, Do it again, gespeicherte Pläne mit automatischer Benachrichtigung, Nutzer-Empfehlung (beide sparen Gebühr)." },
    ],
    note: "Muss perfekt sein, besonders mobil.",
  },
  {
    id: "phases",
    title: "Phasen",
    rows: [
      { label: "Wachstum", text: "Kleine Creator mit hoher Provision, viel von Hand." },
      { label: "Optimieren", text: "Neue Creator 30 %, mittlere mit Provision + Pauschale." },
      { label: "Skalieren", text: "Große Creator über bezahlte Kampagnen." },
    ],
    note: "Übergang: wenn Houses regelmäßig von selbst entstehen.",
  },
];

/** Motor 1's conditions: phase × creator size. */
export const CREATOR_TERMS = {
  columns: ["Phase", "Creator", "Konditionen"],
  rows: [
    ["Wachstum", "klein (2k–20k)", "50 % der Gebühr für 6 Monate + Gebühr fürs eigene House erlassen + Repost"],
    ["Optimieren", "neue Creator", "30 %"],
    ["Optimieren", "mittel (20k–100k)", "Provision + Pauschale"],
    ["Skalieren", "groß", "Bezahlte Kampagnen"],
  ],
} as const;

/** The key figures – "—" until real data is connected (no invented numbers). */
export const STRATEGY_FIGURES: readonly { label: string; value: string }[] = [
  { label: "Gespeicherte Pläne/Woche", value: "—" },
  { label: "Houses, die zustande kommen", value: "—" },
  { label: "Pläne pro Creator-Link", value: "—" },
  { label: "Besucher über Google", value: "—" },
  { label: "Anteil Nutzer über andere Nutzer", value: "—" },
  { label: "Anteil Houses über Places", value: "—" },
];
