import type { CardDef } from "./types";

/** Owner (CLAUDE.md "Owner-Akquise"): eight cards, each to its capsule – Kontakte · Bewerbungen · In Prüfung · Live · Antwortquote (Pipeline)
 *  · Vorlagen · Automatik · Erinnerungen. Counts only. */
export const OWNERS_CARDS: readonly CardDef[] = [
  // Saison (CLAUDE.md "Admin › Owner › Saison"): where and when places stand empty while crews want to go – the ninth card, 3 × 3.
  { topic: "season", icon: "CalendarRange", tab: "season", main: "offSeason", subs: ["freeMonths6", "biggestGap"], target: false },
  { topic: "contacts", icon: "Users", tab: "pipeline", main: "contacts", subs: ["agencies", "agencyPlaces"], target: false },
  { topic: "applications", icon: "Inbox", tab: "pipeline", focus: "applied", main: "applied", subs: ["appliedWeek"], target: false },
  { topic: "review", icon: "Eye", tab: "pipeline", focus: "review", main: "review", subs: ["approved"], target: false },
  { topic: "live", icon: "Home", tab: "pipeline", focus: "live", main: "live", subs: ["livePlaces"], target: false },
  { topic: "replyRate", icon: "MessageSquare", tab: "pipeline", focus: "channels", main: "replyRate", subs: ["channel1", "channel2", "channel3"], target: false },
  { topic: "templates", icon: "FileText", tab: "templates", main: "templates", subs: ["templatesEdited"], target: false },
  { topic: "automation", icon: "Mail", tab: "automation", main: "flows", subs: ["nextEmail", "paused"], target: false },
  { topic: "reminders", icon: "Clock", tab: "reminders", main: "stale", subs: ["stale7"], target: false },
  // Gefundene Orte (CLAUDE.md "Find your own place"): only in the topic row – the page keeps its eight cards.
  { topic: "found", icon: "SearchCheck", tab: "found", main: "found", target: false, hideCard: true },
  // Quellen (CLAUDE.md "Where to look"): the links users see per country/city – only in the topic row.
  { topic: "sources", icon: "Globe", tab: "sources", main: "sources", target: false, hideCard: true },
];
