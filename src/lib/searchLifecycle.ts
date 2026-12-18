"use client";

// A Find-my-people search as a lasting state (CLAUDE.md "Find my people – Suche als Zustand"): searching · paused · found · expired.
//   found – by itself once you're in a House that fits it (host, or your request accepted / paid) – also one started from it
//   expired – all its months are over; removed EXPIRED_KEEP_DAYS later
//   paused – by hand (the search's menu); Resume makes it searching again
// "N new": the matching open Houses beyond the ones seen when its result was last opened (seenHouseIds), never the hidden ("Not for me").
// ONE hook for the start cards in /go, the You tab's "Searching" and Needs you – no copies of the searches.
import { useEffect, useMemo } from "react";
import { getVisibleHouses } from "@/lib/data/visibleHouses";
import { fitsSearch, matchingHouses } from "@/lib/findMatch";
import { deleteFindSearch, saveFindSearch, useFindSearches, type FindSearch, type SearchStatus } from "@/lib/findSearches";
import { usePlatformPhase } from "@/config/platform";
import { useStore } from "@/lib/store";
import type { Stay } from "@/lib/types";

/** An expired search stays this long, then it's gone. */
export const EXPIRED_KEEP_DAYS = 14;

export interface SearchState {
  search: FindSearch;
  status: SearchStatus;
  /** The open Houses that fit now, without the hidden ones */
  houses: Stay[];
  /** Of those, the ones not seen yet */
  fresh: Stay[];
}

/** The live status (pure): a stored "found" stays; all months over → expired; paused stays paused; in a fitting House → found. */
export function statusOf(s: FindSearch, today: string, mine: readonly Stay[]): SearchStatus {
  const thisMonth = today.slice(0, 7);
  if (s.status === "found") return "found";
  if (s.months.length > 0 && s.months.every((m) => m < thisMonth)) return "expired";
  if (s.expiresAt && s.expiresAt < today) return "expired";
  if (s.status === "paused") return "paused";
  if (mine.some((st) => fitsSearch(st, s))) return "found";
  return "searching";
}

/** The person's searches with their status and "N new" – empty in the first render (they live in this browser). */
export function useSearchStates(today: string | null): SearchState[] {
  const store = useStore();
  const me = store.currentUserId;
  const phase = usePlatformPhase();
  const searches = useFindSearches(me);
  // The Houses you're in – hosting one you started, or your request accepted – each with when you got in; one after the search was saved
  // is its find.
  const mine = useMemo(() => {
    if (!me) return [];
    const out: { stay: Stay; at: string }[] = [];
    for (const st of store.stays) {
      if (st.isExample) continue;
      if (st.hostId === me) out.push({ stay: st, at: st.createdAt });
      const req = store.joinRequests.find((r) => r.stayId === st.id && r.userId === me && r.status === "accepted");
      if (req) out.push({ stay: st, at: req.createdAt });
    }
    return out;
  }, [store.stays, store.joinRequests, me]);
  const states = useMemo(() => {
    if (!today) return [];
    const visible = getVisibleHouses(store.stays, phase);
    return searches.map((s) => {
      const hidden = new Set(s.hiddenHouseIds ?? []);
      const houses = matchingHouses(visible, s, today).filter((st) => !hidden.has(st.id));
      const seen = s.seenHouseIds ? new Set(s.seenHouseIds) : null;
      const status = statusOf(s, today, mine.filter((m) => m.at >= s.createdAt).map((m) => m.stay));
      // Before its first opening with the new record: nothing is "new".
      const fresh = status === "searching" && seen ? houses.filter((st) => !seen.has(st.id)) : [];
      return { search: s, status, houses, fresh };
    });
  }, [searches, today, store.stays, phase, mine]);

  // Keep what changed by itself: found / expired saved once (with when it expired); an expired one deleted after EXPIRED_KEEP_DAYS.
  const gone = (s: FindSearch) => Boolean(today && s.expiredAt && Date.parse(today) - Date.parse(s.expiredAt) > EXPIRED_KEEP_DAYS * 86_400_000);
  useEffect(() => {
    if (!today) return;
    for (const { search: s, status } of states) {
      if (gone(s)) deleteFindSearch(s.id);
      else if (status === "found" && s.status !== "found") saveFindSearch({ ...s, status: "found" });
      else if (status === "expired" && !s.expiredAt) saveFindSearch({ ...s, status: "expired", expiredAt: today });
    }
  }, [states, today]); // eslint-disable-line react-hooks/exhaustive-deps -- gone reads today only
  return states.filter(({ search: s }) => !gone(s));
}
