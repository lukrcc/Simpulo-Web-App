"use client";

// "Tell me when one opens" without an account (CLAUDE.md "Explore-Suche ohne Treffer"): when a House opens at a confirmed email search's
// place, the store marks it told (announceToSearches); this sends that person the mail "A House just opened in {place} 🎉". Accounts get it
// through their notification (push + email). TODO(backend): in the publish function – here the browser that published sends it.
import { useEffect, useRef } from "react";
import { notifyByEmail } from "@/lib/notify";
import { useStore } from "@/lib/store";

export function SearchMailBridge() {
  const { savedSearches } = useStore();
  const since = useRef<string | null>(null);
  const done = useRef(new Set<string>());
  useEffect(() => {
    since.current = new Date().toISOString();
  }, []);
  useEffect(() => {
    if (!since.current) return;
    for (const s of savedSearches) {
      if (!s.email || s.userId || !s.notifiedAt || s.notifiedAt < since.current || done.current.has(s.id)) continue;
      done.current.add(s.id);
      const place = s.place?.name.split(",")[0].trim() ?? "";
      notifyByEmail(s.email, "placeOpened", { house: place, url: s.place ? `/explore?place=${s.place.id}` : "/explore" });
    }
  }, [savedSearches]);
  return null;
}
