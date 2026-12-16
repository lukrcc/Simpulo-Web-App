"use client";

// The creators' mock state (Admin › Marketing › Creators, CLAUDE.md "Marketing › Creators"): the seed in the first render (server and
// hydration – CLAUDE.md "Browser-only-Werte"), this browser's list and the edited format briefs (localStorage) after the mount. Only dev/demo
// keep it; later Firestore `creators/{id}` (admins only).
import { useSyncExternalStore } from "react";
import { USES_MOCK_DATA } from "@/lib/appMode";
import { DEFAULT_BRIEFS, MOCK_CREATORS, type Creator, type CreatorPlatform, type CreatorStatus } from "@/lib/data/admin/creators";
import { useHydrated } from "@/lib/useHydrated";

const KEY = "simpulo:mock:creators:v1";
type State = { creators: readonly Creator[]; briefs: Partial<Record<CreatorPlatform, string>> };
const SEED: State = { creators: USES_MOCK_DATA ? MOCK_CREATORS : [], briefs: {} };

let state: State | null = null;
const listeners = new Set<() => void>();

function load(): State {
  if (state) return state;
  try {
    const raw = USES_MOCK_DATA ? localStorage.getItem(KEY) : null;
    state = raw ? { ...SEED, ...(JSON.parse(raw) as Partial<State>) } : SEED;
  } catch {
    state = SEED;
  }
  return state;
}

function save(next: State) {
  state = next;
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

function useState_(): State {
  const hydrated = useHydrated();
  const live = useSyncExternalStore(subscribe, load, () => SEED);
  return hydrated ? live : SEED;
}

export const useCreators = (): readonly Creator[] => useState_().creators;

/** A platform's format brief: the edited one, else the default. */
export function useBrief(platform: CreatorPlatform): string {
  return useState_().briefs[platform] ?? DEFAULT_BRIEFS[platform];
}

export function setCreatorStatus(id: string, status: CreatorStatus) {
  const s = load();
  save({ ...s, creators: s.creators.map((c) => (c.id === id ? { ...c, status } : c)) });
}

export function setBrief(platform: CreatorPlatform, text: string) {
  const s = load();
  save({ ...s, briefs: { ...s.briefs, [platform]: text } });
}
