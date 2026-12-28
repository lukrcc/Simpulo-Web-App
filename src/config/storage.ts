// Everything Simpulo stores on a device – the one list (CLAUDE.md "Speicherung und Tracker"). Only what's needed to make Simpulo work; no
// analytics, no advertising, no identifiers for tracking – so no cookie banner. A new entry needs a decision by Lukas first: anything not
// needed makes a consent banner necessary.
//   necessary – needed for a function the person uses or a choice they made (strictly necessary: no consent needed)
//   product   – stored in production; "mock" / "dev": only with mock data (dev, demo) or only in dev – never for real users
// content/legal/cookies.en.md lists every product entry in its table; the build check (scripts/check-legal.ts) makes sure it does.

export type StorageKind = "cookie" | "localStorage" | "sessionStorage" | "indexedDB";

export interface StorageEntry {
  /** As stored ("{id}" for a part that varies) */
  name: string;
  kind: StorageKind;
  /** Why (German, for the team – the words for users are in the cookies page) */
  purpose: string;
  necessary: boolean;
  scope: "product" | "mock" | "dev";
}

export const STORAGE: readonly StorageEntry[] = [
  // ── Cookies ──
  { name: "simpulo_theme", kind: "cookie", purpose: "Hell/Dunkel/System – damit das erste Bild stimmt (1 Jahr)", necessary: true, scope: "product" },
  { name: "viewer_country", kind: "cookie", purpose: "Nur der Ländercode (vom Server), für die Währung der Preise (30 Tage)", necessary: true, scope: "product" },
  { name: "simpulo-locale", kind: "cookie", purpose: "Gewählte Sprache – erst, wenn es eine zweite gibt", necessary: true, scope: "product" },
  { name: "simpulo_preview", kind: "cookie", purpose: "Vor dem Launch: Passwort richtig eingegeben (signiert, nie das Passwort; 90 Tage)", necessary: true, scope: "product" },
  { name: "simpulo_demo", kind: "cookie", purpose: "Demo: Passwort richtig eingegeben (30 Tage)", necessary: true, scope: "mock" },
  // ── localStorage ──
  { name: "simpulo:mock:recent-searches:v1", kind: "localStorage", purpose: "Such-Panel: die letzten 3 Suchen (nur Mock, dev/demo)", necessary: true, scope: "mock" },
  { name: "simpulo:currency", kind: "localStorage", purpose: "Selbst gewählte Währung", necessary: true, scope: "product" },
  { name: "simpulo:messages:rail-expanded", kind: "localStorage", purpose: "Chat-Leiste in Messages ausgeklappt oder eingeklappt", necessary: true, scope: "product" },
  { name: "simpulo:currency-hint", kind: "localStorage", purpose: "Hinweis „Prices in …“ schon gezeigt", necessary: true, scope: "product" },
  { name: "simpulo:owner-hint-seen", kind: "localStorage", purpose: "Hinweis „Your places live here now“ schon gesehen (nie wieder zeigen)", necessary: true, scope: "product" },
  { name: "simpulo:house-photo-hint", kind: "localStorage", purpose: "House-Seite: Hinweis „weitere Fotos“ (Bild gleitet kurz) schon gezeigt", necessary: true, scope: "product" },
  { name: "simpulo:install-prompt:v2", kind: "localStorage", purpose: "App-Hinweis: zuletzt gezeigt und „Don't show again“", necessary: true, scope: "product" },
  { name: "simpulo:push-asked", kind: "localStorage", purpose: "Wann nach Benachrichtigungen gefragt wurde (höchstens zweimal)", necessary: true, scope: "product" },
  { name: "simpulo:install-seen:{id}", kind: "localStorage", purpose: "Welche Zusagen/Zahlungen den App-Hinweis schon ausgelöst haben", necessary: true, scope: "product" },
  { name: "simpulo:standalone-welcomed", kind: "localStorage", purpose: "Installierte App: Willkommensschritt schon gezeigt", necessary: true, scope: "product" },
  { name: "simpulo:drafts-migrated", kind: "localStorage", purpose: "Alter Einzel-Entwurf schon in die Liste übernommen", necessary: true, scope: "product" },
  { name: "simpulo:find-searches:v1", kind: "localStorage", purpose: "Gespeicherte Suchen von Find my people (mehrere)", necessary: true, scope: "product" },
  { name: "simpulo:explore-recent:v1", kind: "localStorage", purpose: "Explore-Such-Panel: die letzten 3 Suchen", necessary: true, scope: "product" },
  { name: "simpulo:get-app-banner-dismissed", kind: "localStorage", purpose: "„Get the app“-Banner im You-Tab weggeklickt (einmalig)", necessary: true, scope: "product" },
  { name: "draftHouses", kind: "localStorage", purpose: "Entwürfe von Start a House (mehrere)", necessary: true, scope: "product" },
  { name: "simpulo:house-templates", kind: "localStorage", purpose: "Als Vorlage gespeicherte Houses", necessary: true, scope: "product" },
  { name: "simpulo:idea-votes", kind: "localStorage", purpose: "Ideen-Liste: schon abgestimmt (Funktion aus)", necessary: true, scope: "product" },
  { name: "simpulo:admin:period", kind: "localStorage", purpose: "Admin: zuletzt gewählter Zeitraum", necessary: true, scope: "product" },
  { name: "simpulo:admin:nav-folded:v3", kind: "localStorage", purpose: "Admin: eingeklappte Ordner der Seitenleiste (v3 – die alten Schlüssel werden einmal gelöscht)", necessary: true, scope: "product" },
  { name: "simpulo:last-product-page", kind: "sessionStorage", purpose: "Admin: „Zurück zu Simpulo“ – die zuletzt besuchte Seite außerhalb des Admins", necessary: true, scope: "product" },
  { name: "simpulo:mock-user", kind: "localStorage", purpose: "Mock-Login", necessary: true, scope: "mock" },
  { name: "simpulo:mock:explore-curation:v1", kind: "localStorage", purpose: "Admin › Explore-Kuration: Spotlight und Reihen von Explore (Mock, lib/admin/exploreCurationStore.ts)", necessary: true, scope: "mock" },
  { name: "simpulo:mock:crm-contacts:v1", kind: "localStorage", purpose: "Admin › Marketing › Kontakte: das Mini-CRM (Mock, lib/admin/contactsStore.ts)", necessary: true, scope: "mock" },
  { name: "simpulo:mock:creators:v1", kind: "localStorage", purpose: "Admin › Marketing › Creators: Creator-Liste, Status und Format-Steckbriefe (Mock, lib/admin/creatorsStore.ts)", necessary: true, scope: "mock" },
  { name: "simpulo:mock:creator-list:v1", kind: "localStorage", purpose: "Admin › Marketing › Creator-Liste: die Ansprache-Tabelle (Mock, lib/admin/creatorListStore.ts)", necessary: true, scope: "mock" },
  { name: "simpulo:mock:saved-watch:{userId}", kind: "localStorage", purpose: "Mock: was man zuletzt von gemerkten Houses gesehen hat – für die Hinweise „Nur noch 1 Platz“, „Preis geändert“, „… ist beigetreten“, „voll“ (lib/savedWatch.ts; später eine Cloud Function)", necessary: true, scope: "mock" },
  { name: "simpulo:mock:needs-seen:{userId}", kind: "localStorage", purpose: "Mock: wann der Houses-Tab zuletzt offen war und welche Needs-you-Einträge da waren – für das Badge (lib/needsSeen.ts; später am Konto)", necessary: true, scope: "mock" },
  { name: "simpulo:mock:intents:v1", kind: "localStorage", purpose: "Intents und Groups forming (Mock, lib/intents/store.ts)", necessary: true, scope: "mock" },
  { name: "simpulo:view-mode:{userId}", kind: "localStorage", purpose: "Zuletzt genutzte Ansicht je Konto: Besitzer oder Reise (Mock; später am Konto)", necessary: true, scope: "mock" },
  { name: "simpulo:mock:outbox:v1", kind: "localStorage", purpose: "Mock-Postausgang: alle „gesendeten“ E-Mails (Dev-Menü, Admin › Marketing › E-Mail)", necessary: true, scope: "mock" },
  { name: "simpulo:mock:requestStarted", kind: "localStorage", purpose: "Mock: eine begonnene, nicht gesendete Anfrage (Mail „Anfrage nicht abgeschlossen“; später das Backend)", necessary: true, scope: "mock" },
  { name: "simpulo:mock:{version}:{phase}", kind: "localStorage", purpose: "Mock-Daten über Reloads", necessary: true, scope: "mock" },
  { name: "simpulo:growth", kind: "localStorage", purpose: "Mock: Einladungen, gespeicherte Suchen, Mock-Ereignisse", necessary: true, scope: "mock" },
  { name: "simpulo:payments", kind: "localStorage", purpose: "Mock-Zahlungen", necessary: true, scope: "mock" },
  { name: "simpulo:mock:admin:v1", kind: "localStorage", purpose: "Mock-Admin-Daten", necessary: true, scope: "mock" },
  { name: "simpulo:arc-mail:{id}", kind: "localStorage", purpose: "Mock-E-Mails des Bogens nur einmal ins Log", necessary: true, scope: "mock" },
  { name: "simpulo:stripe-test:accounts", kind: "localStorage", purpose: "Stripe-Testmodus: Connect-Testkonto je Host (acct_…, nie ein Schlüssel)", necessary: true, scope: "dev" },
  { name: "simpulo:phase", kind: "localStorage", purpose: "Dev-Menü: Plattform-Phase", necessary: true, scope: "dev" },
  { name: "simpulo:flags", kind: "localStorage", purpose: "Dev-Menü: Schalter", necessary: true, scope: "dev" },
  { name: "simpulo:dev", kind: "localStorage", purpose: "Dev-Menü: Einstellungen", necessary: true, scope: "dev" },
  // ── sessionStorage (gone when the tab closes) ──
  { name: "simpulo:draft:{chat}", kind: "sessionStorage", purpose: "Noch nicht gesendete Nachricht", necessary: true, scope: "product" },
  { name: "simpulo:spotlight-intro", kind: "sessionStorage", purpose: "Intro des Spotlights nur einmal je Sitzung", necessary: true, scope: "product" },
  { name: "simpulo:hero", kind: "sessionStorage", purpose: "Reihenfolge der Houses im Spotlight für diese Sitzung", necessary: true, scope: "product" },
  { name: "simpulo:explore-feed", kind: "sessionStorage", purpose: "Explore beim Zurückkommen von einem House: geladene Seiten, Ansicht, Filter und Scroll-Position", necessary: true, scope: "product" },
  { name: "simpulo:house-origin", kind: "sessionStorage", purpose: "Herkunftsseite vor einer House-Seite (für „‹ Explore“, „‹ Network“ …)", necessary: true, scope: "product" },
  { name: "simpulo:in-app-hint-dismissed", kind: "sessionStorage", purpose: "Hinweis „Open in browser“ weggeklickt", necessary: true, scope: "product" },
  { name: "simpulo:tab-user", kind: "sessionStorage", purpose: "Dev-Menü „Open as …“ in diesem Tab", necessary: true, scope: "dev" },
  // ── IndexedDB ──
  { name: "simpulo-memories", kind: "indexedDB", purpose: "Hochgeladene Album-Dateien, bis es den Cloud-Speicher gibt", necessary: true, scope: "product" },
];

/**
 * Stored by older builds and no longer – removed from the browser once (lib/storage.ts removeObsoleteStorage): analytics and attribution
 * that weren't needed (first touch, landing ref, visit counts, first app start, viewed Houses, seen arc cards).
 */
export const OBSOLETE_STORAGE = {
  localStorage: ["simpulo:first-touch", "simpulo:visits", "simpulo:standalone-seen"],
  sessionStorage: ["simpulo:ref", "simpulo:visit-counted"],
  /** Prefixes */
  sessionPrefixes: ["simpulo:viewed:", "simpulo:arc-seen:"],
} as const;
