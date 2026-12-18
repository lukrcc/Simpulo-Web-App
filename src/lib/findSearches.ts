"use client";

// Find my people's saved searches (CLAUDE.md "Find my people – Ablauf und Ergebnis"): every search one reaches the result of is saved by
// itself; several may stand side by side (like Start a House's drafts). The shape is Start a House's (place, flexible months, how long,
// themes, vibe) so "Start it together" fills a House with it. In this browser while it's a mock (localStorage, try/catch); later the account.
// Never read in the first render: useFindSearches is empty until after the mount.
import type { CreatorInfo, Filming } from "@/lib/creator";
import { normalizeLayers, taxonomyOf, type ActivityKey, type PeopleKey } from "@/lib/data/taxonomy";
import { useSyncExternalStore } from "react";
import type { DurationStepKey } from "@/config/durations";
import type { Vibe } from "@/lib/mock";

export type SearchStatus = "searching" | "paused" | "found" | "expired";

export const FIND_SEARCHES_KEY = "simpulo:find-searches:v1";

export interface FindSearch {
  id: string;
  /** Whose (null: signed out on this device) */
  ownerId: string | null;
  createdAt: string;
  updatedAt: string;
  /** Up to three places (ids of lib/data/places, their names) – empty: open to anywhere */
  location: { placeIds: string[]; labels: string[] };
  /** Always flexible months for now; empty: "I'm flexible" */
  datesMode: "flexible";
  months: string[];
  durationStep: DurationStepKey | null;
  themes: Vibe[];
  vibe: "own" | "balanced" | "together";
  /** "What kind of crew?" (Same focus / Mix it up) – unset: no preference */
  crewMix?: import("@/lib/crewProfile").CrewMix;
  /** The three layers (CLAUDE.md "Themes in drei Ebenen"); older searches are migrated from `themes` when read */
  people?: PeopleKey[];
  activities?: ActivityKey[];
  /** Only with the theme Creator (CLAUDE.md "Creator-Unterschritte"): the same shape as on a House */
  creator?: CreatorInfo;
  filming?: Filming;
  /** CLAUDE.md "Find people – Budget, Sprache, Zeitzone, Women only": the budget a person a month in EUR (unset = flexible) */
  budget?: import("@/lib/findPrefs").MonthlyBudget;
  /** Languages one speaks / wants in the House (English preselected) */
  languages?: string[];
  /** Women only (only offered when the profile says woman) */
  womenOnly?: boolean;
  /** Remote workers: when they work, and the browser's time zone it's meant in */
  workHours?: import("@/lib/findPrefs").WorkHours[];
  timeZone?: string;
  /** "What are you into?" – tag keys (lib/data/taxonomy INTERESTS) or own words */
  interests?: string[];
  /** Active: the sports (older searches – no longer asked; they count as tags) */
  sports?: import("@/lib/findPrefs").Sport[];
  /** How many matches (Houses + people) were there when it was last opened – what's beyond is "new" */
  seenCount: number;
  /** Its life (CLAUDE.md "Find my people – Suche als Zustand"): searching · paused · found · expired – lib/searchLifecycle.ts works out the
   *  live one (found and expired also by themselves); unset = searching */
  status?: SearchStatus;
  /** When it ran out (all its months over) – gone EXPIRED_KEEP_DAYS later */
  expiredAt?: string;
  /** "Not for me": Houses this search no longer shows */
  hiddenHouseIds?: string[];
  /** The matching Houses when its result was last opened – the ones beyond are "N new" */
  seenHouseIds?: string[];
  /** "Tell me when people go" (mock – nothing is sent) */
  notify: { email: boolean; push: boolean };
}

let cache: FindSearch[] | null = null;
const listeners = new Set<() => void>();
const EMPTY: FindSearch[] = [];

function load(): FindSearch[] {
  if (cache) return cache;
  try {
    const raw = JSON.parse(localStorage.getItem(FIND_SEARCHES_KEY) ?? "[]");
    // Older searches: their themes into the three layers (Social → vibe together, Holiday gone, Party → nightlife).
    cache = Array.isArray(raw)
      ? (raw.filter((s) => s && typeof s.id === "string") as FindSearch[]).map((s) => {
          if (s.people || s.activities) return { ...s, ...normalizeLayers(s.people ?? [], s.activities ?? []) };
          const t = taxonomyOf({ themes: s.themes, houseVibe: s.vibe === "balanced" ? null : s.vibe });
          return { ...s, people: t.people, activities: t.activities, vibe: t.vibe ?? s.vibe };
        })
      : [];
  } catch {
    cache = [];
  }
  return cache;
}

function store(next: FindSearch[]) {
  cache = next;
  try {
    localStorage.setItem(FIND_SEARCHES_KEY, JSON.stringify(next));
  } catch {
    // private mode – kept for this page only
  }
  listeners.forEach((l) => l());
}

/** A person's saved searches, newest first – for the You tab's "Your searches" later (client only; [] on the server). */
export function getSavedSearches(ownerId: string | null): FindSearch[] {
  if (typeof window === "undefined") return [];
  return load()
    .filter((s) => s.ownerId === ownerId)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/** The searches as a hook – empty in the first render (server and hydration), then this browser's. */
export function useFindSearches(ownerId: string | null): FindSearch[] {
  const all = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    load,
    () => EMPTY,
  );
  return all.filter((s) => s.ownerId === ownerId).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

/** Saves (or updates) a search. */
export function saveFindSearch(search: FindSearch) {
  store([search, ...load().filter((s) => s.id !== search.id)]);
}

/** Removes a search; returns it for "Undo". */
export function deleteFindSearch(id: string): FindSearch | undefined {
  const gone = load().find((s) => s.id === id);
  store(load().filter((s) => s.id !== id));
  return gone;
}

export function newFindSearchId(): string {
  try {
    if (typeof crypto !== "undefined" && "randomUUID" in crypto) return `fs-${crypto.randomUUID()}`;
  } catch {
    // not a secure context
  }
  return `fs-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
