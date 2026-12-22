// Saved = watching (CLAUDE.md "Merken als Beobachten"): a House you saved tells you when something that matters to you changes – only 1 spot
// left, the price changed, someone joined, it's full (with 3 similar ones). Pure diff of two snapshots, no clock and no store: the bridge
// (components/notify/SavedWatchBridge) keeps the last snapshot per person and fires notify(). TODO(backend): a Cloud Function on a House
// document's update runs savedWatchEvents for everyone who saved it.
import type { NotifyEventKey } from "@/lib/data/notifications";

/** What a watcher remembers of a House. */
export interface WatchSnapshot {
  /** Spots taken by people who are in */
  filled: number;
  total: number;
  /** Price per person (with the service fee), in the House's currency – null when it has none */
  price: number | null;
  /** Who is in (host first) */
  crew: string[];
}

export interface WatchEvent {
  key: Extract<NotifyEventKey, "savedLastSpot" | "savedPriceChanged" | "savedJoined" | "savedFull">;
  /** For "savedJoined": who joined */
  userId?: string;
}

/**
 * What changed between the last snapshot and now – each at most once per change. A House that got full only says "full" (not "joined" and
 * "last spot" as well); the first snapshot (nothing remembered yet) says nothing.
 */
export function savedWatchEvents(before: WatchSnapshot | undefined, now: WatchSnapshot): WatchEvent[] {
  if (!before) return [];
  const out: WatchEvent[] = [];
  const full = now.filled >= now.total;
  if (full && before.filled < before.total) return [{ key: "savedFull" }];
  const joined = now.crew.filter((id) => !before.crew.includes(id));
  if (joined.length > 0) out.push({ key: "savedJoined", userId: joined[0] });
  if (!full && now.total - now.filled === 1 && before.total - before.filled > 1) out.push({ key: "savedLastSpot" });
  if (before.price !== null && now.price !== null && before.price !== now.price) out.push({ key: "savedPriceChanged" });
  return out;
}
