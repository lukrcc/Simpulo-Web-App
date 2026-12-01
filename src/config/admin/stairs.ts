// Admin › Marketing › Treppe (CLAUDE.md "Marketing › Treppe"): the 10-step plan – each step: what to do, what is measured (and where it comes
// from), when to go on (a threshold, editable), a lesson, the admin page that does it. Start values here (German admin content, like
// config/admin/foundation.ts); edits per step in AdminData.stairs (Firestore marketingStairs/{no}). The actual values: lib/stairs.ts.

/** How a step's actual value is measured – lib/stairs.ts reads the data for it; "manual" is a tick. */
export type StairMeasure = "profileChecks" | "foundingHosts" | "housesReady" | "wave1Full" | "fillRate" | "fullPerMonth" | "manual" | "repeatRate";

export interface StairDef {
  no: number;
  name: string;
  doing: string;
  metric: { name: string; source: string };
  measure: StairMeasure;
  /** The threshold to go on (a count or a percent – `unit`); manual steps: none */
  threshold: number | null;
  unit: "count" | "percent" | null;
  /** How the condition reads */
  next: string;
  lesson?: string;
  href: string;
}

export const STAIRS: readonly StairDef[] = [
  { no: 1, name: "Fundament", doing: "Positionierung, Simpulo-Account mit 3 angepinnten Videos, privates Profil, Handles", metric: { name: "Checkliste Kanäle", source: "Marketing › Kanäle" }, measure: "profileChecks", threshold: 5, unit: "count", next: "alles erledigt", href: "/admin/marketing?topic=channels" },
  { no: 2, name: "Von Hand", doing: "20 DMs am Tag, Calls, Hosts erstellen ihr House selbst, Empfehlungsfrage", metric: { name: "Founding Hosts", source: "Marketing › Akquise" }, measure: "foundingHosts", threshold: 20, unit: "count", next: "20 Founding Hosts", href: "/admin/marketing?topic=foundingHosts" },
  { no: 3, name: "Vor Ort", doing: "Events in Bangkok, Coworkings und Colivings auf Bali, Founding-Host-Dinner", metric: { name: "Founding Hosts", source: "Marketing › Akquise" }, measure: "foundingHosts", threshold: 50, unit: "count", next: "50 Founding Hosts", lesson: "Couchsurfing, Tinder: erst Dichte vor Ort, dann Reichweite.", href: "/admin/launch?topic=events" },
  { no: 4, name: "Jedes House sieht gut aus", doing: "Hilfe bei Titel, Cover und Beschreibung", metric: { name: "Houses mit gutem Cover", source: "Houses (Cover, 3+ Fotos, Beschreibung)" }, measure: "housesReady", threshold: 60, unit: "count", next: "60 Houses fertig", lesson: "Airbnb: die Fotos am Anfang selbst gemacht.", href: "/admin/houses" },
  { no: 5, name: "Launch-Tag", doing: "Alle posten, Einzüge in 3 Wellen", metric: { name: "Volle Houses in Welle 1", source: "Launch › Fahrplan" }, measure: "wave1Full", threshold: 20, unit: "count", next: "Welle 1 gefüllt", href: "/admin/launch?topic=phase" },
  { no: 6, name: "Teilen & Empfehlen", doing: "Share-Kit, Auto-Video, Gutschriften", metric: { name: "Füllrate", source: "Geld › Rechner (echte Werte)" }, measure: "fillRate", threshold: 25, unit: "percent", next: "Füllrate ≥ 25 %", href: "/admin/growth?topic=origin" },
  { no: 7, name: "Content-Maschine", doing: "Freelancer, „Alone vs. crew“, House der Woche, UGC", metric: { name: "Volle Houses pro Monat", source: "Übersicht" }, measure: "fullPerMonth", threshold: 15, unit: "count", next: "15 volle Houses pro Monat", href: "/admin/marketing?topic=content" },
  { no: 8, name: "SEO & KI-Suche", doing: "Stadtseiten, FAQ, Antwort-Seiten, Erwähnungen", metric: { name: "Besuche aus Suche", source: "Wachstum › Herkunft (Gefunden)" }, measure: "manual", threshold: null, unit: null, next: "Seiten ranken (von Hand)", lesson: "Nomad List: Daten als Seiten.", href: "/admin/growth?topic=origin" },
  { no: 9, name: "Community & Hubs", doing: "Canggu now, Hub-Events, Botschafter pro Hub", metric: { name: "Wiederkehr", source: "Analyse" }, measure: "repeatRate", threshold: 20, unit: "percent", next: "≥ 20 % buchen ein zweites House", href: "/admin/topics" },
  { no: 10, name: "Partner & Werbung", doing: "Colivings als Hosts, Coworkings, Creator-Ambassadors, Werbung", metric: { name: "Kosten pro neuem Host/Gast", source: "Wachstum › Kosten pro Buchung" }, measure: "manual", threshold: null, unit: null, next: "nächster Hub (Phase 2–4)", href: "/admin/marketing?topic=partners" },
];

/** From this step on a reached step stays visible as „läuft weiter“. */
export const STAIRS_KEEP_RUNNING_FROM = 6;

/** Labels of the stair (structure + words live here, like foundation.ts). */
export const STAIR_LABELS = {
  current: "Aktuelle Stufe",
  goOnFrom: "Weiter ab",
  status: { open: "offen", running: "läuft", reached: "erreicht", keepsRunning: "erreicht · läuft weiter" },
  stillOpen: "Stufe {n} noch offen",
  sheet: { name: "Name", doing: "Was tun", metricName: "Messgröße", metricSource: "Quelle", threshold: "Weiter ab (Schwelle)", next: "Weiter-Bedingung", lesson: "Lektion", href: "Ziel-Seite", manual: "Erreicht (von Hand)", reachedAt: "Erreicht am", notYet: "noch nicht", open: "Seite öffnen", status: "Status" },
  card: { value: "Stufe {n}", goOn: "Weiter ab {threshold} ({actual})" },
  allDone: "Alle Stufen erreicht",
} as const;
