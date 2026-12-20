"use client";

import { useTranslations } from "next-intl";
import { findUser, useStore } from "@/lib/store";

/** "Format by Tom" · "Format by Tom · 2 seasons" (CLAUDE.md "Community-Formate"). */
export function useFormatCredit() {
  const t = useTranslations("formats");
  const store = useStore();
  return (hostId: string, seasons?: number) => {
    const host = findUser(store, hostId)?.name.split(" ")[0] ?? "";
    return seasons === undefined ? t("by", { host }) : `${t("by", { host })} · ${t("seasons", { count: seasons })}`;
  };
}
