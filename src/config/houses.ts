// The flowing House (CLAUDE.md "Fließendes House"): a House is rooms, each with its own stays – people come and go, free windows can be
// requested. The rules in one place (lib/houses/rules.ts reads them); change them here.
export const HOUSE_RULES = {
  /** A stay is at least this many days */
  minStayDays: 21,
  /** …and overlaps at least this many days… */
  minOverlapDays: 14,
  /** …with at least this many others (host included) */
  minOverlapPeople: 2,
  /** This many days before a round starts: fewer confirmed rooms than its minRoomsToStart → the host decides (start anyway or cancel) */
  startCheckDaysBefore: 7,
  /** This many days before a round ends: the host is asked "Keep the House going?" (extend · pass the keys · end) */
  handoverAskDaysBefore: 28,
  /** A round without its own minimum starts with this many confirmed rooms */
  minRoomsToStart: 3,
} as const;

// Price per room by tier (CLAUDE.md "Preis pro Zimmer über Stufen"): each place pays rent × (factor × days) ÷ Σ(factor × days of every
// occupied place) – the shares always add up to the whole rent. The cap per tier = factor × the cap's base. A shared room sleeps
// SHARED_ROOM_BEDS, each person at the shared factor. The factors are set in Admin › System › Einstellungen (AdminData.roomFactors).
export const ROOM_TIERS = ["cozy", "standard", "best", "shared"] as const;
export type RoomTier = (typeof ROOM_TIERS)[number];
export const ROOM_FACTORS: Record<RoomTier, number> = { cozy: 0.85, standard: 1, best: 1.15, shared: 0.6 };
export const SHARED_ROOM_BEDS = 2;
export const ROOM_FEATURES = ["bath", "balcony", "ac"] as const;
export type RoomFeature = (typeof ROOM_FEATURES)[number];
/** Open a House: rooms per House. */
export const ROOM_COUNT = { min: 1, max: 12 } as const;
