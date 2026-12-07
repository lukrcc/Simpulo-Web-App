import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { ProfilePageActions } from "@/components/profile/ProfilePageActions";
import { OwnerSwitchHint } from "@/components/owner/OwnerSwitchHint";
import { PRIVATE_ROBOTS } from "@/lib/seo";

/** Logged-in area (or flow): never indexed – see also robots.ts. */
export const metadata: Metadata = { robots: PRIVATE_ROBOTS };

export default function ProfileLayout({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      {/* Edit · Settings beside the tab bar – fixed here in the profile's layout (CLAUDE.md "Profilkopf als Kapsel"). */}
      {/* usePathname inside (PageActionCapsule): its own Suspense boundary; fixed at the window's edge, so the empty fallback moves nothing. */}
      <Suspense fallback={null}>
        <ProfilePageActions />
        <OwnerSwitchHint />
      </Suspense>
    </>
  );
}
