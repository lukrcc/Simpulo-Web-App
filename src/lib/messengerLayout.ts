"use client";

// Messages as an app (CLAUDE.md "Messages – Titel-Kapsel, ziehbare Trennlinie"): from 744px the chat list's width is set by dragging the line
// between list and chat – remembered on this device (localStorage, try/catch). The first render (server and hydration) uses the default; the
// saved width comes right after the mount. 0 = folded (a narrow grip stays at the edge). The open chat's info lies as a panel over the chat.
import { useSyncExternalStore } from "react";

const KEY = "simpulo:messages:list-width";
/** The list's default width (px) – double-click on the line returns to it. */
export const LIST_DEFAULT_W = 360;
/** The narrowest the list gets while open (px). */
export const LIST_MIN_W = 240;
/** The widest (px). */
export const LIST_MAX_W = 560;
/** Dragged narrower than this (px), the list folds away. */
export const LIST_FOLD_W = 160;

let listWidth = LIST_DEFAULT_W;
let loaded = false;
let infoOpen = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  if (!loaded) {
    loaded = true;
    try {
      const saved = localStorage.getItem(KEY);
      if (saved !== null) {
        const n = Number(saved);
        if (Number.isFinite(n)) {
          listWidth = n === 0 ? 0 : clampListWidth(n);
          queueMicrotask(emit);
        }
      }
    } catch {
      // the default
    }
  }
  return () => {
    listeners.delete(l);
  };
};

export const clampListWidth = (w: number) => Math.max(LIST_MIN_W, Math.min(LIST_MAX_W, Math.round(w)));

/** Set the width (0 = folded); `save` false while dragging (stored once on release). */
export function setListWidth(w: number, save = true) {
  listWidth = w <= 0 ? 0 : clampListWidth(w);
  if (save) {
    try {
      localStorage.setItem(KEY, String(listWidth));
    } catch {
      // not remembered
    }
  }
  emit();
}

export function setChatInfoOpen(open: boolean) {
  if (infoOpen === open) return;
  infoOpen = open;
  emit();
}

/** The list's width – the default in the first render, the saved one after the mount. */
export const useListWidth = () => useSyncExternalStore(subscribe, () => listWidth, () => LIST_DEFAULT_W);
export const useChatInfoOpen = () => useSyncExternalStore(subscribe, () => infoOpen, () => false);
