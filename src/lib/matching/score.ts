// The ONE matching function (CLAUDE.md "Matching-Logik zentral"): pure – no UI, no store, no clock – so it can move 1:1 into a Firebase Cloud
// Function. Two sides (a search and a search, or a search and a House) in one shape, MatchSide; adapters build it (lib/matching/sides.ts).
// Hard filters first (ok = false if one fails), then points (config/matching.ts), then short human reasons, the strongest first.
import { DURATION_STEP_LEVEL, LENGTH_LEVELS, MATCH_POINTS as P, MAX_REASONS } from "@/config/matching";
import { isInterestKey } from "@/lib/data/taxonomy";
import { tEn } from "@/lib/i18n/translate";

export type Vibe3 = "own" | "balanced" | "together";

export interface MatchSide {
  kind: "search" | "house";
  /** Place ids – empty: anywhere. `placeLabels` in the same order for the reasons. */
  placeIds: string[];
  placeLabels?: string[];
  /** "YYYY-MM" – empty: flexible */
  months: string[];
  /** A length level 0–4 (LENGTH_LEVELS) – null: no answer */
  lengthLevel: number | null;
  /** A person a month, EUR; max null = open – null: flexible */
  budget?: { min: number; max: number | null } | null;
  /** Language names ("English") or codes ("en") – empty: no answer */
  languages?: string[];
  /** Wants (search) / is (house) women only */
  womenOnly?: boolean;
  /** The person's gender (a search) */
  gender?: "woman" | "man" | "other" | null;
  people: string[];
  activities: string[];
  sports?: string[];
  /** "What are you into?" – tag keys (lib/data/taxonomy INTERESTS) or own words */
  interests?: string[];
  vibe?: Vibe3 | null;
  creator?: { formats: string[]; size: string | null } | null;
  workHours?: string[];
}

export interface MatchResult {
  ok: boolean;
  score: number;
  reasons: string[];
}

const SIZES = ["<1k", "1-10k", "10-100k", "100k+"];
const VIBES: Vibe3[] = ["own", "balanced", "together"];
const LANG_CODES: Record<string, string> = { en: "english", de: "german", es: "spanish", fr: "french", pt: "portuguese", it: "italian", nl: "dutch", th: "thai", id: "indonesian", vi: "vietnamese", ru: "russian", pl: "polish", ja: "japanese", ko: "korean", zh: "chinese", ar: "arabic", hi: "hindi", tr: "turkish", he: "hebrew", sv: "swedish" };

const lang = (l: string) => LANG_CODES[l.toLowerCase()] ?? l.toLowerCase();
const shared = <T,>(a: readonly T[] = [], b: readonly T[] = []) => a.filter((x) => b.includes(x));

/** A number of nights on the length levels. */
export function lengthLevelOfNights(nights: number): number {
  return LENGTH_LEVELS.find((l) => nights <= l.maxNights)?.level ?? 4;
}
/** A duration step (Start a House's / a search's) on the length levels – null without one. */
export function lengthLevelOfStep(step: string | null | undefined): number | null {
  return step ? (DURATION_STEP_LEVEL[step] ?? null) : null;
}

/** "Feb" for "2027-02". */
const monthWord = (m: string) => new Intl.DateTimeFormat("en", { month: "short", timeZone: "UTC" }).format(new Date(`${m}-01T00:00:00Z`));

/** Whether two sides match, how well (points) and why (strongest reasons first). */
export function matchScore(a: MatchSide, b: MatchSide): MatchResult {
  const fail: MatchResult = { ok: false, score: 0, reasons: [] };
  // ── Hard filters ──
  const months = a.months.length === 0 ? b.months : b.months.length === 0 ? a.months : shared(a.months, b.months);
  if (a.months.length > 0 && b.months.length > 0 && months.length === 0) return fail;
  if (a.lengthLevel !== null && b.lengthLevel !== null && Math.abs(a.lengthLevel - b.lengthLevel) > 1) return fail;
  const places = shared(a.placeIds, b.placeIds);
  if (a.placeIds.length > 0 && b.placeIds.length > 0 && places.length === 0) return fail;
  if (a.budget && b.budget && !(a.budget.min <= (b.budget.max ?? Infinity) && b.budget.min <= (a.budget.max ?? Infinity))) return fail;
  const langs = shared((a.languages ?? []).map(lang), (b.languages ?? []).map(lang));
  if ((a.languages?.length ?? 0) > 0 && (b.languages?.length ?? 0) > 0 && langs.length === 0) return fail;
  // Women only: a search that wants it meets only a women-only House or a woman; a side that is/wants it takes only a woman.
  if (a.womenOnly && (b.kind === "house" ? !b.womenOnly : b.gender !== "woman")) return fail;
  if (b.womenOnly && a.gender !== "woman") return fail;

  // ── Points and reasons ──
  const reasons: { weight: number; text: string }[] = [];
  let score = 0;
  const add = (points: number, text?: string) => {
    score += points;
    if (text) reasons.push({ weight: points, text });
  };
  const cats = shared(a.people.filter((k) => k !== "open"), b.people.filter((k) => k !== "open"));
  for (const k of cats) add(P.category, tEn(`matching.reasons.category.${k}` as "matching.reasons.category.creators"));
  // "Open to all" counts, but says nothing under a card (CLAUDE.md "Find people – Ergebnis und Budget"): no reason line.
  if (a.people.includes("open") || b.people.includes("open")) add(P.openToAll);
  if (a.vibe && b.vibe) {
    const gap = Math.abs(VIBES.indexOf(a.vibe) - VIBES.indexOf(b.vibe));
    if (gap === 0) add(P.vibeSame, tEn(`matching.reasons.vibe.${a.vibe}`));
    else if (gap === 1) add(P.vibeNeighbour);
  }
  const acts = shared(a.activities, b.activities);
  for (const k of acts) add(P.activity, tEn(`matching.reasons.activity.${k}` as "matching.reasons.activity.food"));
  for (const k of shared(a.sports, b.sports)) add(P.activity, tEn(`matching.reasons.sport.${k}` as "matching.reasons.sport.surf"));
  // The tags (sports counted above are left out here, so nothing scores twice).
  const sportsShared = shared(a.sports, b.sports) as string[];
  for (const k of shared(a.interests, b.interests)) {
    if (sportsShared.includes(k)) continue;
    add(P.interest, isInterestKey(k) ? tEn(`matching.reasons.into.${k}`) : tEn("matching.reasons.intoCustom", { interest: k }));
  }
  if (a.creator?.size && b.creator?.size && Math.abs(SIZES.indexOf(a.creator.size) - SIZES.indexOf(b.creator.size)) <= 1) add(P.creatorSize, tEn("matching.reasons.creatorSize"));
  if (shared(a.creator?.formats, b.creator?.formats).length > 0) add(P.creatorFormat, tEn("matching.reasons.creatorFormat"));
  if (shared(a.workHours, b.workHours).length > 0) add(P.workHours, tEn("matching.reasons.workHours"));
  // Where and when – no points (they're filters), but the most human reason: "Both in Canggu in Feb".
  const placeLabel = places.length ? (a.placeLabels?.[a.placeIds.indexOf(places[0])] ?? b.placeLabels?.[b.placeIds.indexOf(places[0])]) : undefined;
  const month = a.months.length && b.months.length ? months[0] : undefined;
  if (placeLabel && month) reasons.push({ weight: 25, text: tEn("matching.reasons.placeMonth", { place: placeLabel, month: monthWord(month) }) });
  else if (placeLabel) reasons.push({ weight: 12, text: tEn("matching.reasons.place", { place: placeLabel }) });
  else if (month) reasons.push({ weight: 12, text: tEn("matching.reasons.month", { month: monthWord(month) }) });

  return { ok: true, score, reasons: reasons.toSorted((x, y) => y.weight - x.weight).slice(0, MAX_REASONS).map((r) => r.text) };
}
