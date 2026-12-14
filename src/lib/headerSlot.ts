"use client";

// Explore's quick search lives in the header (SiteHeader renders the slot, ExploreFeed portals its controls into it – the same filter state as
// the page). One element, outside React.
import { useSyncExternalStore } from "react";

let slot: HTMLElement | null = null;
const listeners = new Set<() => void>();

export function setHeaderSlot(element: HTMLElement | null) {
  if (element === slot) return;
  slot = element;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The header's quick-search slot on Explore (null elsewhere and on the server). */
export function useHeaderSlot(): HTMLElement | null {
  return useSyncExternalStore(subscribe, () => slot, () => null);
}

// The page's own views in the middle of the bar (CLAUDE.md "Kopfleiste als Seitenwerkzeug"): every page but Explore and the admin – Your houses,
// Messages, Profile … portal their HeaderViews into it. One element, outside React, like the Explore slot.
let pageSlot: HTMLElement | null = null;
const pageListeners = new Set<() => void>();

export function setPageSlot(element: HTMLElement | null) {
  if (element === pageSlot) return;
  pageSlot = element;
  for (const listener of pageListeners) listener();
}

function subscribePage(listener: () => void) {
  pageListeners.add(listener);
  return () => pageListeners.delete(listener);
}

/** The bar's middle for a page's views (null on Explore, in the admin and on the server). */
export function usePageSlot(): HTMLElement | null {
  return useSyncExternalStore(subscribePage, () => pageSlot, () => null);
}

// The bar's right side before "Open a House" (Messages: the open chat's "···"). One element, outside React, like the page slot.
let rightSlot: HTMLElement | null = null;
const rightListeners = new Set<() => void>();

export function setRightSlot(element: HTMLElement | null) {
  if (element === rightSlot) return;
  rightSlot = element;
  for (const listener of rightListeners) listener();
}

function subscribeRight(listener: () => void) {
  rightListeners.add(listener);
  return () => rightListeners.delete(listener);
}

/** The bar's right slot before "Open a House" (null on the server). */
export function useRightSlot(): HTMLElement | null {
  return useSyncExternalStore(subscribeRight, () => rightSlot, () => null);
}

// Phones' header on Explore (CLAUDE.md "Explore – Houses | Places"): the round 🔍 button right of the wordmark, portalled by the Explore view
// (it knows the filters and the counts). One element, outside React, like the other slots.
let mobileSlot: HTMLElement | null = null;
const mobileListeners = new Set<() => void>();

export function setMobileSlot(element: HTMLElement | null) {
  if (element === mobileSlot) return;
  mobileSlot = element;
  for (const listener of mobileListeners) listener();
}

function subscribeMobile(listener: () => void) {
  mobileListeners.add(listener);
  return () => mobileListeners.delete(listener);
}

/** Phones' header slot on Explore (null elsewhere and on the server). */
export function useMobileSlot(): HTMLElement | null {
  return useSyncExternalStore(subscribeMobile, () => mobileSlot, () => null);
}

// The round filter button beside the search capsule (CLAUDE.md "Filter-Button neben Saved"): Houses and Places portal their ⚙ into it, left of
// the ♡. One element, outside React, like the other slots.
let filterSlot: HTMLElement | null = null;
const filterListeners = new Set<() => void>();

export function setFilterSlot(element: HTMLElement | null) {
  if (element === filterSlot) return;
  filterSlot = element;
  for (const listener of filterListeners) listener();
}

function subscribeFilter(listener: () => void) {
  filterListeners.add(listener);
  return () => filterListeners.delete(listener);
}

/** The header's slot for the filter button (null off the search pages and on the server). */
export function useFilterSlot(): HTMLElement | null {
  return useSyncExternalStore(subscribeFilter, () => filterSlot, () => null);
}

// The desktop top bar's three zones (CLAUDE.md "Top-Bar in drei Zonen"): the page's bar (ExploreBar) portals its areas' capsule into the
// middle zone and Find my people · Open a House into the right zone, so the header lays the three zones out itself – one grid, CSS only.
function makeSlot() {
  let el: HTMLElement | null = null;
  const ls = new Set<() => void>();
  return {
    set(next: HTMLElement | null) {
      if (next === el) return;
      el = next;
      for (const l of ls) l();
    },
    subscribe(l: () => void) {
      ls.add(l);
      return () => ls.delete(l);
    },
    get: () => el,
  };
}
const actionZone = makeSlot();
export const setActionZoneSlot = actionZone.set;
export function useActionZoneSlot(): HTMLElement | null {
  return useSyncExternalStore(actionZone.subscribe, actionZone.get, () => null);
}
