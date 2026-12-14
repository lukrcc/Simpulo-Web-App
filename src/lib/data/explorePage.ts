// Explore's endless feed, one batch at a time (CLAUDE.md "Explore – endloses Scrollen"). The UI only ever asks fetchExplorePage(cursor, filters)
// for the next batch – it never needs the whole list. Today the source is the list the browser already has (the mock, and the Suggested Houses
// from lib/data/suggestedHouses.ts – a static file, never a database); later Firestore answers the same call with
// query(houses, where(…filters), orderBy(…), startAfter(cursor), limit(n)) and the count from getCountFromServer – nothing in the UI changes.
import { isOnline } from "@/lib/useOnline";
import { loadPage } from "./index";
import type { Page } from "./paging";

/** A batch of the feed. */
export const EXPLORE_BATCH = 24;

export interface ExplorePageFilters<T> {
  /** The filters and view as one key (the URL's query + All · Open · Ideas) – what Firestore's query will be built from */
  key: string;
  /** The ordered list the mock pages through (Firestore: the query itself) */
  source: readonly T[];
  keyOf: (item: T) => string;
  limit?: number;
}

/** The next batch after `cursor` (the last loaded item's key; null = the first). Fails without a connection (the feed shows "Retry"). */
export async function fetchExplorePage<T>(cursor: string | null, filters: ExplorePageFilters<T>): Promise<Page<T>> {
  if (typeof navigator !== "undefined" && !isOnline()) throw new Error("offline");
  // The data layer pages it (the mock after a short delay, like a round-trip).
  return loadPage(filters.source, filters.keyOf, { cursor, limit: filters.limit ?? EXPLORE_BATCH });
}
