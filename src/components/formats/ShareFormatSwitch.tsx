"use client";

// "Let others run this format" (CLAUDE.md "Community-Formate"): the host's switch on a House or a series (off by default). Only after at least
// one finished season – before, the switch is off and locked with a line why. On a series it holds for every season (store › patchHouse).
import { useTranslations } from "next-intl";
import { Switch } from "@/components/ui/Switch";
import { canShareFormat } from "@/lib/formats";
import { useStore } from "@/lib/store";
import type { Stay } from "@/lib/types";
import { useNow } from "@/lib/useNow";

export function ShareFormatSwitch({ stay }: { stay: Stay }) {
  const t = useTranslations("formats");
  const store = useStore();
  const now = useNow();
  if (stay.hostId !== store.currentUserId) return null;
  const today = now === null ? "" : new Date(now).toISOString().slice(0, 10);
  const allowed = today !== "" && canShareFormat(store.stays, stay, today);
  const on = Boolean(stay.formatShared) && allowed;
  return (
    <div data-share-format className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="text-small font-semibold text-ink">{t("share")}</p>
        <p className="text-small text-muted">{allowed ? t("shareNote") : t("shareLocked")}</p>
      </div>
      <Switch on={on} label={t("share")} disabled={!allowed} onChange={(v) => store.patchHouse(stay.id, { formatShared: v })} noTooltip />
    </div>
  );
}
