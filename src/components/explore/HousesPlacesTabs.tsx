"use client";

import { useTranslations } from "next-intl";
import { ViewTabs } from "@/components/ui/ViewTabs";

/** Houses · Places (CLAUDE.md "Drei Ebenen"): the view switch right under Explore's and Places' heading – the same place and size on both. */
export function HousesPlacesTabs({ active, className }: { active: "houses" | "places"; className?: string }) {
  const tc = useTranslations("explore.capsule");
  return (
    <ViewTabs
      label={tc("viewSwitch")}
      active={active}
      className={className}
      tabs={[
        { key: "houses", label: tc("houses"), href: "/" },
        { key: "places", label: tc("places"), href: "/places" },
      ]}
    />
  );
}
