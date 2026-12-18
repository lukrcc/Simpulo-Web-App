"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useHydrated } from "@/lib/useHydrated";
import { useStore } from "@/lib/store";
import { useHasPlaces } from "@/lib/viewMode";

/** The owner view only with a place of one's own (CLAUDE.md "Settings: List a place / Your places"): without one, straight to "List a place". */
export function OwnerGuard() {
  const store = useStore();
  const hydrated = useHydrated();
  const hasPlaces = useHasPlaces();
  const router = useRouter();
  const ready = hydrated && store.sessionRestored;
  useEffect(() => {
    if (ready && !hasPlaces) router.replace("/places/new");
  }, [ready, hasPlaces, router]);
  return null;
}
