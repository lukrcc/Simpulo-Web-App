"use client";

// Explore's curation as mock state (CLAUDE.md "Explore-Kuration"): the start configuration in the first render (server and hydration –
// CLAUDE.md "Browser-only-Werte"), this browser's (localStorage) after the mount. Read by Admin › Explore-Kuration and by Explore.
import { useSyncExternalStore } from "react";
import { USES_MOCK_DATA } from "@/lib/appMode";
import { DEFAULT_CURATION, type ExploreCuration } from "@/lib/data/exploreCuration";
import { useHydrated } from "@/lib/useHydrated";

const KEY = "simpulo:mock:explore-curation:v1";

let state: ExploreCuration | null = null;
const listeners = new Set<() => void>();

function load(): ExploreCuration {
  if (state) return state;
  try {
    const raw = USES_MOCK_DATA ? localStorage.getItem(KEY) : null;
    state = raw ? (JSON.parse(raw) as ExploreCuration) : DEFAULT_CURATION;
  } catch {
    state = DEFAULT_CURATION;
  }
  return state;
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useExploreCuration(): ExploreCuration {
  const hydrated = useHydrated();
  const live = useSyncExternalStore(subscribe, load, () => DEFAULT_CURATION);
  return hydrated ? live : DEFAULT_CURATION;
}

export function saveExploreCuration(next: ExploreCuration) {
  state = next;
  if (USES_MOCK_DATA) {
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // Private mode or full: it lives for this visit.
    }
  }
  for (const l of listeners) l();
}

/** Back to the start configuration. */
export function resetExploreCuration() {
  saveExploreCuration(DEFAULT_CURATION);
}
