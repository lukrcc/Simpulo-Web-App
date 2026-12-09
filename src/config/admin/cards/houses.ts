import type { CardDef } from "./types";

/** Houses: Alle · Braucht Hilfe · Läuft gut · Gerade voll · 2+ Vormerkungen · Themen · Wartet auf Antwort · Abgesagt. */
export const HOUSES_CARDS: readonly CardDef[] = [
  { topic: "all", icon: "LayoutGrid", tab: "all", main: "all", subs: ["coming", "roundsPerPlace", "cities"] },
  { topic: "atRisk", icon: "AlertTriangle", tab: "atRisk", main: "atRisk", subs: ["within7", "boosted"] },
  { topic: "goingWell", icon: "ThumbsUp", tab: "goingWell", main: "goingWell", subs: ["medianFull", "fastest"] },
  { topic: "full", icon: "CircleCheck", tab: "all", focus: "full", main: "full", subs: ["shareComing", "spots"] },
  { topic: "reserved", icon: "Bookmark", tab: "all", focus: "reserved", main: "reserved", subs: ["withTwo", "hostOnly", "fill"] },
  { topic: "themes", icon: "Shapes", tab: "themes", main: "themes", subs: ["themeTop", "themeLow", "themeGap"] },
  { topic: "unanswered", icon: "MessageSquare", tab: "atRisk", focus: "unanswered", main: "unanswered", subs: ["quiet", "longestHours"] },
  // Bildbibliothek (CLAUDE.md "Bildquellen für Houses"): only in the topic row (eight cards).
  { topic: "library", icon: "FolderOpen", tab: "library", main: "all", target: false, hideCard: true },
  // Orte prüfen (CLAUDE.md "Crew-ready-Standard"): the review of listed places – only in the topic row.
  // Links (CLAUDE.md "Unterkunfts-Links"): the place links hosts brought – in the topic row only.
  { topic: "links", icon: "GitBranch", tab: "links", main: "all", target: false, hideCard: true },
  { topic: "placeReview", icon: "ClipboardCheck", tab: "placeReview", main: "all", target: false, hideCard: true },
  { topic: "cancelled", icon: "CircleX", tab: "all", focus: "cancelled", main: "cancelled", subs: ["byHost", "notFull", "takenDown"] },
];
