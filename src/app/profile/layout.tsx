import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ProfilePageActions } from "@/components/profile/ProfilePageActions";
import { PRIVATE_ROBOTS } from "@/lib/seo";

/** Logged-in area (or flow): never indexed – see also robots.ts. */
export const metadata: Metadata = { robots: PRIVATE_ROBOTS };

export default function ProfileLayout({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      {/* Edit · Settings beside the tab bar – fixed here in the profile's layout (CLAUDE.md "Profilkopf als Kapsel"). */}
      <ProfilePageActions />
    </>
  );
}
