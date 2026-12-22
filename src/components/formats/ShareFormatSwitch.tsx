"use client";

// "Share as an idea" (CLAUDE.md "Ideas aus Houses", the community format): the host's switch on a House or a series (off by default). Only after
// at least one finished season – before, the switch is off and locked with a line why. On a series it holds for every season (store › patchHouse).
// Once on: what the idea takes over (and never), and the OK to use this House's cover for the idea card (on by default).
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
  const row = (
    <div data-share-format className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="text-small font-semibold text-ink">{t("share")}</p>
        <p className="text-small text-muted">{allowed ? t("shareNote") : t("shareLocked")}</p>
      </div>
      <Switch on={on} label={t("share")} disabled={!allowed} onChange={(v) => store.patchHouse(stay.id, { formatShared: v })} noTooltip />
    </div>
  );
  if (!on) return row;
  return (
    <div className="flex flex-col gap-3">
      {row}
      <p className="text-small text-muted">{t("takesOver")}</p>
      <label data-share-cover className="flex cursor-pointer items-start gap-3 text-small text-ink">
        <input type="checkbox" checked={stay.formatCover !== false} onChange={(e) => store.patchHouse(stay.id, { formatCover: e.target.checked })} className="mt-0.5 size-4 shrink-0 accent-(--text)" />
        <span>
          {t("useCover")}
          <span className="block text-muted">{t("useCoverNote")}</span>
        </span>
      </label>
    </div>
  );
}
