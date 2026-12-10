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
