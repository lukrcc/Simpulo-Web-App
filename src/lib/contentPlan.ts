// Admin › Marketing › Content-Plan: the numbers and rules over the posts – pure, no clock, no storage (the same shapes move to Firestore).
import { CONTENT_PLAN_START, CONTENT_STAGES, PERMISSION_LIMIT, START_GRID_SIZE, WEEKLY_SLOTS, WEEKLY_TARGET, type ContentStage } from "@/config/content-plan";
import type { ContentPiece } from "@/lib/data/adapter";
import { linkBase } from "@/lib/links";

/** A post's tracking link: ?src=content and its id (Wachstum counts the source). */
export const trackingLinkOf = (id: string) => `${linkBase()}/?src=content&c=${encodeURIComponent(id)}`;

const DAY = 86_400_000;
const ms = (d: string) => Date.parse(`${d}T00:00:00Z`);
export const isoAdd = (d: string, days: number) => new Date(ms(d) + days * DAY).toISOString().slice(0, 10);
/** The Monday of a day's week. */
export const mondayOf = (d: string) => isoAdd(d, -((new Date(ms(d)).getUTCDay() + 6) % 7));
/** The plan's week number (1 = the week of CONTENT_PLAN_START). */
export const planWeekOf = (monday: string) => Math.floor((ms(monday) - ms(mondayOf(CONTENT_PLAN_START))) / (7 * DAY)) + 1;

export const stageIndex = (s: ContentStage) => CONTENT_STAGES.indexOf(s);
/** A host's post without the photo permission can't go past "Material". */
/** …and a repost without the creator's permission neither. */
export const stageAllowed = (piece: Pick<ContentPiece, "source" | "photoPermission" | "format" | "repostPermission">, stage: ContentStage) =>
  stageIndex(stage) <= stageIndex(PERMISSION_LIMIT) || ((piece.source !== "host" || piece.photoPermission === true) && (piece.format !== "repost" || piece.repostPermission === true));

/** The next Monday · Wednesday · Friday from today on without a post. */
export function nextFreeSlot(pieces: readonly ContentPiece[], today: string): string {
  const taken = new Set(pieces.map((p) => p.date).filter(Boolean));
  for (let monday = mondayOf(today); ; monday = isoAdd(monday, 7)) {
    for (const off of WEEKLY_SLOTS) {
      const day = isoAdd(monday, off);
      if (day >= today && !taken.has(day)) return day;
    }
  }
}

export interface ContentPlanNumbers {
  liveThisWeek: number;
  weeklyTarget: number;
  gridLive: number;
  gridSize: number;
  /** Planned in the next 7 days (or overdue) and still before "Material" */
  dueWithoutMaterial: number;
}

export function contentPlanNumbers(pieces: readonly ContentPiece[], today: string): ContentPlanNumbers {
  const monday = mondayOf(today);
  const sunday = isoAdd(monday, 6);
  const soon = isoAdd(today, 7);
  return {
    liveThisWeek: pieces.filter((p) => p.stage === "live" && p.date !== null && p.date >= monday && p.date <= sunday).length,
    weeklyTarget: WEEKLY_TARGET,
    gridLive: pieces.filter((p) => p.gridPos !== null && p.stage === "live").length,
    gridSize: START_GRID_SIZE,
    dueWithoutMaterial: pieces.filter((p) => p.date !== null && p.date <= soon && p.stage !== "live" && stageIndex(p.stage) < stageIndex("material")).length,
  };
}

/** A host card (Admin › Launch › Beiträge): "Founding Host #{n}: {Name}" – an image made in Canva for Simpulo's account, an idea until made,
 *  the photo permission a tick (without it no further than "Material"). */
export function hostCardPiece(no: number, name: string, contactId: string, audience: string | null, extra: Partial<ContentPiece> = {}): Omit<ContentPiece, "id"> {
  return { title: `Founding Host #${no}: ${name}`, format: "photo", source: "host", audience, hook: `Meet ${name.split(" ")[0]}, Founding Host #${no}.`, stage: "idea", pinned: false, gridPos: null, date: null, platforms: ["reels"], trackingLink: "", note: "", account: "simpulo", tool: "Canva", photoPermission: false, contactId, ...extra };
}
