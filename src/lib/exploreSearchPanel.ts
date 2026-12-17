"use client";

// Explore's search panel (CLAUDE.md "Suche in der Logo-Pille"): opened from the logo pill (from 744px), ⌘K / "/" and the phones' search line –
// one panel, rendered by the feed. A tiny store so the pill (portaled into the top bar) and the page share it.
import { useSyncExternalStore } from "react";

let open = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function openExploreSearch() {
  if (open) return;
  open = true;
  emit();
}
export function closeExploreSearch() {
  if (!open) return;
  open = false;
  emit();
}
export const isExploreSearchOpen = () => open;
export function useExploreSearchOpen(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => open,
    () => false,
  );
}

/** The last searches on Explore (a place or a typed text), at most RECENT_MAX – this browser only, read after the mount. */
export const RECENT_KEY = "simpulo:explore-recent:v1";
export const RECENT_MAX = 3;
export type RecentSearch = { kind: "place"; id: string; label: string } | { kind: "text"; text: string };

export function readRecent(): RecentSearch[] {
  try {
    const raw = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(raw) ? (raw as RecentSearch[]).slice(0, RECENT_MAX) : [];
  } catch {
    return [];
  }
}
export function rememberSearch(entry: RecentSearch) {
  const same = (x: RecentSearch) => (x.kind === "place" && entry.kind === "place" ? x.id === entry.id : x.kind === "text" && entry.kind === "text" ? x.text.toLowerCase() === entry.text.toLowerCase() : false);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify([entry, ...readRecent().filter((x) => !same(x))].slice(0, RECENT_MAX)));
  } catch {
    // private mode – not kept
  }
}
