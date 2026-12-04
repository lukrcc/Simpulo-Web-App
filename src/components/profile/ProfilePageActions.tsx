"use client";

// Your own profile's actions (CLAUDE.md "PageActionCapsule", "Profilkopf als dunkle Kapsel"): mounted ONCE in the profile route's layout
// (src/app/profile/layout.tsx), not in the profile's content. Logged in only. Right bottom, the tab bar's style: only "⚙ Settings" – editing
// moved to the pencil in the profile's capsule.
import { HousePlus, Settings as SettingsIcon } from "lucide-react";
import { useOpenHouseEntry } from "@/components/platform/useOpenHouseEntry";
import { useTranslations } from "next-intl";
import { PageActionCapsule } from "@/components/layout/PageActionCapsule";
import { useStore } from "@/lib/store";

export function ProfilePageActions() {
  const tv = useTranslations("profile.view");
  const store = useStore();
  // The profile has no header (CLAUDE.md "Profil ohne Header"): "Open a House" moves into this capsule, left of Settings.
  const openEntry = useOpenHouseEntry();
  if (!store.currentUserId) return null;
  return (
    <PageActionCapsule
      path="/profile"
      edge="window"
      label={tv("pageActions")}
      actions={[
        { label: openEntry.label, icon: HousePlus, href: openEntry.href },
        { label: tv("settingsWord"), icon: SettingsIcon, href: "/settings" },
      ]}
    />
  );
}
