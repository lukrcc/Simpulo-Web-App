// The matcher (placeholder, no UI – CLAUDE.md "Intent als Datenmodell"): pure functions, no clock, no store, no browser, so they move to the
// backend as they are. Weighting (Admin › Vision › Intent-Engine): time overlap ≥ 2 weeks > place > vibe > budget. The overlap is a hard
// rule – under MIN_OVERLAP_DAYS nothing matches; a place that doesn't fit excludes too, unless the intent is "open".
import { convert } from "@/lib/currency";
import type { Stay } from "@/lib/mock";
import type { GroupCriteria, GroupForming, Intent, IntentMatches, Match, MatchHouse, MatchScore } from "./types";

/** Matching rules – one place. */
export const MATCH_RULES = {
  minOverlapDays: 14,
  /** Weights, strongest first; they sum to 1 */
  weights: { time: 0.4, place: 0.3, vibe: 0.2, budget: 0.1 },
  /** "open" fits every place, but less than a named one */
  openPlace: 0.5,
  /** The intent's region contains the House's city */
  regionPlace: 0.7,
  /** At most this many per kind */
  limit: 10,
} as const;

/** Groups forming: expire after this many days without enough "I'm in" (DECISIONS / Intent-Engine). */
export const GROUP_FORMING = { expiresDays: 7, minYes: 3, voteHours: 48 } as const;

const DAY = 86_400_000;
const day = (iso: string) => Date.parse(iso.slice(0, 10) + "T00:00:00Z");

/** The months as one window: first day of the first to the last day of the last. */
export function monthsWindow(months: readonly string[]): { from: number; to: number } | null {
  if (months.length === 0) return null;
  const sorted = [...months].sort();
  const from = day(`${sorted[0]}-01`);
  const [y, m] = sorted[sorted.length - 1].split("-").map(Number);
  const to = Date.UTC(y, m, 0); // last day of that month
  return { from, to };
}

/** Days two windows share (whole days, inclusive). */
export function overlapDays(a: { from: number; to: number }, b: { from: number; to: number }): number {
  const from = Math.max(a.from, b.from);
  const to = Math.min(a.to, b.to);
  return to < from ? 0 : Math.round((to - from) / DAY) + 1;
}

const norm = (s: string) => s.trim().toLowerCase();

/** 1 same city · regionPlace inside the intent's region/country · openPlace "open" · 0 elsewhere. */
export function placeScore(where: GroupCriteria["where"], place: { city: string; region: string; country: string }): number {
  if (where.type === "open") return MATCH_RULES.openPlace;
  const label = norm(where.label);
  if (where.type === "city") return norm(place.city) === label ? 1 : 0;
  return [place.region, place.country].some((p) => norm(p).includes(label)) || norm(place.city) === label ? MATCH_RULES.regionPlace : 0;
}

/** Same for two intents (people, groups): same city 1, same region label 0.7, either open 0.5. */
function wherePair(a: GroupCriteria["where"], b: GroupCriteria["where"]): number {
  if (a.type === "open" || b.type === "open") return MATCH_RULES.openPlace;
  if (norm(a.label) === norm(b.label)) return a.type === b.type ? 1 : MATCH_RULES.regionPlace;
  return 0;
}

/** Share of the intent's vibes the other side has (no vibes asked: fits everything). */
function vibeScore(wanted: readonly string[], has: readonly string[]): number {
  if (wanted.length === 0) return 1;
  const set = new Set(has);
  return wanted.filter((v) => set.has(v)).length / wanted.length;
}

/** 1 inside the budget, falling to 0 at 50 % over or under it. */
function budgetScore(budget: GroupCriteria["budget"], amount: number | null): number {
  if (amount === null) return 0.5;
  if (amount >= budget.min && amount <= budget.max) return 1;
  const edge = amount > budget.max ? budget.max : budget.min;
  if (edge <= 0) return 0;
  return Math.max(0, 1 - Math.abs(amount - edge) / (edge * 0.5));
}

/** Two budgets: how much of the smaller range lies in both. */
function budgetPair(a: GroupCriteria["budget"], b: GroupCriteria["budget"]): number {
  const bMin = convert(b.min, b.currency, a.currency);
  const bMax = convert(b.max, b.currency, a.currency);
  const shared = Math.min(a.max, bMax) - Math.max(a.min, bMin);
  const smaller = Math.min(a.max - a.min, bMax - bMin);
  if (shared < 0) return 0;
  return smaller <= 0 ? 1 : Math.min(1, shared / smaller);
}

function scoreOf(parts: Omit<MatchScore, "total">): MatchScore {
  const w = MATCH_RULES.weights;
  return { ...parts, total: parts.time * w.time + parts.place * w.place + parts.vibe * w.vibe + parts.budget * w.budget };
}

/** Time: 0 under the minimum overlap, else how much of the wanted duration (max) is covered. */
function timeScore(overlap: number, durationWeeks: GroupCriteria["durationWeeks"]): number {
  if (overlap < MATCH_RULES.minOverlapDays) return 0;
  return Math.min(1, overlap / (Math.max(durationWeeks.max, durationWeeks.min, 2) * 7));
}

/** An intent against a House. null = not a match. */
export function scoreHouse(intent: GroupCriteria, house: MatchHouse): MatchScore | null {
  const win = monthsWindow(intent.months);
  if (!win || house.openSpots <= 0) return null;
  const overlap = overlapDays(win, { from: day(house.startDate), to: day(house.endDate) });
  const time = timeScore(overlap, intent.durationWeeks);
  const place = placeScore(intent.where, house);
  if (time === 0 || place === 0) return null;
  const amount = house.price ? convert(house.price.amount, house.price.currency, intent.budget.currency) : null;
  return scoreOf({ time, place, vibe: vibeScore(intent.vibes, [house.vibe, ...house.tags]), budget: budgetScore(intent.budget, amount), overlapDays: overlap });
}

/** Two sets of criteria against each other (an intent and a group, or two people). null = not a match. */
export function scorePair(a: GroupCriteria, b: GroupCriteria): MatchScore | null {
  const wa = monthsWindow(a.months);
  const wb = monthsWindow(b.months);
  if (!wa || !wb) return null;
  const overlap = overlapDays(wa, wb);
  const time = timeScore(overlap, a.durationWeeks);
  const place = wherePair(a.where, b.where);
  if (time === 0 || place === 0) return null;
  const vibe = a.vibes.length === 0 || b.vibes.length === 0 ? 1 : vibeScore(a.vibes, b.vibes);
  return scoreOf({ time, place, vibe, budget: budgetPair(a.budget, b.budget), overlapDays: overlap });
}

const top = <T,>(list: Match<T>[]) => list.sort((x, y) => y.score.total - x.score.total).slice(0, MATCH_RULES.limit);

/**
 * What the engine suggests for one intent: open Houses (join), groups forming (I'm in / Pass), people (Hi). `now` is passed in (no clock
 * here). People: only other users' active, visible intents – the caller passes only verified users' intents (Intent-Engine privacy).
 */
export function matchIntent(
  intent: Intent,
  pool: { houses: readonly MatchHouse[]; groups: readonly GroupForming[]; intents: readonly Intent[] },
  now: number,
): IntentMatches {
  const houses: Match<MatchHouse>[] = [];
  for (const h of pool.houses) {
    const score = scoreHouse(intent, h);
    if (score) houses.push({ kind: "house", item: h, score });
  }
  const groups: Match<GroupForming>[] = [];
  for (const g of pool.groups) {
    if (g.status !== "forming" || Date.parse(g.expiresAt) <= now || g.memberIds.includes(intent.userId) || g.passedBy?.includes(intent.userId)) continue;
    const score = scorePair(intent, g.criteria);
    if (score) groups.push({ kind: "group", item: g, score });
  }
  const people: Match<Intent>[] = [];
  const seen = new Set<string>();
  for (const other of pool.intents) {
    if (other.userId === intent.userId || other.status !== "active" || !other.visible || seen.has(other.userId)) continue;
    const score = scorePair(intent, other);
    if (score) {
      seen.add(other.userId);
      people.push({ kind: "person", item: other, score });
    }
  }
  return { houses: top(houses), groups: top(groups), people: top(people) };
}

/** A Stay as the matcher sees it. `price` and `openSpots` come from the app's own helpers (guestPrice, crewInOf) – the caller passes them. */
export function houseCandidateOf(stay: Stay, price: MatchHouse["price"], openSpots: number): MatchHouse {
  return {
    id: stay.id,
    city: stay.location?.city ?? stay.city,
    region: stay.region,
    country: stay.location?.country ?? "",
    startDate: stay.startDate,
    endDate: stay.endDate,
    vibe: stay.vibe,
    tags: stay.tags ?? [],
    price,
    openSpots,
  };
}

/** The crew's vote (DECISIONS.md "Villa: Host ODER Crew"): open until voteEndsAt, then the place with the most votes (a tie: the first
 *  added). `winner` null while open or without places. */
export function voteState(group: GroupForming, now: number): { open: boolean; winner: NonNullable<GroupForming["shortlist"]>[number] | null } {
  const list = group.shortlist ?? [];
  if (list.length === 0) return { open: false, winner: null };
  const open = !group.voteEndsAt || Date.parse(group.voteEndsAt) > now;
  if (open) return { open: true, winner: null };
  const winner = list.reduce((best, p) => (p.votes.length > best.votes.length ? p : best), list[0]);
  return { open: false, winner };
}

/** A group's state at `now`: crew once it has minYes, expired after expiresAt without. Pure – the store applies it. */
export function groupStateAt(group: GroupForming, now: number): GroupForming["status"] {
  if (group.status !== "forming") return group.status;
  if (group.memberIds.length >= GROUP_FORMING.minYes) return "crew";
  return Date.parse(group.expiresAt) <= now ? "expired" : "forming";
}

/** "Show my plans to others" (Settings › Privacy, CLAUDE.md "Intent im Profil + Sichtbarkeit"): unset = on. Off: the person is in no one's
 *  "People going your way", and others don't see their "Next:" on the profile. */
export const showsPlans = (user: { privacy?: { showPlans?: boolean } } | undefined | null) => user?.privacy?.showPlans !== false;

/** A person's next plan: the newest active intent with a month from `month` on ("YYYY-MM"). */
export function nextIntentOf(intents: readonly Intent[], userId: string, month: string): Intent | null {
  return intents.filter((i) => i.userId === userId && i.status === "active" && i.months.some((m) => m >= month)).toSorted((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ?? null;
}

/** How many other people's active intents match these criteria ("So far: 14 people want Southeast Asia in March"). */
export function matchingCount(criteria: GroupCriteria, intents: readonly Intent[], excludeUserId: string | null): number {
  const users = new Set<string>();
  for (const i of intents) {
    if (i.status !== "active" || (excludeUserId && i.userId === excludeUserId)) continue;
    if (scorePair(criteria, i)) users.add(i.userId || i.id);
  }
  return users.size;
}
