"use client";

// The own profile's edit mode (CLAUDE.md "Profil final"): /profile?edit=1 – the capsule "Edit" switches the page into editing, "Done" back.
// One state for the page and the PageActionCapsule (which lives in the profile's layout, not in the page); every change saves itself and
// signals "Saved ✓" for a moment beside "Done".
import { useSyncExternalStore } from "react";

let editing = false;
let justSaved = false;
let savedTimer: ReturnType<typeof setTimeout> | undefined;
/** How long "Saved ✓" stays beside "Done". */
const SAVED_MS = 1800;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

/** Editing on/off – and the URL follows (?edit=1), so a reload or a link lands in the same mode. */
export function setProfileEditing(on: boolean) {
  if (editing === on) return;
  editing = on;
  try {
    const url = new URL(window.location.href);
    if (on) url.searchParams.set("edit", "1");
    else url.searchParams.delete("edit");
    window.history.replaceState(window.history.state, "", url.toString());
  } catch {
    // the URL just doesn't follow
  }
  emit();
}

/** Something was saved – "Saved ✓" shows for a moment. */
export function markProfileSaved() {
  justSaved = true;
  clearTimeout(savedTimer);
  savedTimer = setTimeout(() => {
    justSaved = false;
    emit();
  }, SAVED_MS);
  emit();
}

export const useProfileEditing = () => useSyncExternalStore(subscribe, () => editing, () => false);
export const useProfileJustSaved = () => useSyncExternalStore(subscribe, () => justSaved, () => false);
