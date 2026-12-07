"use client";

// The Owner view's actions (CLAUDE.md "Besitzer-Ansicht"): the capsule beside the tab bar on every owner page – "⇄ Travel view" and Settings.
// Mounted once in the owner layout; the capsule shows on the page it's on (its path is the current owner page).
import { ArrowLeftRight, Settings as SettingsIcon } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { PageActionCapsule } from "@/components/layout/PageActionCapsule";
import { useStore } from "@/lib/store";
import { useSwitchView } from "@/lib/viewMode";

export function OwnerPageActions() {
  const t = useTranslations("owner");
  const tv = useTranslations("profile.view");
  const store = useStore();
  const pathname = usePathname();
  const router = useRouter();
  const switchView = useSwitchView(router.push);
  if (!store.currentUserId || !pathname.startsWith("/owner/")) return null;
  return (
    <PageActionCapsule
      path={pathname}
      edge="window"
      label={t("actions")}
      actions={[
        { label: t("toTravel"), icon: ArrowLeftRight, collapsible: true, onSelect: () => switchView("travel") },
        { label: tv("settingsWord"), icon: SettingsIcon, href: "/settings" },
      ]}
    />
  );
}
