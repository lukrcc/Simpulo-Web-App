import type { CardDef } from "./types";

/** Vision: Schichten · Pyramide (Verbindung only in the topic row) · Kontinuum · Markt · Fundament · Herzstück · Intent-Engine · Launch-Strategie · Simpulo City · Märkte · Roadmap · Standort · Finanzierung (→ Finanzierung) – thirteen cards, 4 columns. */
export const VISION_CARDS: readonly CardDef[] = [
  { topic: "layers", icon: "Layers", tab: "layers", main: "layers", subs: ["nextLayer", "release"] },
  // Verbindung stays in the topic row only (it is a focus of Schichten) – its place went to the Pyramide (eight cards at most).
  { topic: "connection", icon: "HeartHandshake", tab: "layers", focus: "infrastructure", main: "connection", subs: ["layer"], hideCard: true },
  // Pyramide (CLAUDE.md "Vision › Pyramide"): the foundation's share of all Houses, the active levels.
  { topic: "pyramid", icon: "Triangle", tab: "pyramid", focus: "foundation", main: "pyramid", subs: ["pyramidActive"], target: false },
  { topic: "continuum", icon: "Infinity", tab: "continuum", main: "continuum", subs: ["live", "idea"] },
  { topic: "market", icon: "Globe", tab: "market", main: "market", subs: ["leader", "today12", "rival"] },
  // Fundament (CLAUDE.md "Vision › Fundament") took the place of "Zielgruppen" – the groups stay in the code (?tab=segments), the missing
  // ones moved to its parked list.
  { topic: "fundament", icon: "Anchor", tab: "fundament", main: "fundament", subs: ["fWer", "fDauer", "fWo"], target: false },
  // Herzstück (CLAUDE.md "Vision › Herzstück"): how money and place come together – display only (config/admin/heart.ts).
  { topic: "herz", icon: "KeyRound", tab: "herz", main: "herz", subs: ["hGeld", "hOrt", "hZiel"], target: false },
  // Intent-Engine (CLAUDE.md "Vision › Intent-Engine"): how people find each other before a House exists – display only (config/admin/intentEngine.ts).
  { topic: "intent", icon: "Network", tab: "intent", main: "intent", subs: ["iSchichten", "iAb", "iStart"], target: false },
  // Launch-Strategie (CLAUDE.md "Vision › Launch-Strategie"): Season 1 – display only, Ist numbers mock (lib/mock-launchStrategy.ts).
  { topic: "launchplan", icon: "Rocket", tab: "launchplan", main: "launchplan", subs: ["lsIntents", "lsGroups", "lsHouses"], target: false },
  // Simpulo City (CLAUDE.md "Vision › Simpulo City"): living together locally – display only (lib/admin/city.ts).
  { topic: "city", icon: "Building2", tab: "city", main: "city", subs: ["cPrinzip", "cDauer", "cWann"], target: false },
  // Märkte & Gewinnbeitrag (CLAUDE.md "Vision › Märkte & Gewinnbeitrag"): segments, market size per ring, key figures – display only (lib/admin/markets.ts).
  { topic: "markets", icon: "PieChart", tab: "markets", main: "markets", subs: ["mKern", "mRing", "mStand"], target: false },
  { topic: "roadmap", icon: "Map", tab: "roadmap", main: "roadmap", subs: ["nextStage"] },
  { topic: "location", icon: "MapPin", tab: "location", main: "location", subs: ["candidates"] },
  // Grundsätze (CLAUDE.md "Vision › Grundsätze"): fixed guiding thoughts – in the topic row only (eight cards at most).
  { topic: "principles", icon: "ScrollText", tab: "principles", main: "principles", subs: [], target: false, hideCard: true },
  { topic: "funding", icon: "Landmark", tab: "", href: "/admin/funding", main: "funding", subs: ["met", "open"] },
];
