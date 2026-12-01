import type { CardDef } from "./types";

/** Vision: Schichten · Verbindung · Kontinuum · Markt · Fundament · Roadmap · Standort · Finanzierung (→ Finanzierung). */
export const VISION_CARDS: readonly CardDef[] = [
  { topic: "layers", icon: "Layers", tab: "layers", main: "layers", subs: ["nextLayer", "release"] },
  { topic: "connection", icon: "HeartHandshake", tab: "layers", focus: "infrastructure", main: "connection", subs: ["layer"] },
  { topic: "continuum", icon: "Infinity", tab: "continuum", main: "continuum", subs: ["live", "idea"] },
  { topic: "market", icon: "Globe", tab: "market", main: "market", subs: ["leader", "today12", "rival"] },
  // Fundament (CLAUDE.md "Vision › Fundament") took the place of "Zielgruppen" – the groups stay in the code (?tab=segments), the missing
  // ones moved to its parked list.
  { topic: "fundament", icon: "Anchor", tab: "fundament", main: "fundament", subs: ["fWer", "fDauer", "fWo"], target: false },
  { topic: "roadmap", icon: "Map", tab: "roadmap", main: "roadmap", subs: ["nextStage"] },
  { topic: "location", icon: "MapPin", tab: "location", main: "location", subs: ["candidates"] },
  { topic: "funding", icon: "Landmark", tab: "", href: "/admin/funding", main: "funding", subs: ["met", "open"] },
];
