// Admin › Marketing › Kanäle: what each account has planned this week against its goals – from the posts of Content (AdminData.contentPieces).
// Pure, no clock. A collab counts for the founder's and Simpulo's Instagram; platforms: Reels → Instagram, TikTok → TikTok, Shorts → YouTube.
import { NON_VIDEO_FORMATS, type ContentPlatform } from "@/config/content-plan";
import { CHANNEL_ACCOUNTS, OLD_PRIVATE_ROLE, SIMPULO_MACHINE_GOAL, type ChannelAccount, type ChannelPlatform, type GoalKind, type SimpuloFormat } from "@/config/channels";
import type { AdminData, ContentPiece } from "@/lib/data/adapter";
import { isoAdd } from "@/lib/contentPlan";

const PLATFORM_OF: Record<ChannelPlatform, ContentPlatform> = { instagram: "reels", tiktok: "tiktok", youtube: "shorts" };

/** The accounts as they stand now: the start values with what was changed in Admin (saved ones of the first concept – six accounts – are replaced). */
export const channelAccountsOf = (data: Pick<AdminData, "channelAccounts">): ChannelAccount[] =>
  data.channelAccounts?.some((a) => a.id === "ig-private")
    ? data.channelAccounts.map((a) => (a.id === "ig-private" && a.role === OLD_PRIVATE_ROLE ? { ...a, role: CHANNEL_ACCOUNTS[0].role } : a))
    : [...CHANNEL_ACCOUNTS];

/** Whose a post is: the founder's (unset), Simpulo's, or a collab (both). */
export const accountOf = (p: Pick<ContentPiece, "account">) => p.account ?? "founder";
export const isFounderPost = (p: Pick<ContentPiece, "account">) => accountOf(p) !== "simpulo";
export const isSimpuloPost = (p: Pick<ContentPiece, "account">) => accountOf(p) !== "founder";

export const kindOf = (p: Pick<ContentPiece, "format">): GoalKind | null => (p.format === "story" ? "story" : p.format === "carousel" ? "carousel" : NON_VIDEO_FORMATS.includes(p.format) ? null : "video");

/** The posts dated in the week from `monday`. */
export const inWeek = (pieces: readonly ContentPiece[], monday: string) => pieces.filter((p) => p.date !== null && p.date >= monday && p.date <= isoAdd(monday, 6));

/** An account's posts of the week (its type – collabs on Instagram for both – and its platform). */
export function accountPosts(account: ChannelAccount, week: readonly ContentPiece[]): ContentPiece[] {
  return week.filter((p) => {
    const a = accountOf(p);
    const mine = a === account.type || (a === "collab" && account.platform === "instagram");
    return mine && p.platforms.includes(PLATFORM_OF[account.platform]);
  });
}

export function countByKind(posts: readonly ContentPiece[]): Record<GoalKind, number> {
  const out: Record<GoalKind, number> = { video: 0, carousel: 0, story: 0 };
  for (const p of posts) {
    const k = kindOf(p);
    if (k) out[k] += 1;
  }
  return out;
}

/** The marketing card: posts this week (stories left out); the goal only once the machine runs (Simpulo 3 a week at least), else none. */
export function channelWeekNumbers(pieces: readonly ContentPiece[], monday: string, machine: boolean) {
  const week = inWeek(pieces, monday).filter((p) => p.format !== "story");
  return {
    total: week.length,
    target: machine ? SIMPULO_MACHINE_GOAL.min : null,
    founder: week.filter(isFounderPost).length,
    simpulo: week.filter(isSimpuloPost).length,
  };
}

/**
 * A Simpulo post's format of the Social-Plan: the series (or a price comparison) is „Alone vs. with your crew“, a House's own post (host
 * intro, auto video, product) „Neue Houses“, a title with "Event" „Hub-Events“, the founder format, a repost „Freiwillig geteilt“.
 */
export function simpuloFormatOf(p: Pick<ContentPiece, "format" | "source" | "series" | "title">): SimpuloFormat | null {
  if (p.format === "repost") return "shared";
  if (p.series || p.format === "priceCompare") return "aloneVsCrew";
  if (p.format === "hostIntro" || p.format === "autoVideo" || p.source === "product") return "newHouses";
  if (/event/i.test(p.title)) return "hubEvents";
  if (p.format === "founder") return "founder";
  return null;
}
