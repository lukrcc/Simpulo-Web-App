import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PLACES_OWNER } from "@/lib/placesOwner";
import { Suspense, type ReactNode } from "react";
import { OwnerPageActions } from "@/components/owner/OwnerPageActions";
import { OwnerSwitchHint } from "@/components/owner/OwnerSwitchHint";
import { OwnerGuard } from "@/components/owner/OwnerGuard";
import { PRIVATE_ROBOTS } from "@/lib/seo";

/** The Owner view (CLAUDE.md "Besitzer-Ansicht"): signed in only, never indexed. */
export const metadata: Metadata = { robots: PRIVATE_ROBOTS };

export default function OwnerLayout({ children }: { children: ReactNode }) {
  // Behind its flag (CLAUDE.md "Eigentümer-Bereich – Grundgerüst"): off in production.
  if (!PLACES_OWNER) notFound();
  return (
    <>
      {children}
      {/* "⇄ Travel view" · Settings beside the tab bar; usePathname inside – its own Suspense boundary, fixed, so the empty fallback moves nothing. */}
      <Suspense fallback={null}>
        <OwnerGuard />
        <OwnerPageActions />
        <OwnerSwitchHint />
      </Suspense>
    </>
  );
}
