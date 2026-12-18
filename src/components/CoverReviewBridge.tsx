"use client";

// The admin's cover decisions (System › Bilder) reach getHouseCover after the mount – the first render always uses the defaults, so server
// and browser agree (CLAUDE.md "Hydration"). Mock: read from the admin data in this browser; later the approved pools come from the backend.
import { useEffect } from "react";
import { USES_MOCK_DATA } from "@/lib/appMode";
import { setCoverReview, type CoverReview } from "@/lib/covers/getHouseCover";

const ADMIN_KEY = "simpulo:mock:admin:v1";

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(ADMIN_KEY) ?? "null") as { coverReview?: CoverReview } | null;
    setCoverReview(saved?.coverReview);
  } catch {
    // nothing saved – the defaults hold
  }
}

export function CoverReviewBridge() {
  useEffect(() => {
    if (!USES_MOCK_DATA) return;
    load();
    const onStorage = (e: StorageEvent) => e.key === ADMIN_KEY && load();
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  return null;
}
