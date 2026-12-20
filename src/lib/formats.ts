// Community formats (CLAUDE.md "Community-Formate"): a host lets others run a House – or a whole series – as a template ("Let others run this
// format", Stay.formatShared, only after at least one finished season). A format is read from the Houses (no second source): title, theme,
// rules, flow notes, kind of place, the original host (credit), how many seasons, a picture. Later Firestore `formats/{id}` with a moderation
// flag; the admin's hide list lives in the Explore curation (ExploreCuration.hiddenFormats).
import { IDEA_ENTRIES } from "@/lib/data/ideas";
import { climateOf } from "@/lib/data/regions";
import { seasonBaseTitle } from "@/lib/data/series";
import { albumOf } from "@/lib/memories";
import { mainCategoryOf } from "@/lib/mosaic";
import type { PeopleKey } from "@/lib/data/taxonomy";
import type { Stay } from "@/lib/types";
import { typicalDayOf } from "@/lib/utils";

/** The picture in its order: an approved photo of the original season → an idea picture of the same category (and climate) → a typographic card. */
export type FormatImage = { kind: "photo"; src: string } | { kind: "idea"; src: string } | { kind: "type" };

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
}

type AlbumData = Parameters<typeof albumOf>[0];

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/** An approved photo of the original season (House Memories with "Simpulo may use this"), else an idea picture, else the typographic card. */
function imageOf(data: AlbumData, first: Stay, category: PeopleKey, now: number): FormatImage {
  const photo = albumOf(data, first, now, first.hostId).find((m) => m.kind === "photo" && m.simpuloUse && !m.removedAt && m.src);
  if (photo?.src) return { kind: "photo", src: photo.src };
  const climate = climateOf(first);
  const same = IDEA_ENTRIES.filter((e) => e.category === category && e.image);
  const pool = same.filter((e) => climateOf(e.city) === climate);
  const pick = (pool.length > 0 ? pool : same)[hash(first.id) % Math.max(1, (pool.length > 0 ? pool : same).length)];
  return pick?.image ? { kind: "idea", src: pick.image } : { kind: "type" };
}

/** Every shared format (finished season, not hidden), newest season first. `today` YYYY-MM-DD, `now` ms. */
export function formatsOf(data: AlbumData, today: string, now: number, hidden: readonly string[] = []): CommunityFormat[] {
  const shared = data.stays.filter((s) => s.formatShared && !s.isExample && s.status !== "draft");
  const groups = new Map<string, Stay[]>();
  for (const s of shared) {
    const id = s.seriesId ?? s.id;
    groups.set(id, [...(groups.get(id) ?? []), s]);
  }
  return [...groups.entries()].flatMap(([id, houses]) => {
    if (hidden.includes(id)) return [];
    const finished = houses.filter((s) => s.endDate < today).toSorted((a, b) => a.startDate.localeCompare(b.startDate));
    if (finished.length === 0) return [];
    const first = finished[0];
    const newest = houses.toSorted((a, b) => b.startDate.localeCompare(a.startDate))[0];
    const category = mainCategoryOf(newest);
    const notes = typicalDayOf(newest).slice(0, 5).map((d) => `${d.time} ${d.label}`);
    return [{ id, title: seasonBaseTitle(first.title), theme: newest.vibe, category, rules: newest.houseRules, notes, accommodationType: newest.accommodationType, hostId: newest.hostId, seasons: finished.length, sourceId: newest.id, place: newest.location?.city || newest.city, image: imageOf(data, first, category, now) }];
  }).toSorted((a, b) => b.seasons - a.seasons || a.title.localeCompare(b.title));
}

/** A format's id from a House (a series shares one). */
export const formatIdOf = (stay: Stay) => stay.seriesId ?? stay.id;

/** "Run this" → Start a House filled from the format. */
export const runFormatHref = (formatId: string) => `/create?format=${encodeURIComponent(formatId)}`;

/** May a host share this House's format? Only after at least one finished season. */
export function canShareFormat(stays: readonly Stay[], stay: Stay, today: string): boolean {
  const id = formatIdOf(stay);
  return stays.some((s) => (s.seriesId ?? s.id) === id && s.hostId === stay.hostId && s.endDate < today);
}
