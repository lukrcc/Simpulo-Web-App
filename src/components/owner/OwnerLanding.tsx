"use client";

// Pure owners land in the owner view (CLAUDE.md "Eigentümer-Bereich – Grundgerüst"): someone with a place of their own and no House (never
// hosted, never in one) goes straight to /owner/today right after logging in – once per login, never while browsing. Behind its flag.
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { PLACES_OWNER } from "@/lib/flags";
import { placesOf } from "@/lib/ownPlaces";
import { useStore } from "@/lib/store";
import { useSetViewMode } from "@/lib/viewMode";

export function OwnerLanding() {
  const store = useStore();
  const router = useRouter();
  const pathname = usePathname() ?? "";
  const setViewMode = useSetViewMode();
  const me = store.currentUserId;
  // The account seen last render: a change from nobody to someone is a login (a restored session doesn't count – it is set before mount).
  const prev = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    const was = prev.current;
    prev.current = me;
    if (!PLACES_OWNER || !store.sessionRestored || was === undefined || was !== null || !me) return;
    const hasPlace = placesOf(store, me).length > 0;
    const inHouse = store.stays.some((s) => s.hostId === me) || store.joinRequests.some((r) => r.userId === me && r.status === "accepted");
    if (!hasPlace || inHouse || pathname.startsWith("/owner") || pathname.startsWith("/places/new")) return;
    setViewMode("owner");
    router.replace("/owner/today");
  }, [me, store, pathname, router, setViewMode]);
  return null;
}
