import type { CardDef } from "./types";

/** Pre-Launch (CLAUDE.md "Admin › Pre-Launch"): eight cards, each to its capsule – Ziele · Zeitplan · Hosts · Warteliste · Places · Content ·
 *  Launch-Tag · Erkenntnisse. Count goals only, never money. */
export const PRELAUNCH_CARDS: readonly CardDef[] = [
  { topic: "goals", icon: "Target", tab: "goals", main: "housesOnline", subs: ["full", "placesLive", "waitlist"], target: false },
  { topic: "schedule", icon: "CalendarRange", tab: "schedule", main: "phase", subs: ["weekFocus", "weekOpen"], target: false },
  { topic: "hosts", icon: "Users", tab: "hosts", main: "hostsLive", subs: ["hostsCall", "founding"], target: false },
  { topic: "waitlist", icon: "ListChecks", tab: "waitlist", main: "waitlistTotal", subs: ["waitlistWeek", "topSource"], target: false },
  { topic: "places", icon: "Home", tab: "places", main: "placesPipelineLive", subs: ["placesPipeline"], target: false },
  { topic: "content", icon: "Clapperboard", tab: "content", main: "posted", subs: ["inWork", "ideas"], target: false },
  { topic: "launchDay", icon: "Rocket", tab: "launchday", main: "daysToLaunch", subs: ["launchDate", "dayDone"], target: false },
  { topic: "insights", icon: "Lightbulb", tab: "insights", main: "insights", subs: ["lastInsight", "works"], target: false },
];
