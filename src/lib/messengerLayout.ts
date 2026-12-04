"use client";

// Messages as an app (CLAUDE.md "Messages Desktop als App-Layout"): from 744px the chat list (sidebar) can be shown or hidden – remembered on
// this device (localStorage, try/catch; the first render shows it) – and the open chat's info column (House info / the person) opens on the
// right. One state for the list, the chat and the tab bar, which centres over the chat area (--msg-left / --msg-right on <html>).
import { useSyncExternalStore } from "react";

const KEY = "simpulo:messages:sidebar";
/** The sidebar's and the info column's width (px). */
export const SIDEBAR_W = 340;
export const INFO_W = 340;

let sidebarOpen = true;
let loaded = false;
let infoOpen = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  if (!loaded) {
    loaded = true;
    try {
      if (localStorage.getItem(KEY) === "closed") {
        sidebarOpen = false;
        queueMicrotask(emit);
      }
    } catch {
      // stays open
    }
  }
  return () => {
    listeners.delete(l);
  };
};

export function setSidebarOpen(open: boolean) {
  sidebarOpen = open;
  try {
    localStorage.setItem(KEY, open ? "open" : "closed");
  } catch {
    // not remembered
  }
  emit();
}

export function setChatInfoOpen(open: boolean) {
  if (infoOpen === open) return;
  infoOpen = open;
  emit();
}

export const useSidebarOpen = () => useSyncExternalStore(subscribe, () => sidebarOpen, () => true);
export const useChatInfoOpen = () => useSyncExternalStore(subscribe, () => infoOpen, () => false);
