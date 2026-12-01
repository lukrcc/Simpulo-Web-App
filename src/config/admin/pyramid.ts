// Admin › Vision › Pyramide (CLAUDE.md "Vision › Pyramide"): the six levels of Simpulo's offer, from the foundation up, each with its
// definition – Was · Wer · Dauer · Host · Rolle · Status · Kennzahl · Beispiele. German admin content (like config/admin/foundation.ts);
// edits per level in AdminData.pyramid (Firestore visionPyramid/{id}). The share of Houses and the measure's value come from the data
// (lib/admin/metrics.ts pyramidShares, components/admin/vision/Pyramid.tsx).

export type PyramidStatus = "active" | "planned" | "later";
export type PyramidLevelId = "foundation" | "lifestyles" | "hosted" | "formats" | "groups" | "places";

export interface PyramidLevel {
  id: PyramidLevelId;
  no: number;
  /** „Fundament“ – the block shows „1 · Fundament“ */
  name: string;
  /** „Crew Houses“ – the block's second line */
  subtitle: string;
  what: string;
  who: string;
  duration: string;
  host: string;
  role: string;
  status: PyramidStatus;
  /** A note to the status („sobald bestätigt“, „Freigabe nach Angebot“) */
  statusNote: string;
  metric: string;
  examples: string;
}

export const PYRAMID_FIELDS = ["name", "subtitle", "what", "who", "duration", "host", "role", "statusNote", "metric", "examples"] as const;
export type PyramidField = (typeof PYRAMID_FIELDS)[number];

export const PYRAMID: readonly PyramidLevel[] = [
  { id: "foundation", no: 1, name: "Fundament", subtitle: "Crew Houses", what: "Gemeinsames Zuhause, eigenes Zimmer für jeden, der Rest geteilt", who: "Remote-Worker und Nomaden 25–40", duration: "Einheit 1 Monat, mindestens 3 Wochen", host: "verdient nichts, organisiert nur", role: "Motor: Masse, Häufigkeit, Wiederkehr", status: "active", statusNote: "", metric: "Volle Houses/Monat, Füllrate", examples: "Villa in Canggu, 4 Leute, 1 Monat · 5 Creator leben zusammen und drehen Content · Surfer teilen Villa Uluwatu" },
  { id: "lifestyles", no: 2, name: "Lebensstile", subtitle: "Matching", what: "Focus · Active · Social · Build · Calm + bis zu 3 Tags", who: "alle Houses", duration: "–", host: "wählt beim Öffnen", role: "wer passt zu wem, Aufhänger fürs Marketing, kein eigener Markt", status: "planned", statusNote: "Aktiv, sobald bestätigt", metric: "Füllrate je Lebensstil", examples: "Build + Tag Krypto, Active + Tag Surf" },
  { id: "hosted", no: 3, name: "Hosted Houses", subtitle: "Zündung", what: "Host bietet eine bezahlte Leistung (Kurse, Coaching, Programm, Zeit mit dem Creator)", who: "Profi-Hosts, Creator und Community", duration: "1–4 Wochen", host: "verdient (Host Fee)", role: "kleiner Anteil, bringt Publikum und Marke", status: "planned", statusNote: "", metric: "Gäste pro Hosted House", examples: "Surflehrer mit täglichen Kursen · Yoga-House Ubud · Creator-House, in dem die Community für die Zeit mit dem Creator zahlt" },
  { id: "formats", no: 4, name: "Zeitformate", subtitle: "Short Trips · Saison", what: "Gleiches Prinzip, kürzer oder saisonal", who: "Expats in Hubs, Crews aus dem Fundament", duration: "Wochenende bis 2 Wochen", host: "Crew oder Hosted", role: "mehr Nutzung pro Person", status: "planned", statusNote: "Freigabe nach Angebot", metric: "Short Trips pro Hub", examples: "Wochenende Nusa Penida, Ski-House Zillertal" },
  { id: "groups", no: 5, name: "Neue Gruppen", subtitle: "außerhalb der Nomaden-Welt", what: "Gruppen außerhalb der Nomaden-Welt", who: "Freunde, Studenten, 60+, Familien, Firmen", duration: "Wochenende bis Monate", host: "meist Organisierer", role: "größter Markt nach Menschen, aber seltener", status: "later", statusNote: "", metric: "Anteil Houses außerhalb Fundament", examples: "Studenten-WG 3 Monate, Überwintern 60+" },
  { id: "places", no: 6, name: "Simpulo Places", subtitle: "eigene Häuser", what: "Eigene Häuser mit Gym, Pool, Arbeitsplätzen; Hub-Services", who: "alle Ebenen", duration: "flexibel", host: "Simpulo selbst", role: "Krönung, erst wenn der Marktplatz trägt", status: "later", statusNote: "", metric: "Auslastung eigener Orte", examples: "Simpulo Canggu mit 12 Zimmern" },
];

/** The blocks' widths from the bottom (percent). */
export const PYRAMID_WIDTHS = [100, 82, 68, 56, 44, 32] as const;
export const PYRAMID_STATUSES: readonly PyramidStatus[] = ["active", "planned", "later"];

/** Lifestyles from the themes (the matching level): Focus · Active · Social · Build · Calm. */
export const LIFESTYLE_OF_THEME: Readonly<Record<string, string>> = {
  "remote-work": "Focus",
  fitness: "Active",
  "surf-water": "Active",
  adventure: "Active",
  social: "Social",
  party: "Social",
  founder: "Build",
  creator: "Build",
  wellness: "Calm",
};

export const PYRAMID_LABELS = {
  title: "Pyramide",
  hint: "Themen sind Matching und Aufhänger, kein eigener Markt.",
  hint2: "Crew oder Hosted entscheidet nur: Verdient der Host etwas? Das Thema ist immer ein Tag.",
  definition: "Definition",
  edit: "Bearbeiten",
  rows: { what: "Was", who: "Wer", duration: "Dauer", host: "Host", role: "Rolle", status: "Status", metric: "Kennzahl", examples: "Beispiele", share: "Anteil Houses" },
  fields: { name: "Name", subtitle: "Untertitel", what: "Was", who: "Wer", duration: "Dauer", host: "Host", role: "Rolle", statusNote: "Zusatz zum Status", metric: "Kennzahl", examples: "Beispiele", status: "Status" },
  status: { active: "Aktiv", planned: "Geplant", later: "Später" },
  values: {
    foundation: "{full} volle Houses letzter Monat · Füllrate {fill}",
    lifestyles: "Ø {avg} · beste: {best}",
    hosted: "{guests} Gäste pro Hosted House",
    formats: "{count} Short Trips in {hubs} Hubs",
    groups: "{share} außerhalb Fundament",
    places: "noch keine eigenen Orte",
  },
  none: "–",
  card: { activeLevels: "aktive Ebenen", activeValue: "{n} von 6", foundationShare: "Anteil Fundament" },
} as const;
