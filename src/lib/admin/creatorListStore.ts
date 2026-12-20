"use client";

// The creator list's mock state (Admin › Marketing › Creator-Liste): the seed in the first render, this browser's list after the mount
// (localStorage, dev/demo only). Later Firestore `creatorList/{id}` (admins only).
import { useSyncExternalStore } from "react";
import { USES_MOCK_DATA } from "@/lib/appMode";
import { MOCK_CREATOR_LIST, type CreatorListEntry } from "@/lib/data/creatorList";
import { useHydrated } from "@/lib/useHydrated";

const KEY = "simpulo:mock:creator-list:v1";
const SEED: readonly CreatorListEntry[] = USES_MOCK_DATA ? MOCK_CREATOR_LIST : [];
let list: readonly CreatorListEntry[] | null = null;
const listeners = new Set<() => void>();

function load(): readonly CreatorListEntry[] {
  if (list) return list;
  try {
    const raw = USES_MOCK_DATA ? localStorage.getItem(KEY) : null;
    list = raw ? (JSON.parse(raw) as CreatorListEntry[]) : SEED;
  } catch {
    list = SEED;
  }
  return list;
}

function save(next: readonly CreatorListEntry[]) {
  list = next;
  if (USES_MOCK_DATA) {
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // Private mode or full: the change lives for this visit.
    }
  }
  for (const l of listeners) l();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useCreatorList(): readonly CreatorListEntry[] {
  const hydrated = useHydrated();
  const live = useSyncExternalStore(subscribe, load, () => SEED);
  return hydrated ? live : SEED;
}

export function upsertCreatorEntry(entry: CreatorListEntry) {
  const now = load();
  save(now.some((e) => e.id === entry.id) ? now.map((e) => (e.id === entry.id ? entry : e)) : [...now, entry]);
}

export function removeCreatorEntry(id: string) {
  save(load().filter((e) => e.id !== id));
}
