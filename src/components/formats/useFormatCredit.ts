"use client";

import { useTranslations } from "next-intl";
import { findUser, useStore } from "@/lib/store";
import { ideaAuthorShown } from "@/lib/formats";
import type { Stay } from "@/lib/types";

/** "Format by Tom" · "Format by Tom · 2 seasons" (CLAUDE.md "Community-Formate"). */
export function useFormatCredit() {
  const t = useTranslations("formats");
  const store = useStore();
  return (hostId: string, seasons?: number) => {
    const host = findUser(store, hostId)?.name.split(" ")[0] ?? "";
    return seasons === undefined ? t("by", { host }) : `${t("by", { host })} · ${t("seasons", { count: seasons })}`;
  };
}

/** The credit on a House started from an idea (CLAUDE.md "Ideen aus Houses – Einwilligung und Freigabe"): the House keeps its copy, but once
 *  the idea is withdrawn (or was never approved) it shows no author – null then. */
export function useHouseIdeaCredit() {
  const credit = useFormatCredit();
  const store = useStore();
  return (stay: Pick<Stay, "formatFrom" | "formatHostId">): string | null =>
    stay.formatHostId && ideaAuthorShown(store.stays, stay.formatFrom) ? credit(stay.formatHostId) : null;
}
