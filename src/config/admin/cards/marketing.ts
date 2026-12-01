import type { CardDef } from "./types";

/** Marketing: Treppe (first, nine cards 3 × 3) · Countdown · Houses & Hubs · Hebel · Pipeline · Partner · Content · Nächster Schritt · Founding Hosts. ("Warteliste" made way for
 *  "Hebel" – its numbers stay in Wachstum › Warteliste and in the Countdown; "Bedarf" made way for "Founding Hosts" – its calculation stays in
 *  the Pipeline, ?tab=pipeline&focus=forFifty.) */
export const MARKETING_CARDS: readonly CardDef[] = [
  // Treppe (CLAUDE.md "Marketing › Treppe"), the first capsule: the current step of the 10-step plan and when it goes on.
  { topic: "stairs", icon: "ListOrdered", tab: "stairs", main: "stairsStep", subs: ["stairsGoOn"], target: false },
  // The pre-launch plan (config/admin/marketing-plan.ts): days to the launch, the plan's phase, its open tasks.
  { topic: "countdown", icon: "Timer", tab: "countdown", main: "launch", subs: ["planPhase", "planOpen"] },
  { topic: "housesHubs", icon: "MapPin", tab: "countdown", focus: "housesOpened", main: "housesOpened", subs: ["hubs", "filled"] },
  // The five strongest pre-launch levers by effect (config/admin/marketing-plan.ts marketingLevers): the top 3 as the card's list.
  { topic: "hebel", icon: "Zap", tab: "levers", main: "levers", subs: ["lever1", "lever2", "lever3"], target: false },
  { topic: "pipeline", icon: "Filter", tab: "pipeline", main: "contacted", subs: ["stageReplyRate", "houses"] },
  { topic: "partners", icon: "Handshake", tab: "partners", main: "founding", subs: ["activePartners", "avgShare", "openSteps"] },
  // Content-Plan (CLAUDE.md "Marketing › Content-Plan"): live this week of 3, the start grid, due without material – opens Content.
  { topic: "content", icon: "Clapperboard", tab: "content", main: "contentLive", subs: ["contentGrid", "contentDue"], target: false },
  // Kanäle (CLAUDE.md "Marketing › Kanäle"): posts this week of the goal, the founder's and Simpulo's – it took the place of "Nächster
  // Schritt" (its numbers: the partner card's "offene Schritte" and Partner › fällig).
  { topic: "channels", icon: "Smartphone", tab: "channels", main: "channelsTotal", subs: ["channelsFounder", "channelsSimpulo"], target: false },
  // Akquise (CLAUDE.md „Marketing › Akquise“): Founding Hosts x / 100, reply rate, calls in the period – opens the Akquise view.
  { topic: "foundingHosts", icon: "Crown", tab: "akquise", main: "foundingHosts", subs: ["acqReplyRate", "acqCalls"], target: false },
];
