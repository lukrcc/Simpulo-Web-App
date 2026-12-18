"use client";

// Owner view (CLAUDE.md "Besitzer-Ansicht"): one account, two views – "travel" (Explore, Your houses …) and "owner" (Places, Calendar,
// Requests, Messages, Earnings under /owner). No role question when signing up: the way in decides – signing up through /list-your-place
// starts in the owner view (the place flow sets it), every other way in travel (nothing stored yet). The view is the last one used, kept PER
// ACCOUNT, so logging in brings it back. Mock: localStorage `simpulo:view-mode:{userId}` (try/catch); later a field on the user (User.viewMode).
// Owner view is only offered with at least one place of one's own (a draft counts) – `useHasPlaces`.
import { useCallback, useSyncExternalStore } from "react";
import { placesOf } from "./ownPlaces";
import { useStore } from "./store";
import { USES_MOCK_DATA } from "./appMode";
import { useDevSetting } from "./devSettings";

export type ViewMode = "travel" | "owner";

const keyOf = (userId: string) => `simpulo:view-mode:${userId}`;
const listeners = new Set<() => void>();

function read(userId: string | null): ViewMode {
  if (!userId) return "travel";
  try {
    return localStorage.getItem(keyOf(userId)) === "owner" ? "owner" : "travel";
  } catch {
    return "travel";
  }
}

function write(userId: string | null, mode: ViewMode): void {
  if (!userId) return;
  try {
    localStorage.setItem(keyOf(userId), mode);
  } catch {
    // Private mode: the view lasts this page only.
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => e.key?.startsWith("simpulo:view-mode:") && listener();
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** The current account's stored view – "travel" on the server, while hydrating and logged out. */
export function useStoredViewMode(): ViewMode {
  const { currentUserId } = useStore();
  return useSyncExternalStore(subscribe, () => read(currentUserId), () => "travel");
}

/** Sets the current account's view. */
export function useSetViewMode(): (mode: ViewMode) => void {
  const { currentUserId } = useStore();
  return useCallback((mode: ViewMode) => write(currentUserId, mode), [currentUserId]);
}

/** At least one place of one's own (a draft counts). */
/** One's own places as the owner view sees them. Mock: the person's seeded places (ids "pl-<user>-…") count only with Dev › "Has places" –
 *  the standard user starts without one; places created in the session always count. */
export function useMyPlaces() {
  const store = useStore();
  const seeded = useDevSetting("hasPlaces");
  const me = store.currentUserId;
  if (me === null) return [];
  return placesOf(store, me).filter((p) => !USES_MOCK_DATA || seeded || !p.id.startsWith(`pl-${me}-`));
}

export function useHasPlaces(): boolean {
  return useMyPlaces().length > 0;
}

/** At least one of one's places is live (a place without a listing – "Host from your place" – counts). Without: "In review" (CLAUDE.md
 *  "Eigentümer-Onboarding vereinfacht") – Requests and Payouts wait. */
export function useOwnerLive(): boolean {
  return useMyPlaces().some((p) => !p.listing || p.listing.status === "live" || p.listing.status === "paused");
}

/** The view that counts: owner only when stored AND there's a place – otherwise travel. */
export function useViewMode(): ViewMode {
  const stored = useStoredViewMode();
  const hasPlaces = useHasPlaces();
  return stored === "owner" && hasPlaces ? "owner" : "travel";
}

/** Where each view starts (its first tab). */
export const VIEW_HOME: Record<ViewMode, string> = { travel: "/you", owner: "/owner/today" };

/** Switch the view with a short cross-fade of the page, then land on its first tab. */
export function useSwitchView(push: (href: string) => void): (mode: ViewMode) => void {
  const setViewMode = useSetViewMode();
  return useCallback(
    (mode: ViewMode) => {
      const main = document.querySelector("main");
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const go = () => {
        setViewMode(mode);
        push(VIEW_HOME[mode]);
        if (main && !reduce) main.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: "ease-out" });
      };
      if (!main || reduce) return go();
      main.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, easing: "ease-in", fill: "forwards" }).finished.then(() => {
        go();
        main.getAnimations().forEach((a) => a.cancel());
      });
    },
    [push, setViewMode],
  );
}

/** The one-time hint at the switch (CLAUDE.md "Besitzer-Ansicht"): after the first place sent in, until closed with ×. */
export const OWNER_HINT = "ownerViewSwitch";
