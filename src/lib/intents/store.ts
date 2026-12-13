"use client";

// The intents' mock store (CLAUDE.md "Intent als Datenmodell"): the mock data plus what this browser changed, in localStorage (try/catch).
// Hydration-safe: the first render – server and hydration – gets the mock data only; the saved state is read after the mount (useHydrated,
// CLAUDE.md "Hydration"). Production: empty until the backend (TODO(firestore): `intents`, `groupsForming`). No UI uses it yet.
import { useSyncExternalStore } from "react";
import { USES_MOCK_DATA } from "@/lib/appMode";
import { useHydrated } from "@/lib/useHydrated";
import { readDevSetting } from "@/lib/devSettings";
import { GROUP_FORMING, groupStateAt } from "./match";
import { MOCK_GROUPS_FORMING, MOCK_INTENTS } from "./mock";
import type { GroupForming, Intent, ShortlistPlace } from "./types";

const KEY = "simpulo:mock:intents:v1";

export interface IntentState {
  intents: readonly Intent[];
  groups: readonly GroupForming[];
}

const SEED: IntentState = USES_MOCK_DATA ? { intents: MOCK_INTENTS, groups: MOCK_GROUPS_FORMING } : { intents: [], groups: [] };

let state: IntentState | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

/** "Daten: Launch" (CLAUDE.md "Daten: Test / Launch"): no invented plans or groups – empty, and nothing saved over the Test data. */
const launchData = () => USES_MOCK_DATA && readDevSetting("dataMode") === "launch";

function load(): IntentState {
  if (state) return state;
  state = SEED;
  if (!USES_MOCK_DATA) return state;
  if (launchData()) return (state = { intents: [], groups: [] });
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      const saved = JSON.parse(raw) as Partial<IntentState>;
      if (Array.isArray(saved.intents) && Array.isArray(saved.groups)) state = { intents: saved.intents, groups: saved.groups };
    }
  } catch {
    // Private window, blocked storage, broken JSON: the seed.
  }
  return state;
}

function save(next: IntentState) {
  state = next;
  if (USES_MOCK_DATA && !launchData()) {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      // Not saved – this tab still has it.
    }
  }
  emit();
}

/** The intents and groups: the seed in the first render, this browser's state after the mount. */
export function useIntentState(): IntentState {
  const hydrated = useHydrated();
  const live = useSyncExternalStore(subscribe, load, () => SEED);
  return hydrated ? live : SEED;
}

/** Add or replace one intent (by id). */
export function saveIntent(intent: Intent) {
  const s = load();
  save({ ...s, intents: [...s.intents.filter((i) => i.id !== intent.id), intent] });
}

/** Change an intent's status (matched, expired). */
export function setIntentStatus(id: string, status: Intent["status"]) {
  const s = load();
  save({ ...s, intents: s.intents.map((i) => (i.id === id ? { ...i, status } : i)) });
}

/** Add or replace one group forming. */
export function saveGroup(group: GroupForming) {
  const s = load();
  save({ ...s, groups: [...s.groups.filter((g) => g.id !== group.id), group] });
}

/** "I'm in" / "Pass": add or take away a member; the group turns into a crew at GROUP_FORMING.minYes. */
export function answerGroup(groupId: string, userId: string, yes: boolean, now: number) {
  const s = load();
  save({
    ...s,
    groups: s.groups.map((g) => {
      if (g.id !== groupId || g.status !== "forming") return g;
      const memberIds = yes ? [...new Set([...g.memberIds, userId])] : g.memberIds.filter((m) => m !== userId);
      const next = { ...g, memberIds };
      return { ...next, status: groupStateAt(next, now) };
    }),
  });
}

/** "Pass": the group is gone for this person (CLAUDE.md "I'm in → Crew in the making"). */
export function passGroup(groupId: string, userId: string) {
  const s = load();
  save({ ...s, groups: s.groups.map((g) => (g.id === groupId ? { ...g, passedBy: [...new Set([...(g.passedBy ?? []), userId])] } : g)) });
}

/** A member adds a place to the crew's shortlist; the first one starts the 48 h vote. */
export function addShortlistPlace(groupId: string, place: Omit<ShortlistPlace, "id" | "votes" | "addedAt">, now: number) {
  const s = load();
  save({
    ...s,
    groups: s.groups.map((g) => {
      if (g.id !== groupId || !g.memberIds.includes(place.addedBy)) return g;
      const at = new Date(now).toISOString();
      const entry: ShortlistPlace = { ...place, id: `sp-${(g.shortlist?.length ?? 0) + 1}-${now.toString(36)}`, addedAt: at, votes: [] };
      return { ...g, shortlist: [...(g.shortlist ?? []), entry], voteEndsAt: g.voteEndsAt ?? new Date(now + GROUP_FORMING.voteHours * 3_600_000).toISOString() };
    }),
  });
}

/** One vote per member over all places; voting again moves it; while the vote is open. */
export function voteShortlist(groupId: string, placeId: string, userId: string, now: number) {
  const s = load();
  save({
    ...s,
    groups: s.groups.map((g) => {
      if (g.id !== groupId || !g.memberIds.includes(userId) || (g.voteEndsAt && Date.parse(g.voteEndsAt) <= now)) return g;
      return { ...g, shortlist: (g.shortlist ?? []).map((p) => ({ ...p, votes: p.id === placeId ? [...new Set([...p.votes, userId])] : p.votes.filter((v) => v !== userId) })) };
    }),
  });
}

/** Expire groups past their 7 days without enough yeses (the clock passes `now`; later a scheduled function). */
export function settleGroups(now: number) {
  const s = load();
  let changed = false;
  const groups = s.groups.map((g) => {
    const status = groupStateAt(g, now);
    if (status === g.status) return g;
    changed = true;
    return { ...g, status };
  });
  if (changed) save({ ...s, groups });
}

/** Back to the seed (Dev-Menü "Reset mock data" can call it). */
export function resetIntents() {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
  state = null;
  emit();
}
