import type { CardDef } from "./types";

/** Launch (CLAUDE.md "Admin › Launch – finaler Pre-Launch-Plan"): eight cards, each to its capsule – Fahrplan · Beiträge · Anschreiben ·
 *  Onboarding · Vor Ort · Budget · Launch-Tag. "Beiträge" has no card of its own (eight at most): it stands in the topic row only (hideCard). */
export const LAUNCH_CARDS: readonly CardDef[] = [
  { topic: "founding", icon: "Crown", tab: "onboarding", main: "founding", subs: ["committed"], target: false },
  // From the launch phase on this card takes the Founding Hosts' place (the pool has only one of the two main numbers).
  { topic: "online", icon: "Home", tab: "fahrplan", focus: "launchGoal", main: "online", subs: ["occupied", "wave1"], target: false, swapsWith: "founding" },
  { topic: "dms", icon: "MessageSquare", tab: "outreach", main: "dmsToday", subs: ["dmsWeek"], target: false },
  { topic: "calls", icon: "Users", tab: "onboarding", focus: "calls", main: "calls", subs: ["commitsWeek"], target: false },
  { topic: "events", icon: "MapPin", tab: "onsite", main: "events", subs: ["contactsWon", "dinners"], target: false },
  // Empfehlungen only in the topic row (eight cards): its place went to the Pre-Launch card.
  { topic: "referrals", icon: "UserPlus", tab: "onboarding", focus: "referrals", main: "referrals", subs: ["topReferrer"], target: false, hideCard: true },
  { topic: "phase", icon: "CalendarRange", tab: "fahrplan", main: "phase", subs: ["phaseOpen"], target: false },
  // Pre-Launch (CLAUDE.md "Admin › Launch › Pre-Launch"): the launch Houses collected of 60, Crew/Hosted, the week of eight.
  { topic: "prelaunch", icon: "Layers", tab: "prelaunch", main: "prelaunchIst", subs: ["prelaunchSplit", "prelaunchWeek"], target: false },
  { topic: "budget", icon: "Wallet", tab: "budget", main: "budget", subs: ["left"], target: false },
  { topic: "launchDay", icon: "Rocket", tab: "launchday", main: "daysToLaunch", subs: ["launchDate", "posted"], target: false },
  { topic: "checkpoints", icon: "ListChecks", tab: "checkpoints", main: "online", target: false, hideCard: true },
  { topic: "posts", icon: "Clapperboard", tab: "posts", main: "posts", subs: ["pinnedLive", "hostCards"], target: false, hideCard: true },
];
