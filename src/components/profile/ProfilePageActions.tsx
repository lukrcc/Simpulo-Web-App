"use client";

// Your own profile's actions "✎ Edit · ⚙ Settings" (CLAUDE.md "PageActionCapsule"): mounted ONCE in the profile route's layout
// (src/app/profile/layout.tsx), not in the profile's content – a re-arranged head can never drop it again. Logged in only.
import { Pencil, Settings as SettingsIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { PageActionCapsule } from "@/components/layout/PageActionCapsule";
import { useStore } from "@/lib/store";

export function ProfilePageActions() {
  const tv = useTranslations("profile.view");
  const store = useStore();
  if (!store.currentUserId) return null;
  return (
    <PageActionCapsule
      path="/profile"
      edge="window"
      label={tv("pageActions")}
      actions={[
        { label: tv("edit"), icon: Pencil, href: "/settings/profile" },
        { label: tv("settingsWord"), icon: SettingsIcon, href: "/settings" },
      ]}
    />
  );
}
