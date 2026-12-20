import type { CardDef } from "./types";

/** Marketing: Treppe · Motoren · Countdown (eight cards; Houses & Hubs and Hebel only in the topic row) · Houses & Hubs · Hebel · Pipeline · Partner · Content · Nächster Schritt · Founding Hosts. ("Warteliste" made way for
 *  "Hebel" – its numbers stay in Wachstum › Warteliste and in the Countdown; "Bedarf" made way for "Founding Hosts" – its calculation stays in
 *  the Pipeline, ?tab=pipeline&focus=forFifty.) */
export const MARKETING_CARDS: readonly CardDef[] = [
  // Strategie (CLAUDE.md "Marketing › Strategie"): the strategy, read only (lib/data/marketingStrategy.ts) – the eleventh card, first.
  { topic: "strategy", icon: "Compass", tab: "strategy", main: "strategyMotors", subs: ["strategyFocus", "strategyPhase"], target: false },
  // Marketing-Fundament (CLAUDE.md "Marketing › Marketing-Fundament"): the marketing as a house – read only, topic row only (no own card).
  { topic: "foundation", icon: "Landmark", tab: "foundation", main: "strategyMotors", subs: [], target: false, hideCard: true },
  // Post drafts (CLAUDE.md "Marketing-Maschine"): drafts generated from the data – topic row only (no own card).
  { topic: "postDrafts", icon: "Megaphone", tab: "postDrafts", main: "strategyMotors", subs: [], target: false, hideCard: true },
  { topic: "share", icon: "Megaphone", tab: "share", main: "strategyMotors", subs: [], target: false, hideCard: true },
  { topic: "roadmapPlan", icon: "Megaphone", tab: "roadmapPlan", main: "strategyMotors", subs: [], target: false, hideCard: true },
  { topic: "creatorList", icon: "Megaphone", tab: "creatorList", main: "strategyMotors", subs: [], target: false, hideCard: true },
  // Kontakte (CLAUDE.md "Marketing › Kontakte"): the mini CRM – in the topic row only (no own card; the cards stay eleven).
  { topic: "contacts", icon: "Contact", tab: "contacts", main: "strategyMotors", subs: [], target: false, hideCard: true },
  // Creators (CLAUDE.md "Marketing › Creators"): who makes content and could live in a House – per platform, the pipeline, Creator Houses.
  // Topic row only (no own card – Marketing has eleven); inside, its own overview of seven cards.
  { topic: "creators", icon: "Megaphone", tab: "creators", main: "strategyMotors", subs: [], target: false, hideCard: true },
  // Explore-System (CLAUDE.md "Marketing › Explore-System"): the plan from the curated feed to the algorithm – read only, topic row only.
  { topic: "exploreSystem", icon: "LayoutGrid", tab: "exploreSystem", main: "strategyMotors", subs: [], target: false, hideCard: true },
  // Treppe (CLAUDE.md "Marketing › Treppe"), the first capsule: the current step of the 10-step plan and when it goes on.
  { topic: "stairs", icon: "ListOrdered", tab: "stairs", main: "stairsStep", subs: ["stairsGoOn"], target: false },
  // Motoren (CLAUDE.md "Marketing › Motoren"): the running motors, the strongest by new guests.
  { topic: "motors", icon: "Gauge", tab: "motors", main: "motorsRunning", subs: ["motorsStrongest"], target: false },
  // The pre-launch plan (config/admin/marketing-plan.ts): days to the launch, the plan's phase, its open tasks.
  { topic: "countdown", icon: "Timer", tab: "countdown", main: "launch", subs: ["planPhase", "planOpen"] },
  // Houses & Hubs and Hebel stay in the topic row only (eight cards at most) – their numbers in the Countdown and the Hebel view.
  { topic: "housesHubs", icon: "MapPin", tab: "countdown", focus: "housesOpened", main: "housesOpened", subs: ["hubs", "filled"], hideCard: true },
  // The five strongest pre-launch levers by effect (config/admin/marketing-plan.ts marketingLevers): the top 3 as the card's list.
  { topic: "hebel", icon: "Zap", tab: "levers", main: "levers", subs: ["lever1", "lever2", "lever3"], target: false, hideCard: true },
  // Suche (CLAUDE.md "Gefunden werden"): every public page, indexable or not, the crawlers, Search Console and Bing – in the topic row only.
  { topic: "search", icon: "Search", tab: "search", main: "search", subs: [], target: false, hideCard: true },
  { topic: "pipeline", icon: "Filter", tab: "pipeline", main: "contacted", subs: ["stageReplyRate", "houses"] },
  { topic: "partners", icon: "Handshake", tab: "partners", main: "founding", subs: ["activePartners", "avgShare", "openSteps"] },
  // Content-Plan (CLAUDE.md "Marketing › Content-Plan"): live this week of 3, the start grid, due without material – opens Content.
  { topic: "content", icon: "Clapperboard", tab: "content", main: "contentLive", subs: ["contentGrid", "contentDue"], target: false },
  // Kanäle (CLAUDE.md "Marketing › Kanäle"): posts this week of the goal, the founder's and Simpulo's – it took the place of "Nächster
  // Schritt" (its numbers: the partner card's "offene Schritte" and Partner › fällig).
  { topic: "channels", icon: "Smartphone", tab: "channels", main: "channelsTotal", subs: ["channelsFounder", "channelsSimpulo"], target: false },
  // Akquise (CLAUDE.md „Marketing › Akquise“): Founding Hosts x / 100, reply rate, calls in the period – opens the Akquise view.
  { topic: "foundingHosts", icon: "Crown", tab: "akquise", main: "foundingHosts", subs: ["acqReplyRate", "acqCalls"], target: false },
  // Zielgruppen (CLAUDE.md "Marketing › Zielgruppen"): the posted share for participants against its 70 %, hosts and owners under it.
  { topic: "audiences", icon: "Users", tab: "audiences", main: "mixParticipants", subs: ["mixHosts", "mixOwners"], target: false },
  // E-Mail (CLAUDE.md "E-Mail als eigener Kanal"): the waitlist big, confirmed and the open rate – the ninth card (3 × 3).
  { topic: "email", icon: "Mail", tab: "email", main: "emailWaitlist", subs: ["emailConfirmed", "emailOpenRate"], target: false },
];
