// Admin › Marketing › Content › Content-Plan (CLAUDE.md "Marketing › Content-Plan"): the lists a post ("Beitrag") is made of, the start grid's
// size, the weekly rhythm and its mix. Structure only – the words are in lib/i18n/admin.de.ts admin.marketing.plan; hooks are English (they
// go out). Firestore-ready: one document per post (`contentPieces/{id}`), UGC creators (`ugcCreators/{id}`), the b-roll stock per place.

export const CONTENT_FORMATS = ["founder", "appDemo", "callout", "priceCompare", "placeRanking", "objection", "pov", "hostIntro", "autoVideo", "benefits", "carousel", "photo", "story", "repost"] as const;
export type ContentFormat = (typeof CONTENT_FORMATS)[number];
/** Formats that aren't videos (Admin › Marketing › Kanäle counts the rest as Reels / TikToks / Shorts). */
export const NON_VIDEO_FORMATS: readonly ContentFormat[] = ["carousel", "photo", "story", "repost"];
/** Whose account a post goes out on: the founder's, Simpulo's, or both as a collab. */
export const CONTENT_ACCOUNTS = ["founder", "simpulo", "collab"] as const;
export type ContentAccount = (typeof CONTENT_ACCOUNTS)[number];

export const CONTENT_SOURCES = ["you", "app", "faceless", "ugc", "host", "product"] as const;
export type ContentSource = (typeof CONTENT_SOURCES)[number];

/** Idee → Skript → Material → Schnitt → Geplant → Live */
export const CONTENT_STAGES = ["idea", "script", "material", "edit", "scheduled", "live"] as const;
export type ContentStage = (typeof CONTENT_STAGES)[number];

export const CONTENT_PLATFORMS = ["tiktok", "reels", "shorts"] as const;
export type ContentPlatform = (typeof CONTENT_PLATFORMS)[number];

/** The start grid: 3 × 3 like an Instagram profile – the nine posts before the launch (Admin › Launch › 9 Beiträge); row 1 pinned. */
export const START_GRID = { columns: 3, rows: 3 } as const;
export const START_GRID_SIZE = START_GRID.columns * START_GRID.rows;

/** Three posts a week, Monday · Wednesday · Friday (days after the week's Monday). */
export const WEEKLY_SLOTS = [0, 2, 4] as const;
export const WEEKLY_TARGET = WEEKLY_SLOTS.length;

/** Week 1 of the content plan (a Monday) – the mix below counts from here. */
export const CONTENT_PLAN_START = "2026-11-30";

/** The mix per slot: weeks 1–2 two faceless / app posts and one UGC; from week 3 one host introduction, one faceless, one UGC. */
export const WEEKLY_MIX: readonly { fromWeek: number; slots: readonly ContentSource[][] }[] = [
  { fromWeek: 1, slots: [["faceless", "app"], ["faceless", "app"], ["ugc"]] },
  { fromWeek: 3, slots: [["host"], ["faceless"], ["ugc"]] },
];
export function mixOfWeek(week: number): readonly ContentSource[][] {
  return WEEKLY_MIX.filter((m) => week >= m.fromWeek).at(-1)!.slots;
}

/** A host's photos may be used only with the tick – without it a post can't go past "Material". */
export const PERMISSION_LIMIT: ContentStage = "material";

/** UGC creators' tiers: A content only · B creator-host · C ambassador. */
export const UGC_TIERS = ["A", "B", "C"] as const;
export type UgcTier = (typeof UGC_TIERS)[number];

/** A House counts as a candidate for an auto video / host introduction: opened in the last days, with at least this many photos. */
export const PRODUCT_CANDIDATE = { days: 30, minPhotos: 3 } as const;
