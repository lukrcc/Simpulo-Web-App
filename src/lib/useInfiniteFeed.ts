"use client";

// Explore's endless feed (CLAUDE.md "Explore – endloses Scrollen"): batches of EXPLORE_BATCH, the next one asked for by fetchExplorePage when a
// sentinel ~600px before the list's end comes into view. A new `resetKey` (another filter, the All · Open · Ideas view) starts at batch 1 again.
// The first batch renders at once (also on the server). What's loaded is kept as keys, so the items stay live with the store. `restore` sets
// a remembered number of batches (back from a House) without a round-trip.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { EXPLORE_BATCH, fetchExplorePage } from "./data/explorePage";

/** How far before the list's end the next batch starts loading. */
export const PRELOAD_MARGIN_PX = 600;

type State = { key: string; keys: string[] | null; fresh: ReadonlySet<string>; loading: boolean; error: boolean };

export function useInfiniteFeed<T>({ list, keyOf, resetKey, batch = EXPLORE_BATCH }: { list: readonly T[]; keyOf: (item: T) => string; resetKey: string; batch?: number }) {
  const [state, setState] = useState<State>({ key: resetKey, keys: null, fresh: new Set(), loading: false, error: false });
  if (state.key !== resetKey) setState({ key: resetKey, keys: null, fresh: new Set(), loading: false, error: false });
  // A batch arriving for a list that has been reset since is dropped.
  const current = useRef(resetKey);
  useEffect(() => {
    current.current = resetKey;
  }, [resetKey]);

  const byKey = useMemo(() => new Map(list.map((item) => [keyOf(item), item])), [list, keyOf]);
  const items = state.keys === null ? list.slice(0, batch) : state.keys.map((key) => byKey.get(key)).filter((item): item is T => item !== undefined);
  const hasMore = items.length < list.length;
  const busy = useRef(false);

  const loadMore = useCallback(async () => {
    if (busy.current || !hasMore) return;
    busy.current = true;
    const key = resetKey;
    const loaded = items.map(keyOf);
    setState((s) => ({ ...s, loading: true, error: false }));
    try {
      const page = await fetchExplorePage(loaded.at(-1) ?? null, { key, source: list, keyOf, limit: batch });
      if (current.current !== key) return;
      const added = page.items.map(keyOf);
      setState({ key, keys: [...loaded, ...added], fresh: new Set(added), loading: false, error: false });
    } catch {
      if (current.current === key) setState((s) => ({ ...s, loading: false, error: true }));
    } finally {
      busy.current = false;
    }
  }, [hasMore, resetKey, items, keyOf, list, batch]);

  /** Back from a House: the same number of items at once (no round-trip – they were loaded before). */
  const restore = useCallback(
    (key: string, count: number) => setState({ key, keys: list.slice(0, Math.max(batch, count)).map(keyOf), fresh: new Set(), loading: false, error: false }),
    [list, keyOf, batch],
  );

  // The sentinel: in view (with the margin) – the next batch. After a batch, if it's still in view (a tall window), once more.
  const [sentinel, setSentinel] = useState<HTMLElement | null>(null);
  const near = useCallback(() => sentinel !== null && sentinel.getBoundingClientRect().top < window.innerHeight + PRELOAD_MARGIN_PX, [sentinel]);
  useEffect(() => {
    if (!sentinel || !hasMore || state.error) return;
    const io = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && void loadMore(), { rootMargin: `0px 0px ${PRELOAD_MARGIN_PX}px 0px` });
    io.observe(sentinel);
    return () => io.disconnect();
  }, [sentinel, hasMore, state.error, loadMore]);
  useEffect(() => {
    if (state.loading || state.error || !hasMore || state.keys === null) return;
    const frame = requestAnimationFrame(() => near() && void loadMore());
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only once a batch has landed
  }, [state.keys]);

  return {
    items,
    total: list.length,
    hasMore,
    loading: state.loading,
    error: state.error,
    loadMore,
    restore,
    /** The batch that came last: it fades in */
    fresh: state.fresh,
    /** Put on the element ~600px before the list's end */
    sentinelRef: setSentinel,
  };
}
