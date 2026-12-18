"use client";

// Messages as an app (CLAUDE.md "Messages – feste schmale Chatliste"): the chat list a fixed 280px; the open chat's info lies as a panel over
// the chat (its open state here).
import { useSyncExternalStore } from "react";

/** The chat rail's width (px) – CLAUDE.md "Chatliste als Kreis-Leiste" (the whole list opens over the chat on hover). */
export const LIST_W = 88;

let infoOpen = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export function setChatInfoOpen(open: boolean) {
  if (infoOpen === open) return;
  infoOpen = open;
  emit();
}

export const useChatInfoOpen = () => useSyncExternalStore(subscribe, () => infoOpen, () => false);

/** The chat rail folded (avatars only) or open (~300px, the whole list) – CLAUDE.md "Messages – Kopfzeile, ausklappbare Leiste …"; remembered
 *  in this browser (localStorage, try/catch). The first render (server, hydration) folded. */
const RAIL_KEY = "simpulo:messages:rail-expanded";
export const RAIL_OPEN_W = 300;
let railExpanded: boolean | null = null;
const readRail = () => {
  if (railExpanded === null) {
    try {
      railExpanded = localStorage.getItem(RAIL_KEY) === "1";
    } catch {
      railExpanded = false;
    }
  }
  return railExpanded;
};
export function setRailExpanded(open: boolean) {
  railExpanded = open;
  try {
    localStorage.setItem(RAIL_KEY, open ? "1" : "0");
  } catch {
    // not remembered – still switched for this visit
  }
  emit();
}
export const useRailExpanded = () => useSyncExternalStore(subscribe, readRail, () => false);
