// Admin › Analyse › Hosts (CLAUDE.md "Analyse › Hosts"): Crew-House-Host und Hosted-House-Host gegenübergestellt – Profil, Kennzahlen
// (Annahme gegen Echt), warum Simpulo statt eigener Webseite, wo wir sie finden, die zwei Motoren. Deutsche Admin-Inhalte wie
// config/admin/foundation.ts (Ausnahme von „Admin-Texte nur in admin.de.ts“ – Inhalte, die im Admin bearbeitet werden); Startwerte, die
// Änderungen stehen in AdminData.hostTypes (lib/admin/hostTypes.ts liest beides).

export type HostKind = "crew" | "hosted";
export const HOST_KINDS: readonly HostKind[] = ["crew", "hosted"];

/** Karte 1 + 2 · Profil: dieselben Zeilen für beide Arten. */
export const PROFILE_ROWS = ["motivation", "earns", "reach", "fillsVia", "trust", "housesPerYear", "needs", "risk"] as const;
export type ProfileRow = (typeof PROFILE_ROWS)[number];

export const PROFILE_LABELS: Record<ProfileRow, string> = {
  motivation: "Motivation",
  earns: "Verdient",
  reach: "Reichweite",
  fillsVia: "Füllt über",
  trust: "Vertrauen",
  housesPerYear: "Houses pro Jahr",
  needs: "Braucht von Simpulo",
  risk: "Größte Gefahr",
};

export const PROFILES: Record<HostKind, Record<ProfileRow, string>> = {
  crew: {
    motivation: "„Ich will nicht allein wohnen“",
    earns: "nichts",
    reach: "privat, 200–1.000 Follower",
    fillsVia: "Freunde, Story, WhatsApp",
    trust: "hoch, wenige Leute",
    housesPerYear: "1–3",
    needs: "einfach, schnell, sicher, Fremde über Explore",
    risk: "gibt auf, wenn nichts passiert",
  },
  hosted: {
    motivation: "„Ich biete etwas an“",
    earns: "Host fee",
    reach: "öffentlich, Community",
    fillsVia: "Follower, Link in Bio, Newsletter",
    trust: "mittel, viele Leute",
    housesPerYear: "4–12",
    needs: "Geldfluss, Verwaltung, Profi-Auftritt",
    risk: "wechselt zur eigenen Webseite",
  },
};

export const KIND_LABELS: Record<HostKind, string> = { crew: "Crew-House-Host", hosted: "Hosted-House-Host" };

/** Karte 3 + 4 · Kennzahlen: je Art sechs, mit der Annahme (im Admin einstellbar) und der Einheit. */
export type MetricUnit = "percent" | "days" | "eur" | "count";
export interface HostMetricDef {
  key: string;
  kind: HostKind;
  label: string;
  unit: MetricUnit;
  /** Die Annahme (Startwert); Prozent als 0–1 */
  assumed: number;
  /** Ein festes Ziel (nur Anzeige im Label), z. B. ≥ 30 % */
  goal?: string;
}

export const HOST_METRICS: readonly HostMetricDef[] = [
  { key: "crewShare", kind: "crew", label: "Anteil Crew-Houses", unit: "percent", assumed: 0.8 },
  { key: "firstRequest", kind: "crew", label: "Zeit bis erste Anfrage", unit: "days", assumed: 3 },
  { key: "crewFill", kind: "crew", label: "Füllrate", unit: "percent", assumed: 0.75 },
  { key: "strangers", kind: "crew", label: "Fremde über Explore", unit: "percent", assumed: 0.3, goal: "Ziel ≥ 30 %" },
  { key: "guestToHost", kind: "crew", label: "Gast → Host", unit: "percent", assumed: 0.15 },
  { key: "abandoned", kind: "crew", label: "Aufgabe ohne Einzug", unit: "percent", assumed: 0.1 },
  { key: "hostedShare", kind: "hosted", label: "Anteil Hosted-Houses", unit: "percent", assumed: 0.2 },
  { key: "hostFee", kind: "hosted", label: "Ø Host fee pro Person", unit: "eur", assumed: 200 },
  { key: "hostedFill", kind: "hosted", label: "Füllrate", unit: "percent", assumed: 0.85 },
  { key: "hostLink", kind: "hosted", label: "Über Host-Link (Rest Explore)", unit: "percent", assumed: 0.6 },
  { key: "secondHouse", kind: "hosted", label: "Zweites House bei Simpulo", unit: "percent", assumed: 0.8 },
  { key: "housesPerYear", kind: "hosted", label: "Ø Houses pro Host und Jahr", unit: "count", assumed: 6 },
];

/** Bestätigt, solange Echt höchstens so weit (relativ) von der Annahme abweicht. */
export const HOST_METRIC_TOLERANCE = 0.2;

/** Karte 5 · Warum Simpulo statt eigener Webseite. */
export const WEBSITE_ROWS: readonly { task: string; website: string; simpulo: string }[] = [
  { task: "Seite + Buchung", website: "selbst bauen, Plugin, Pflege", simpulo: "House-Seite und Anfrage in 3 Minuten" },
  { task: "Geld pro Person einsammeln", website: "jedem hinterherlaufen", simpulo: "jeder zahlt seinen Anteil selbst" },
  { task: "Preis neu rechnen bei Absprung", website: "von Hand, Nachrichten an alle", simpulo: "automatisch, Gutschrift für die anderen" },
  { task: "Rücktritt / Erstattung", website: "eigene Regeln, eigener Ärger", simpulo: "feste Regeln, Erstattung über Stripe" },
  { task: "Gruppen-Chat + Plan", website: "WhatsApp-Gruppe nebenher", simpulo: "House-Chat, Plan, Bogen in einem" },
  { task: "Vertrauen bei Fremden", website: "keins außer den Followern", simpulo: "Profile, Verified, Lived with, sichere Zahlung" },
  { task: "Neue Leute außerhalb der Follower", website: "nur die eigene Reichweite", simpulo: "Explore, Suche, Benachrichtigungen" },
];

/** Die These unter der Tabelle und ihre Messung. */
export const WEBSITE_THESIS = { share: 0.8, minHosts: 10, windowDays: 182 };

/** Karte 6 · Wo wir sie finden: Pools mit Rang (1–5) je Art. */
export const POOLS = ["guestsBecomeHosts", "social", "onSite", "alreadySearching", "providers", "communityOwners", "tellMe", "localsWithHouse"] as const;
export type HostPool = (typeof POOLS)[number];

export const POOL_LABELS: Record<HostPool, string> = {
  guestsBecomeHosts: "Gäste werden Hosts",
  social: "Social Media",
  onSite: "Vor Ort",
  alreadySearching: "Leute, die schon suchen",
  providers: "Anbieter mit Kunden (Surfschulen, Yoga, Coaches, Guides)",
  communityOwners: "Community-Besitzer (Newsletter, Discord, Podcasts)",
  tellMe: "„Tell me when one opens“",
  localsWithHouse: "Locals mit Haus",
};

export const POOL_RANKS: Record<HostPool, Record<HostKind, number>> = {
  guestsBecomeHosts: { crew: 5, hosted: 2 },
  social: { crew: 3, hosted: 4 },
  onSite: { crew: 4, hosted: 3 },
  alreadySearching: { crew: 4, hosted: 1 },
  providers: { crew: 1, hosted: 5 },
  communityOwners: { crew: 1, hosted: 5 },
  tellMe: { crew: 3, hosted: 1 },
  localsWithHouse: { crew: 3, hosted: 2 },
};
