// The matching's weights and steps (CLAUDE.md "Matching-Logik zentral"): structure only – the function is lib/matching/score.ts.

/** Points for what two sides share. */
export const MATCH_POINTS = {
  /** Each shared people category (Creators, Founders …) */
  category: 30,
  /** "Open to all" on either side fits everyone */
  openToAll: 10,
  /** The same house vibe … */
  vibeSame: 15,
  /** … or a neighbouring one (own ↔ balanced ↔ together) */
  vibeNeighbour: 7,
  /** Each shared activity (and each shared sport) */
  activity: 5,
  /** Each shared tag of "What are you into?" (Surf, Startups, Yoga …) */
  interest: 5,
  /** The same or a neighbouring creator size */
  creatorSize: 15,
  /** At least one shared creator format */
  creatorFormat: 10,
  /** Work hours overlapping (Remote workers) */
  workHours: 10,
} as const;

/** The length levels (Find people's How long): a stay matches the same level or a neighbouring one. Nights → level. */
export const LENGTH_LEVELS = [
  { level: 0, maxNights: 5 }, // a weekend
  { level: 1, maxNights: 18 }, // 1–2 weeks
  { level: 2, maxNights: 45 }, // about a month
  { level: 3, maxNights: 100 }, // 2–3 months
  { level: 4, maxNights: Infinity }, // longer
] as const;

/** Start a House's duration steps on those levels. */
export const DURATION_STEP_LEVEL: Record<string, number> = { weekend: 0, w1: 1, w2: 1, w3: 2, m1: 2, w6: 2, m2: 3, m3: 3, m4: 4, m6: 4 };

/** At most this many reasons are returned, strongest first. */
export const MAX_REASONS = 3;
