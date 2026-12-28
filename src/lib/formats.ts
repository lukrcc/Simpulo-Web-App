// Community formats (CLAUDE.md "Community-Formate", "Ideen aus Houses – Einwilligung und Freigabe"): a host shares a House – or a whole series –
// as an idea (Stay.idea: consent with time and text version, status pending → approved → withdrawn, runs). Only "approved" is public; the admin
// approves in Explore-Kuration. A format is read from the Houses (no second source): title, theme,
// rules, flow notes, kind of place, the original host (credit), how many seasons, a picture. Later Firestore `formats/{id}` with a moderation
// flag; the admin's hide list lives in the Explore curation (ExploreCuration.hiddenFormats).
import { stockImageFor } from "@/lib/data/stockImages";
import { seasonBaseTitle } from "@/lib/data/series";
import { albumOf } from "@/lib/memories";
import { mainCategoryOf } from "@/lib/mosaic";
import type { PeopleKey } from "@/lib/data/taxonomy";
import type { Stay } from "@/lib/types";
import { typicalDayOf } from "@/lib/utils";

/**
 * The idea card's picture in its order (CLAUDE.md "Ideas aus Houses"): ① the original House's cover, when the host allowed it while sharing
 * (Stay.formatCover, on by default) ② the crew's memory photo, when everyone on it agreed (the group photo with every tagged person confirmed,
 * else an album photo with "Simpulo may use this") ③ Simpulo's picture library by city and category (lib/data/stockImages) ④ a typographic card.
 */
export type FormatImage = { kind: "cover"; src: string } | { kind: "memory"; src: string } | { kind: "stock"; src: string } | { kind: "type" };

export interface CommunityFormat {
  /** The series' id, else the House's */
  id: string;
  title: string;
  /** The theme (Stay.vibe) and the main category (people key – the theme rows mix it in) */
  theme: string;
  category: PeopleKey;
  rules: string[];
  /** The flow, as short notes ("07:00 Training") */
  notes: string[];
  accommodationType?: string;
  /** Credit */
  hostId: string;
  /** Finished seasons */
  seasons: number;
  /** The House "Run this" starts from (the newest season) and the place shown on the typographic card */
  sourceId: string;
  place: string;
  image: FormatImage;
  /** Taken over as a suggestion (CLAUDE.md "Ideas aus Houses"): the concept, who it's for, the length in nights, the spots, a price range
   *  (only a guide, rounded – never the exact price). Never the dates, the crew, the link. */
  concept: string;
  people: string[];
  nights: number;
  spots: number;
  priceGuide: { min: number; max: number; currency: string } | null;
  /** When it was shared – "Newest" on /explore/ideas */
  createdAt?: string;
  /** The House's extras (config/houseExtras) – taken over by "Start a House from this" */
  extras?: string[];
  /** How many Houses were started from it – "✓ ran x×" from 1 */
  runs: number;
  /** pending · approved · withdrawn (Stay.idea); the mock ideas are approved */
  status: "pending" | "approved" | "withdrawn";
}

/** The idea's author – "Idea by <first name>" (the original host). */
export const authorIdOf = (f: Pick<CommunityFormat, "hostId">) => f.hostId;

type AlbumData = Parameters<typeof albumOf>[0];

/** A House's own cover – its uploaded or stored picture, never a listing preview. */
function ownCoverOf(stay: Stay): string | null {
  const src = stay.coverImage?.src ?? stay.photos?.[0];
  if (!src || src.includes("/mock/users/")) return null;
  return stay.photoInfo?.[src]?.source === "listing_preview" ? null : src;
}

/** The crew's memory photo – only when everyone on it agreed. */
function memoryOf(data: AlbumData, stay: Stay, now: number): string | null {
  const g = stay.groupPhoto;
  if (g && g.tagged.length > 0 && g.declined.length === 0 && g.tagged.every((id) => g.confirmed.includes(id))) return g.src;
  return albumOf(data, stay, now, stay.hostId).find((m) => m.kind === "photo" && m.simpuloUse && !m.removedAt && m.src)?.src ?? null;
}

function imageOf(data: AlbumData, first: Stay, newest: Stay, category: PeopleKey, now: number): FormatImage {
  // The host's OK while sharing: on unless switched off on the newest season.
  if (newest.formatCover !== false) {
    const cover = ownCoverOf(newest) ?? ownCoverOf(first);
    if (cover) return { kind: "cover", src: cover };
  }
  const memory = memoryOf(data, newest, now) ?? memoryOf(data, first, now);
  if (memory) return { kind: "memory", src: memory };
  const stock = stockImageFor(newest.location?.city || newest.city, category, first.id);
  return stock ? { kind: "stock", src: stock } : { kind: "type" };
}

/** A price range as a guide: the House's budget, else its price ±10 %, rounded to 50 – never the exact price. */
function priceGuideOf(stay: Stay): CommunityFormat["priceGuide"] {
  const base = stay.budgetPerPerson ?? (stay.pricePerPerson ? { min: stay.pricePerPerson * 0.9, max: stay.pricePerPerson * 1.1 } : null);
  if (!base) return null;
  const r = (n: number, up: boolean) => (up ? Math.ceil(n / 50) : Math.floor(n / 50)) * 50;
  return { min: Math.max(50, r(base.min, false)), max: Math.max(50, r(base.max, true)), currency: stay.currency };
}

/** Every shared idea (not hidden), the most runs first. Only "approved" unless `statuses` asks for more (Admin › Ideen prüfen: "pending").
 *  `today` YYYY-MM-DD, `now` ms. */
export function formatsOf(data: AlbumData, today: string, now: number, hidden: readonly string[] = [], statuses: readonly CommunityFormat["status"][] = ["approved"]): CommunityFormat[] {
  const shared = data.stays.filter((s) => s.idea && statuses.includes(s.idea.status) && !s.isExample);
  const groups = new Map<string, Stay[]>();
  for (const s of shared) {
    const id = s.seriesId ?? s.id;
    groups.set(id, [...(groups.get(id) ?? []), s]);
  }
  return [...groups.entries()].flatMap(([id, houses]) => {
    if (hidden.includes(id)) return [];
    // Shared before it ran (Start a House's last step) is fine: seasons = the finished ones, maybe 0.
    const finished = houses.filter((s) => s.endDate < today).toSorted((a, b) => a.startDate.localeCompare(b.startDate));
    const first = finished[0] ?? houses.toSorted((a, b) => a.startDate.localeCompare(b.startDate))[0];
    const newest = houses.toSorted((a, b) => b.startDate.localeCompare(a.startDate))[0];
    const category = mainCategoryOf(newest);
    const notes = typicalDayOf(newest).slice(0, 5).map((d) => `${d.time} ${d.label}`);
    return [{ id, title: seasonBaseTitle(first.title), theme: newest.vibe, category, rules: newest.houseRules, notes, accommodationType: newest.accommodationType, hostId: newest.hostId, seasons: finished.length, sourceId: newest.id, place: newest.location?.city || newest.city, image: imageOf(data, first, newest, category, now), concept: newest.whyText ?? "", people: newest.people ?? [], nights: Math.max(1, Math.round((Date.parse(newest.endDate) - Date.parse(newest.startDate)) / 86_400_000)), spots: newest.spotsTotal, priceGuide: priceGuideOf(newest), createdAt: newest.idea?.sharedAt ?? newest.endDate, extras: newest.houseExtras ?? [], runs: Math.max(0, ...houses.map((s) => s.idea?.runs ?? 0)), status: newest.idea!.status }];
  }).toSorted((a, b) => b.runs - a.runs || b.seasons - a.seasons || a.title.localeCompare(b.title));
}

/** A format's id from a House (a series shares one). */
export const formatIdOf = (stay: Stay) => stay.seriesId ?? stay.id;

/** "Run this" → Start a House filled from the format. */
export const runFormatHref = (formatId: string) => `/create?format=${encodeURIComponent(formatId)}`;

/** The idea's status for a House (its series' newest season decides) – undefined: never shared. */
export function ideaStatusOf(stays: readonly Stay[], stay: Stay): CommunityFormat["status"] | undefined {
  const id = formatIdOf(stay);
  return stays.filter((s) => formatIdOf(s) === id && s.hostId === stay.hostId && s.idea).toSorted((a, b) => b.startDate.localeCompare(a.startDate))[0]?.idea?.status;
}

/**
 * A House started from an idea shows "Idea by <Host>" only while that idea is public (CLAUDE.md "Ideen aus Houses – Einwilligung und
 * Freigabe"): withdrawn, the House keeps its copy but names no author. Ideas without a source House (the mock ideas) keep their credit.
 */
export function ideaAuthorShown(stays: readonly Stay[], formatFrom: string | undefined): boolean {
  if (!formatFrom) return false;
  const source = stays.filter((s) => formatIdOf(s) === formatFrom && s.idea);
  return source.length === 0 || source.every((s) => s.idea!.status === "approved");
}

/** Proven = ran at least once; new = not yet. */
export const isProven = (f: Pick<CommunityFormat, "runs">) => f.runs > 0;

/** The length steps of /explore/ideas' chips. */
export const IDEA_LENGTHS = ["weekend", "week", "twoWeeks", "month"] as const;
export type IdeaLength = (typeof IDEA_LENGTHS)[number];
export const ideaLengthOf = (nights: number): IdeaLength => (nights <= 4 ? "weekend" : nights <= 10 ? "week" : nights <= 21 ? "twoWeeks" : "month");

/**
 * Every idea for the row "Proven ideas" and /explore/ideas: the shared formats plus the extra ones (mock), each title once – proven first,
 * most runs first, then the new ones, newest first.
 */
export function ideasOf(formats: readonly CommunityFormat[], extra: readonly CommunityFormat[] = []): CommunityFormat[] {
  const seen = new Set<string>();
  return [...formats, ...extra]
    .filter((f) => !seen.has(f.title.toLowerCase()) && (seen.add(f.title.toLowerCase()), true))
    .toSorted((a, b) => b.runs - a.runs || (b.createdAt ?? "").localeCompare(a.createdAt ?? "") || a.title.localeCompare(b.title));
}
