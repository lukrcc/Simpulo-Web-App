"use client";

// Your own profile's actions (CLAUDE.md "PageActionCapsule", "Profilkopf als dunkle Kapsel", "Besitzer-Ansicht"): mounted ONCE in the profile
// route's layout (src/app/profile/layout.tsx), not in the profile's content. Logged in only. Right bottom, the tab bar's style: "⇄ Owner view"
// (only with a place of one's own – a draft counts) and "⚙ Settings".
import { ArrowLeftRight, Settings as SettingsIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { PageActionCapsule } from "@/components/layout/PageActionCapsule";
import { useStore } from "@/lib/store";
import { useHasPlaces, useSwitchView } from "@/lib/viewMode";

export function ProfilePageActions() {
  const tv = useTranslations("profile.view");
  const to = useTranslations("owner");
  const store = useStore();
  const router = useRouter();
  const hasPlaces = useHasPlaces();
  const switchView = useSwitchView(router.push);
  if (!store.currentUserId) return null;
  return (
    <PageActionCapsule
      path="/profile"
      edge="window"
      label={tv("pageActions")}
      actions={[
        ...(hasPlaces ? [{ label: to("toOwner"), icon: ArrowLeftRight, collapsible: true, onSelect: () => switchView("owner") }] : []),
        { label: tv("settingsWord"), icon: SettingsIcon, href: "/settings" },
      ]}
    />
  );
}
