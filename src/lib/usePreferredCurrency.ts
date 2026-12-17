"use client";

import { useHydrated } from "@/lib/useHydrated";
import { useSyncExternalStore } from "react";
import { serverViewerCurrencySnapshot, subscribeViewerCurrency, viewerCurrencySnapshot } from "./currency";
import { getCurrentUser, useStore } from "./store";
import type { Currency } from "./types";

/**
 * The viewer's currency (order in src/lib/currency.ts): their own pick in this browser > the profile setting (logged in) > the country the
 * server saw > the device's time zone > a language tag with a country > EUR. EUR on the server and during hydration, so the static HTML is
 * one currency.
 */
export function usePreferredCurrency(): Currency {
  // The profile's currency only after the mount: a part hydrating late (in a Suspense boundary, e.g. the footer) would otherwise read the
  // restored session in its first render while the server rendered without one (CLAUDE.md "Hydration").
  const store = useStore();
  const me = useHydrated() ? getCurrentUser(store) : null;
  const { manual, detected } = useSyncExternalStore(subscribeViewerCurrency, viewerCurrencySnapshot, serverViewerCurrencySnapshot);
  return manual ?? me?.preferredCurrency ?? detected;
}
