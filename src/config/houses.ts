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
