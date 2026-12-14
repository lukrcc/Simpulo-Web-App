"use client";

// "Good to know" (CLAUDE.md "Profil als Karte"): the living rows – rhythm, order, at home, work hours, cooking, smoking – and the languages,
// each with its emoji, as this viewer may see them (canSee "living"). One source for the profile card and the old profile page's parts.
import { useTranslations } from "next-intl";
import { LANGUAGES_EMOJI, LIVING_EMOJI, LIVING_FIELDS, livingOf } from "@/config/living";
import { canSee, type ViewContext } from "@/lib/privacy";
import { useStore } from "@/lib/store";
import type { User } from "@/lib/types";

export type LivingRow = { key: string; emoji: string; text: string };

export function useLivingRows(user: User, ctx: ViewContext, { languages = true }: { languages?: boolean } = {}): LivingRow[] {
  const tl = useTranslations("profile.living");
  const store = useStore();
  if (!canSee(store, user, "living", ctx)) return [];
  const word = (key: string) => tl(key as Parameters<typeof tl>[0]);
  const living = livingOf(user);
  return [
    ...LIVING_FIELDS.flatMap((field) => {
      // Work hours as written win over the old choice ("Works 9–5 CET").
      if (field === "work" && living.workText) return [{ key: field, emoji: "💻", text: living.workText }];
      const value = living[field];
      if (!value) return [];
      const emoji = (LIVING_EMOJI[field] as Record<string, string>)[value];
      const text = field === "work" && value !== "off" ? tl("work.line", { hours: word(`work.${value}`), tz: living.workTz ?? "" }).trim() : word(`${field}.${value}`);
      return [{ key: field, emoji, text }];
    }),
    ...(languages && user.languages.length ? [{ key: "languages", emoji: LANGUAGES_EMOJI, text: user.languages.join(", ") }] : []),
  ];
}
