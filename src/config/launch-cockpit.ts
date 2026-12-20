// Admin › Launch (CLAUDE.md "Admin › Launch – finaler Pre-Launch-Plan"): von Hand statt Reichweite, vor Ort statt Werbung, die
// Content-Maschine erst nach dem Launch. Five phases with editable dates (AdminData.launchPhases over the defaults below), each with its goals
// as a checklist – some counted from the data, the rest ticked by hand. Structure only – the words in lib/i18n/admin.de.ts admin.launchCockpit.
import { DM_DAILY_TARGET, FOUNDING_GOAL } from "./acquisition";

export type LaunchPhaseId = "product" | "bangkok" | "bali" | "launch" | "machine";
/** A goal: counted from the data (target) or ticked by hand (no target). */
export interface LaunchGoalDef {
  id: string;
  target?: number;
}
export interface LaunchPhaseDef {
  id: LaunchPhaseId;
  no: number;
  /** YYYY-MM-DD; `to` null = open-ended (the machine) */
  from: string;
  to: string | null;
  goals: readonly LaunchGoalDef[];
}

// Plan B (CLAUDE.md "Zeitplan – Plan B"): product until 30 June (all platforms on the backend), the Bali acquisition the eight weeks before
// the launch (from MARKETING_START), the launch ca. August.
export const LAUNCH_PHASES: readonly LaunchPhaseDef[] = [
  { id: "product", no: 0, from: "2026-11-30", to: "2027-06-30", goals: [{ id: "desktop" }, { id: "mobile" }, { id: "firebase" }, { id: "stripe" }, { id: "foundingLink" }] },
  { id: "bangkok", no: 1, from: "2027-01-15", to: "2027-02-28", goals: [{ id: "events", target: 3 }, { id: "hosts", target: 10 }, { id: "profiles", target: 5 }, { id: "videos", target: 3 }] },
  { id: "bali", no: 2, from: "2027-06-07", to: "2027-08-01", goals: [{ id: "dms", target: DM_DAILY_TARGET }, { id: "dinners", target: 2 }, { id: "founding", target: 50 }] },
  { id: "launch", no: 3, from: "2027-08-02", to: "2027-08-02", goals: [{ id: "launchKit" }, { id: "allPosted" }] },
  { id: "machine", no: 4, from: "2027-08-03", to: null, goals: [{ id: "condition" }, { id: "freelancer" }, { id: "series" }, { id: "ads" }] },
];

/** The machine starts once ONE of these holds (editable in Admin › Launch › Fahrplan, AdminData.machineCondition). */
export const MACHINE_CONDITION = { fullHouses: 10, revenue: 1000 } as const;

/** The money until the launch (editable, AdminData.launchBudget). */
export const LAUNCH_BUDGET = 100;
export const EXPENSE_CATEGORIES = ["video", "tool", "event", "ads"] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export const EVENT_KINDS = ["visited", "dinner", "coworking", "coliving"] as const;
export type EventKind = (typeof EVENT_KINDS)[number];
export const EVENT_PLACES = ["Bangkok", "Bali", "Lisbon", "Chiang Mai"] as const;
/** An own dinner's checklist. */
export const DINNER_CHECKS = ["venue", "rsvps", "pitch", "laptop"] as const;

/** Profile checklist (Marketing › Kanäle "Profile einrichten"): private 4–6 photos and the bio; Simpulo 3 handles, bio, 3 pinned videos. */
export const PROFILE_CHECKS = ["privatePhotos", "privateBio", "simpuloHandles", "simpuloBio", "simpuloPinned"] as const;

export const LAUNCH_TARGETS = { foundingHosts: FOUNDING_GOAL, dmsPerDay: DM_DAILY_TARGET } as const;

// ── Launch-Ziele (CLAUDE.md "Admin › Launch – Launch-Ziele, Wellen, Prüfpunkte") – no money targets, every value editable in the Fahrplan
// (AdminData.launchTargets over these defaults). ──────────────────────────────────────────────────────────────────────────────────────

/** Houses online on launch day. */
export const LAUNCH_ONLINE_TARGET = 60;

/** By place: a group's cities (the House's location.city); "other" takes the rest. */
export const LAUNCH_PLACE_GROUPS = [
  { id: "canggu", cities: ["Canggu"], target: 30 },
  { id: "ubudUluwatu", cities: ["Ubud", "Uluwatu"], target: 15 },
  { id: "bangkokChiangMai", cities: ["Bangkok", "Chiang Mai"], target: 10 },
  { id: "other", cities: [], target: 5 },
] as const;
export type LaunchPlaceGroup = (typeof LAUNCH_PLACE_GROUPS)[number]["id"];

/** By kind (Vision › Fundament): a Crew House has no host fee, a Hosted House has one. */
export const LAUNCH_KIND_GROUPS = [
  { id: "crew", target: 50 },
  { id: "hosted", target: 10 },
] as const;
export type LaunchKindGroup = (typeof LAUNCH_KIND_GROUPS)[number]["id"];

/** Occupancy: the share (percent) of online Houses with the host and at least one more person. */
export const LAUNCH_OCCUPIED_TARGET = 100;

/** Move-in waves: a wave starts so many weeks after the launch and runs until the next (the last for 4 weeks). */
export const LAUNCH_WAVES = [
  { no: 1, weeks: 4, target: 20 },
  { no: 2, weeks: 8, target: 20 },
  { no: 3, weeks: 12, target: 20 },
] as const;
/** Below this share of its target a wave is flagged. */
export const WAVE_LOW_SHARE = 0.5;

/** Checkpoints after the launch: when (weeks or months after the launch) and the threshold (editable). */
export const LAUNCH_CHECKPOINTS = [
  { id: "afterWave1", afterWeeks: 8, threshold: 25, unit: "percent" },
  { id: "after3Months", afterMonths: 3, threshold: 15, unit: "count" },
  { id: "after6Months", afterMonths: 6, threshold: 20, unit: "percent" },
] as const;
export type LaunchCheckpointId = (typeof LAUNCH_CHECKPOINTS)[number]["id"];

// ── Pre-Launch (CLAUDE.md "Admin › Launch › Pre-Launch"): the 8 weeks of collecting the launch Houses – the phase "Bali-Akquise" of the
// Fahrplan. Places and Crew/Hosted share the launch goal's targets (above); the lifestyles have their own (editable, launchTargets.lifestyles).

/** The phase whose start and end make the 8 weeks. */
export const PRELAUNCH_PHASE = "bali" as const;
export const PRELAUNCH_WEEKS = 8;
/** Lifestyle targets of the launch mix. */
export const PRELAUNCH_LIFESTYLES = { focus: 15, active: 12, social: 12, build: 12, calm: 9 } as const;
/** A lifestyle more than this far behind its share of the week's target is flagged. */
export const PRELAUNCH_BEHIND = 0.3;
