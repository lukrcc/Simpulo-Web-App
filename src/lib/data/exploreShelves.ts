// Explore's thematic rows (CLAUDE.md "Explore als thematische Reihen"): ONE array, its order = the order on the page. Each row mixes real
// Houses and ideas (Suggested Houses): the fitting real ones first (by start date), then its pinned ideas, then further fitting ideas, until
// `minCards`; a row with fewer than 3 cards is left out. The people chips over the first row filter every row (empty ones go).
import { Coffee, Dumbbell, House, Leaf, Lightbulb, Repeat, Rocket, Sparkles, Users, Video, type LucideIcon } from "lucide-react";
import type { Filming } from "@/lib/creator";
import { suggestedIdOf } from "@/lib/data/suggestedHouses";
import { taxonomyOf, type ActivityKey, type PeopleKey } from "@/lib/data/taxonomy";
import type { Stay } from "@/lib/types";
import { orderIdeas } from "@/lib/exploreMix";

/** Every row the normal Explore card size (CLAUDE.md "Explore – Karussell, All Houses mit Einschüben"). */
export type ShelfSize = "normal";

/** What a row shows – several keys are AND, a list inside one key is OR; `people` and `filming` together are OR (Creators: people or a stream). */
export interface ShelfFilter {
  people?: readonly PeopleKey[];
  activities?: readonly ActivityKey[];
  filming?: readonly Filming[];
  /** "top": the city with the most Houses starting this or next month */
  location?: "top";
  /** "now": starting this or next month */
  month?: "now";
  /** At most 2 free spots, starting soon */
  lastSpots?: boolean;
  /** Someone from your people is in (an idea: one of them is interested) */
  network?: boolean;
  /** Not Houses: Simpulo Places (the "places" row) */
  places?: boolean;
  /** Ideas only, no real House ("Ideas to start") */
  ideasOnly?: boolean;
  /** Not Houses: community formats ("Formats from the community", CLAUDE.md "Community-Formate") */
  formats?: boolean;
}

export interface ExploreShelf {
  id: string;
  /** The title's key in en.ts `explore.shelves.<id>` (none: the row under the chips, without a head) */
  titled: boolean;
  /** A line icon right beside the title (CLAUDE.md "Explore-Reihen mit Linien-Icons"): the navigation's set, orange, drawn in once */
  icon?: LucideIcon;
  /** A grey line beside the title (`explore.shelves.<id>Sub`) */
  subtitle?: boolean;
  size: ShelfSize;
  filter: ShelfFilter;
  pinnedIdeaIds?: readonly string[];
  minCards: number;
}

const ids = (...keys: string[]) => keys.flatMap((k) => suggestedIdOf(k) ?? []);

// The order of the inserts in "All Houses" (CLAUDE.md "Explore – Karussell, All Houses mit Einschüben"): after every 3 grid rows the next one;
// empty ones are skipped. All cards the normal Explore size – no "large" rows, no own "Last spots" row (a last spot is a badge on its card).
// The order (CLAUDE.md "Explore – Reihen nach Themen"): Where to next (a mix of every theme, later personal) · Creator Houses · Founders & Focus ·
// Active & Fitness · Wellness & Slow life · Good company; "Your people are in" and "Places waiting for a crew" only with content; "Ideas to
// start" only once real Houses reach IDEAS_ROW_THRESHOLD (config/explore.ts) – then last.
export const EXPLORE_SHELVES: readonly ExploreShelf[] = [
  { id: "forYou", titled: true, icon: Sparkles, size: "normal", filter: {}, minCards: 6 },
  { id: "creators", titled: true, icon: Video, subtitle: true, size: "normal", filter: { people: ["creators"], filming: ["stream"] }, pinnedIdeaIds: ids("bangkok-5", "lisbon-3"), minCards: 6 },
  // Founders & Focus: founders and remote workers (focus).
  { id: "founders", titled: true, icon: Rocket, size: "normal", filter: { people: ["founders", "remote"] }, pinnedIdeaIds: ids("chiangmai-1", "canggu-11"), minCards: 6 },
  { id: "active", titled: true, icon: Dumbbell, size: "normal", filter: { people: ["active"] }, minCards: 6 },
  { id: "wellness", titled: true, icon: Leaf, size: "normal", filter: { people: ["wellness"] }, minCards: 6 },
  // Houses "Open to all" (CLAUDE.md "Find my people – 8 Kategorien"): any mix, good company.
  { id: "open", titled: true, icon: Coffee, size: "normal", filter: { people: ["open"] }, minCards: 6 },
  // CLAUDE.md "Community-Formate": Houses other hosts let you run – their own row; they also mix into the theme rows like ideas.
  { id: "formats", titled: true, icon: Repeat, size: "normal", filter: { formats: true }, minCards: 1 },
  { id: "network", titled: true, icon: Users, size: "normal", filter: { network: true }, minCards: 6 },
  { id: "places", titled: true, icon: House, size: "normal", filter: { places: true }, minCards: 3 },
  { id: "ideasStart", titled: true, icon: Lightbulb, size: "normal", filter: { ideasOnly: true }, minCards: 3 },
];

/** A row needs at least this many cards to show. */
export const SHELF_MIN_SHOWN = 3;
/** At most this many cards in a row before its "See all N →" card (CLAUDE.md "Explore nur aus Reihen"): real Houses first, then ideas. */
export const SHELF_MAX = 12;
/** "Starting soon" for Last spots: within this many days. */
const SOON_DAYS = 45;

export interface ShelfContext {
  /** The day (YYYY-MM-DD) */
  today: string;
  /** Someone from the viewer's people is in this House (or interested in this idea) */
  inNetwork: (stay: Stay) => boolean;
  /** Open spots of a real House */
  openSpots: (stay: Stay) => number;
  /** The people chips over the first row (empty: none) */
  chips: readonly PeopleKey[];
}

const monthOf = (iso: string) => iso.slice(0, 7);
const addMonths = (month: string, n: number) => {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
};
const daysUntil = (iso: string, today: string) => (Date.parse(`${iso}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000;

/** This or next month. */
function nowMonths(today: string): string[] {
  const m = monthOf(today);
  return [m, addMonths(m, 1)];
}

/** The seasonal row's city: the one with the most real Houses starting this or next month (null: none). */
export function topCityNow(real: readonly Stay[], today: string): string | null {
  const months = nowMonths(today);
  const counts = new Map<string, number>();
  for (const s of real) if (months.includes(monthOf(s.startDate))) counts.set(s.location.city, (counts.get(s.location.city) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

function fits(stay: Stay, filter: ShelfFilter, ctx: ShelfContext, city: string | null, idea: boolean): boolean {
  const people = taxonomyOf(stay).people;
  const acts = taxonomyOf(stay).activities;
  if (ctx.chips.length > 0 && !ctx.chips.some((k) => people.includes(k))) return false;
  if (filter.people || filter.filming) {
    const byPeople = (filter.people ?? []).some((k) => people.includes(k));
    const byFilming = (filter.filming ?? []).some((f) => stay.filming === f);
    if (!byPeople && !byFilming) return false;
  }
  if (filter.activities && !filter.activities.some((k) => acts.includes(k))) return false;
  if (filter.month === "now" && !nowMonths(ctx.today).includes(monthOf(stay.startDate))) return false;
  if (filter.location === "top" && (!city || stay.location.city !== city)) return false;
  if (filter.network && !ctx.inNetwork(stay)) return false;
  if (filter.lastSpots) {
    const soon = daysUntil(stay.startDate, ctx.today);
    if (soon < 0 || soon > SOON_DAYS) return false;
    if (!idea) {
      const open = ctx.openSpots(stay);
      if (open < 1 || open > 2) return false;
    }
  }
  return true;
}

/**
 * One row's cards (CLAUDE.md "Ideen: Reihenfolge, active, pinned"): all its fitting real Houses (by start date), then all its fitting ideas –
 * the row's own pinned ones (`pinnedIdeaIds`) first, then the globally pinned, then the rest. No limit on the ideas.
 */
export function fillShelf(shelf: ExploreShelf, real: readonly Stay[], ideas: readonly Stay[], ctx: ShelfContext, withIdeas = true): Stay[] {
  const city = shelf.filter.location === "top" ? topCityNow(real, ctx.today) : null;
  const upcoming = (s: Stay) => s.endDate >= ctx.today;
  const own = shelf.filter.ideasOnly ? [] : real.filter((s) => upcoming(s) && fits(s, shelf.filter, ctx, city, false)).toSorted((a, b) => a.startDate.localeCompare(b.startDate));
  const shown = orderIdeas(ideas);
  const rowPinned = (shelf.pinnedIdeaIds ?? []).flatMap((id) => shown.filter((s) => s.id === id && (ctx.chips.length === 0 || ctx.chips.some((k) => taxonomyOf(s).people.includes(k)))));
  const fitting = shown.filter((s) => !rowPinned.includes(s) && upcoming(s) && fits(s, shelf.filter, ctx, city, true));
  return withIdeas || shelf.filter.ideasOnly ? [...own, ...rowPinned, ...fitting] : own;
}

/**
 * What a theme row shows (its real Houses, then the mixed-in formats, then its ideas – at most SHELF_MAX), as ids and counts. Pure: reads,
 * never sorts or splices the input. Used by the row itself and by remainingCount, so both agree on what's "already shown".
 */
export function shownInRow(stays: readonly Stay[], formatCount: number): { own: Stay[]; formats: number; ideas: Stay[] } {
  const own = stays.filter((s) => !s.isExample).slice(0, SHELF_MAX);
  const formats = Math.min(formatCount, Math.max(0, SHELF_MAX - own.length));
  const ideas = stays.filter((s) => s.isExample).slice(0, Math.max(0, SHELF_MAX - own.length - formats));
  return { own, formats, ideas };
}

/**
 * The end card's number (CLAUDE.md "Explore – Endkarte der Reihen"): everything the row could still show – `all` is its remaining Houses
 * AND its fitting ideas (same theme as the row, also when the row itself leaves ideas out) – plus its formats, minus the cards already in the
 * row (both kinds). Pure; `left` is the not-yet-shown entries (for the unit "Houses"/"Ideas"). 0 → no end card, the row stays.
 */
export function remainingCount<T extends { id: string }>(row: { all: readonly T[]; formats?: number; shownIds: ReadonlySet<string>; shownFormats?: number }): { count: number; left: T[] } {
  const left = row.all.filter((s) => !row.shownIds.has(s.id));
  return { count: left.length + Math.max(0, (row.formats ?? 0) - (row.shownFormats ?? 0)), left };
}

/** An end card's preview: one of the row's next not-yet-shown entries – keyed by its id, never by its image URL (two can share one). */
export type EndPreview = { id: string; src: string };

/** The next up-to-3 previews: the first entries with a cover, each image URL once (a repeated cover is skipped, not doubled). Pure. */
export function endPreviews<T extends { id: string }>(items: readonly T[], srcOf: (item: T) => string | undefined, max = 3): EndPreview[] {
  const seen = new Set<string>();
  const out: EndPreview[] = [];
  for (const item of items) {
    const src = srcOf(item);
    if (!src || seen.has(src)) continue;
    seen.add(src);
    out.push({ id: item.id, src });
    if (out.length === max) break;
  }
  return out;
}

/** A row's first SHELF_MAX cards (the rest behind "See all N →"). */
export function shelfCards(all: readonly Stay[]): Stay[] {
  return all.slice(0, SHELF_MAX);
}

/** The seasonal row's title value: its city. */
export function shelfCity(shelf: ExploreShelf, real: readonly Stay[], today: string): string | null {
  return shelf.filter.location === "top" ? topCityNow(real, today) : null;
}
