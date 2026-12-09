"use client";

import { usePlatformPhase } from "@/config/platform";
import { PLACES_VIEW_MIN } from "@/config/explore";
import { publicPlaces } from "@/lib/simpuloPlaces";
import { useStore } from "@/lib/store";

/**
 * Is Explore › Places shown (CLAUDE.md "Places für Nutzer")? Before the launch always – the places are examples, like the Houses; in Beta
 * and Live only from PLACES_VIEW_MIN live places on (no near-empty shelf). Never depends on who runs a place.
 */
export function usePlacesVisible(): boolean {
  const phase = usePlatformPhase();
  const count = publicPlaces(useStore().places).length;
  return phase === "prelaunch" || count >= PLACES_VIEW_MIN;
}
