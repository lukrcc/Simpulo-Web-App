"use client";

// "Next: Bali · March" under the name on a profile (CLAUDE.md "Intent im Profil + Sichtbarkeit"): the person's next active intent – only month
// and city/region, never exact dates. Your own: always; someone else's: only when they show their plans (Settings › Privacy "Show my plans to
// others") and the intent is visible. Nothing in the first render (the intents and the clock come after the mount).
import { useTranslations } from "next-intl";
import { useMonthName } from "@/components/explore/SearchFields";
import { nextIntentOf, showsPlans } from "@/lib/intents/match";
import { useIntentState } from "@/lib/intents/store";
import type { User } from "@/lib/types";
import { useNow } from "@/lib/useNow";
import { cn } from "@/lib/utils";

export function NextPlan({ user, isMe, className }: { user: User; isMe: boolean; className?: string }) {
  const t = useTranslations("profile.grid");
  const monthName = useMonthName();
  const now = useNow();
  const { intents } = useIntentState();
  if (now === null) return null;
  const intent = nextIntentOf(intents, user.id, new Date(now).toISOString().slice(0, 7));
  if (!intent || (!isMe && (!intent.visible || !showsPlans(user)))) return null;
  const month = intent.months.find((m) => m >= new Date(now).toISOString().slice(0, 7)) ?? intent.months[0];
  return (
    <p data-next-plan className={cn("text-body text-muted", className)}>
      {t("nextPlan", { where: intent.where.type === "open" ? t("anywhere") : intent.where.label, month: monthName(month) })}
    </p>
  );
}
