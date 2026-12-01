// Admin › Marketing › Kanäle (CLAUDE.md "Marketing › Kanäle"): the account concept – the private Instagram for DMs, Simpulo's accounts the main
// channels (type "founder" is the private account). Structure only – the words in lib/i18n/admin.de.ts admin.marketing.channels.
// Firestore-ready: one document per account (`channelAccounts/{id}`); the start values below, edited ones in AdminData.channelAccounts.
import type { ContentFormat } from "./content-plan";

export const CHANNEL_PLATFORMS = ["instagram", "tiktok", "youtube"] as const;
export type ChannelPlatform = (typeof CHANNEL_PLATFORMS)[number];
export type AccountType = "founder" | "simpulo";
/** Gesichert (the handle is ours, nothing posted) · Aktiv · Reserviert (kept for later) */
export const ACCOUNT_STATUSES = ["secured", "active", "reserved"] as const;
export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];
/** What a weekly goal counts: videos (Reels, TikToks, Shorts), photo carousels, stories. */
export type GoalKind = "video" | "carousel" | "story";

export interface ChannelAccount {
  id: string;
  platform: ChannelPlatform;
  type: AccountType;
  handle: string;
  status: AccountStatus;
  /** What the account is for (free text) */
  role: string;
  /** Goals per week by kind; null = by phase (Simpulo's Instagram, SIMPULO_PHASES) */
  goals: Partial<Record<GoalKind, number>> | null;
  /** "Handles sichern": the handle is registered */
  handleSecured: boolean;
}

/**
 * The start values (data, editable): the private Instagram only for DMs (light, no weekly goal); Simpulo's Instagram, TikTok and YouTube the
 * main channels – no required goal until the launch, from phase 4 (the machine) 3–4 videos a week (SIMPULO_MACHINE_GOAL).
 */
export const CHANNEL_ACCOUNTS: readonly ChannelAccount[] = [
  { id: "ig-private", platform: "instagram", type: "founder", handle: "@lukas.richter", status: "active", role: "Visitenkarte · DMs · Kontakte vor Ort", goals: null, handleSecured: true },
  { id: "ig-simpulo", platform: "instagram", type: "simpulo", handle: "@simpulo", status: "active", role: "Hauptkanal", goals: null, handleSecured: true },
  { id: "tt-simpulo", platform: "tiktok", type: "simpulo", handle: "@simpulo", status: "active", role: "Hauptkanal", goals: null, handleSecured: true },
  { id: "yt-simpulo", platform: "youtube", type: "simpulo", handle: "@simpulo", status: "secured", role: "Hauptkanal", goals: null, handleSecured: false },
];

/** Simpulo's goal once the machine runs (Admin › Launch, phase 4): posts a week in all (the formats below, SIMPULO_FORMATS). */
export const SIMPULO_MACHINE_GOAL = { min: 2, max: 3 } as const;

/** The week's required places – only once the machine runs: Simpulo Mo · Mi · Fr a video (days after Monday). */
export const MACHINE_SLOTS: readonly { account: AccountType; day: number; kind: "video"; format: ContentFormat }[] = [
  { account: "simpulo", day: 0, kind: "video", format: "priceCompare" },
  { account: "simpulo", day: 2, kind: "video", format: "hostIntro" },
  { account: "simpulo", day: 4, kind: "video", format: "pov" },
];

/**
 * Simpulo's formats (CLAUDE.md "Marketing › Kanäle – Social-Plan"), 2–3 posts a week in all: „Alone vs. with your crew“ 1–2 · new Houses 1 ·
 * hub events when there's one · the founder now and then. Crews' posts only as „Freiwillig geteilt“ (a repost with permission) – no goal,
 * never asked for: private by default.
 */
export type SimpuloFormat = "aloneVsCrew" | "newHouses" | "hubEvents" | "founder" | "shared";
export const SIMPULO_FORMATS: readonly { id: SimpuloFormat; goal: { min: number; max: number } | null }[] = [
  { id: "aloneVsCrew", goal: { min: 1, max: 2 } },
  { id: "newHouses", goal: { min: 1, max: 1 } },
  { id: "hubEvents", goal: null },
  { id: "founder", goal: null },
  { id: "shared", goal: null },
];
/** The private account's role before the Social-Plan (saved accounts are brought to the new one). */
export const OLD_PRIVATE_ROLE = "DMs · leicht";
