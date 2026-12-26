"use client";

import { isNewNeed } from "@/lib/needsSeen";
import { settingsOf, useStore, unreadThreadCount } from "@/lib/store";
import { useNeedEntries } from "@/lib/useNeedEntries";
import { useNow } from "@/lib/useNow";

/**
 * The badges, in ONE place (CLAUDE.md "Nachrichten vs. Aufgaben vs. House-Seite"):
 *   messages – unread CONVERSATIONS only (CLAUDE.md "In-App-Benachrichtigungen"): one per chat, however many lines; the Simpulo thread never counts
 *   manage   – the Houses tab: Needs-you entries NEW since the tab was last opened (CLAUDE.md "Houses-Badge = neue Needs-you-Einträge",
 *              lib/needsSeen.ts) – come in, changed, or overdue since; one per entry (bundled requests are one). Opening the tab clears it.
 * Read after the mount (the clock) – the first render is 0, like the server's.
 */
export function useNavBadges(): { messages: number; manage: number } {
  const store = useStore();
  const entries = useNeedEntries();
  const now = useNow();
  if (!store.currentUserId || now === null) return { messages: 0, manage: 0 };
  // Never throw in the nav: a count that can't be read is 0.
  let messages = 0;
  try {
    messages = unreadThreadCount(store);
  } catch {
    messages = 0;
  }
  const settings = settingsOf(store.users.find((u) => u.id === store.currentUserId));
  const manage = entries.filter((e) => isNewNeed(e, settings.lastSeenNeedsAt, settings.seenNeeds, now)).length;
  return { messages, manage };
}
