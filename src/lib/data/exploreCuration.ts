// Explore's curation (CLAUDE.md "Explore-Kuration"): what shows where on Explore – the Spotlight's pinned Houses in a fixed order (real and
// Suggested, at most 12) and the rows under it, each with a title, a rule, visible yes/no, how many cards and a sort. Edited in Admin ›
// Explore-Kuration (mock state, lib/admin/exploreCurationStore.ts); later Firestore `config/exploreCuration`, admins only. Explore builds its
// Spotlight and rows from it – always: a real House with free spots before the Suggested ones of the same row.
import type { Stay, User } from "@/lib/types";
import { openSpots, stayNights } from "@/lib/utils";

export const SPOTLIGHT_PIN_MAX = 12;

/** Curated themes – each a test on a House (vibe, lifestyle, length); more can be added here. */
export const CURATION_THEMES = ["surf", "founder", "focus", "workation", "firstMonthAbroad"] as const;
export type CurationTheme = (typeof CURATION_THEMES)[number];
const THEME_TEST: Record<CurationTheme, (s: Stay) => boolean> = {
  surf: (s) => s.vibe === "surf-water",
  founder: (s) => s.vibe === "founder",
  focus: (s) => s.lifestyle === "focus" || s.vibe === "remote-work",
  workation: (s) => s.vibe === "remote-work" || Boolean(s.workSetup),
  // About a month (21–45 nights), an easy, social or calm House – a good first one abroad.
  firstMonthAbroad: (s) => {
    const nights = s.startDate && s.endDate ? stayNights(s) : 0;
    return nights >= 21 && nights <= 45 && (s.lifestyle === "social" || s.lifestyle === "calm");
  },
};

export type RowKind = "real" | "suggested" | "mixed";
export type RowRule =
  | { type: "theme"; themes: CurationTheme[] }
  | { type: "city"; city: string }
  | { type: "month"; month: string }
  | { type: "kind"; kind: RowKind }
  | { type: "manual"; ids: string[] };
export type RowRuleType = RowRule["type"];
export const ROW_RULE_TYPES: readonly RowRuleType[] = ["theme", "city", "month", "kind", "manual"];
export type RowSort = "manual" | "newest" | "soonest";
export const ROW_SORTS: readonly RowSort[] = ["manual", "newest", "soonest"];

export interface CuratedRow {
  id: string;
  title: string;
  rule: RowRule;
  visible: boolean;
  max: number;
  sort: RowSort;
}

export interface ExploreCuration {
  /** House ids in order (real and Suggested), at most SPOTLIGHT_PIN_MAX */
  spotlight: string[];
  rows: CuratedRow[];
  /** An idea's cover swapped in Admin › Explore (CLAUDE.md "Kuratierte Ideas mit festem Bild"): picture URL or upload + focal point, by idea id */
  ideaCovers?: Record<string, { src: string; focal?: { x: number; y: number } }>;
  /** Community formats hidden from Explore (CLAUDE.md "Community-Formate", Admin › Explore-Kuration › Formate) – format ids */
  hiddenFormats?: string[];
}

/**
 * The start: 8 well spread Houses in the focus cities (Canggu, Bangkok, Chiang Mai, Ubud – real ones and Suggested ones, so the Spotlight
 * has something in Test and in Launch), then Open Houses · Surf months · Founder & focus houses · First month abroad · Ideas to start.
 */
export const DEFAULT_CURATION: ExploreCuration = {
  spotlight: ["s1", "sg-002", "s22", "sg-001", "s5", "sg-005", "sg-045", "sg-016"],
  rows: [
    { id: "open", title: "Open Houses", rule: { type: "kind", kind: "real" }, visible: true, max: 12, sort: "soonest" },
    { id: "surf", title: "Surf months", rule: { type: "theme", themes: ["surf"] }, visible: true, max: 12, sort: "soonest" },
    { id: "founder", title: "Founder & focus houses", rule: { type: "theme", themes: ["founder", "focus"] }, visible: true, max: 12, sort: "soonest" },
    { id: "firstMonth", title: "First month abroad", rule: { type: "theme", themes: ["firstMonthAbroad"] }, visible: true, max: 12, sort: "soonest" },
    { id: "ideas", title: "Ideas to start", rule: { type: "kind", kind: "suggested" }, visible: true, max: 12, sort: "soonest" },
  ],
};

const isSuggestion = (s: Stay) => Boolean(s.isExample);
const cityOf = (s: Stay) => (s.location?.city || s.city || "").toLowerCase();

/** Does a House fit the row's rule? */
export function fitsRule(stay: Stay, rule: RowRule): boolean {
  switch (rule.type) {
    case "theme":
      return rule.themes.some((t) => THEME_TEST[t]?.(stay));
    case "city":
      return cityOf(stay) === rule.city.trim().toLowerCase() || (stay.region ?? "").toLowerCase().startsWith(rule.city.trim().toLowerCase());
    case "month":
      return Boolean(stay.startDate) && stay.startDate.slice(0, 7) === rule.month;
    case "kind":
      return rule.kind === "mixed" || (rule.kind === "suggested") === isSuggestion(stay);
    case "manual":
      return rule.ids.includes(stay.id);
  }
}

/** The always-on rule: a real House with free spots, then other real ones, then the Suggested ones – stable, each group keeps its order. */
export function realFirst(stays: readonly Stay[]): Stay[] {
  const rank = (s: Stay) => (isSuggestion(s) ? 2 : openSpots(s) > 0 ? 0 : 1);
  return stays.toSorted((a, b) => rank(a) - rank(b));
}

/**
 * Where the algorithm will dock: a row's Houses in the order for this person. Today it returns them as the curation ordered them – later it
 * sorts personally (interests, plans, Your people) inside the row, without breaking the real-first rule.
 */
export function sortWithinRow(houses: readonly Stay[], user: User | null): Stay[] {
  void user;
  return [...houses];
}

function sortRow(stays: readonly Stay[], row: CuratedRow): Stay[] {
  if (row.sort === "newest") return stays.toSorted((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
  if (row.sort === "soonest") return stays.toSorted((a, b) => (a.startDate || "9999").localeCompare(b.startDate || "9999"));
  if (row.rule.type === "manual") {
    const order = row.rule.ids;
    return stays.toSorted((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  }
  return [...stays];
}

/** A row's Houses: its rule, its sort, real first, the (later personal) order inside, cut to its length. */
export function buildRow(row: CuratedRow, stays: readonly Stay[], user: User | null): Stay[] {
  const fit = stays.filter((s) => fitsRule(s, row.rule));
  return sortWithinRow(realFirst(sortRow(fit, row)), user).slice(0, Math.max(0, row.max));
}

/** The Spotlight: the pinned Houses in their order (those visible now), real first. */
export function buildSpotlight(ids: readonly string[], stays: readonly Stay[]): Stay[] {
  const byId = new Map(stays.map((s) => [s.id, s]));
  return realFirst(ids.slice(0, SPOTLIGHT_PIN_MAX).flatMap((id) => byId.get(id) ?? []));
}
