import type { OptionalCategory } from "./notifications";

/**
 * Settings › Notifications (CLAUDE.md "Settings › Notifications – stark vereinfacht"): five rows, two channels (Push · Email). In-app is always
 * on. Each row writes the older keys it replaces – the notify catalogue keeps reading them (`groups` in UserSettings.notifications) – and the
 * side switches Settings sets with it:
 *   matches – "Group forming", "Matching Houses" (intentAlerts.groups/houses ← push), "Weekly update" (intentAlerts.weekly ← email), "New Houses
 *             for your searches" (nearby)
 *   people  – Your people (people), its email consent (emailConsent.people ← email)
 *   tips    – House tips (arc), Product news (news), "New Houses and Simpulo news" (emailConsent.news ← email), "Tips about your Houses and
 *             profile" (emailConsent.lifecycle ← email)
 * The separate "Email" and "Your plans" groups are gone.
 */
export type NotifyRowId = "bookings" | "messages" | "matches" | "people" | "tips";
export interface NotifyRowDef {
  id: NotifyRowId;
  /** Always on – a lock instead of switches */
  locked?: boolean;
  groups: OptionalCategory[];
}

export const NOTIFY_ROWS: readonly NotifyRowDef[] = [
  { id: "bookings", locked: true, groups: [] },
  { id: "messages", groups: ["messages"] },
  { id: "matches", groups: ["nearby"] },
  { id: "people", groups: ["people"] },
  { id: "tips", groups: ["arc", "news"] },
];
