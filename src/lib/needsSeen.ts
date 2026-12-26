import type { NeedEntry } from "@/lib/useNeedEntries";

/**
 * "New" Needs-you entries (CLAUDE.md "Houses-Badge = neue Needs-you-Einträge"), pure: the Houses badge counts entries that are new since
 * the Houses tab was last opened (`UserSettings.lastSeenNeedsAt`, with the entries as they were then – `seenNeeds`, key → signature).
 * New = it wasn't there, it changed (a new request in the same bundle, another amount), or it became overdue since. Counted per entry
 * (bundled requests are ONE), never per person.
 */
export function needSignature(entry: NeedEntry): string {
  const n = entry.need;
  if (!n) return entry.key;
  if (n.kind === "joinRequest") return `joinRequest:${n.userIds.toSorted().join(",")}`;
  if (n.kind === "pay") return `pay:${n.amount}:${n.currency}`;
  if (n.kind === "confirmPaid") return `confirmPaid:${n.count}`;
  return n.kind;
}

/** When an entry with this deadline becomes overdue (a plain date: after its day). */
function overdueAt(due: string): number {
  return due.length === 10 ? Date.parse(`${due}T00:00:00Z`) + 86_400_000 : Date.parse(due);
}

export function isNewNeed(entry: NeedEntry, seenAt: string | undefined, seen: Record<string, string> | undefined, nowMs: number): boolean {
  if (!seenAt || !seen) return true;
  const before = seen[entry.key];
  if (before === undefined || before !== needSignature(entry)) return true;
  if (entry.due) {
    const at = overdueAt(entry.due);
    if (Number.isFinite(at) && at <= nowMs && at > Date.parse(seenAt)) return true;
  }
  return false;
}

/** The entries as they are now – saved when the Houses tab opens. */
export function needsSnapshot(entries: NeedEntry[]): Record<string, string> {
  return Object.fromEntries(entries.map((e) => [e.key, needSignature(e)]));
}
