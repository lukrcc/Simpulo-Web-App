"use client";

// A share prompt (CLAUDE.md "Teilen aus der App"): a calm card at the right moment – after opening a House, after saving a search, after the
// memory group photo. Once each (seenHints `share:<card>:<id>`), "Don't suggest sharing" turns them all off (also in
// Settings › General). Shown counts as `share_prompt_shown` (Admin › Marketing › Teilen: share rate per card).
import { Share } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { buttonStyles } from "@/components/ui/ActionButton";
import { findUser, settingsOf, useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { useShare } from "./ShareCardSheet";
import type { ShareCardKind, ShareCardSpec } from "./shareCards";

export function SharePrompt({ kind, id, spec, className }: { kind: Exclude<ShareCardKind, "friend">; id: string; spec: ShareCardSpec; className?: string }) {
  const t = useTranslations("shareCards.prompt");
  const store = useStore();
  const me = findUser(store, store.currentUserId ?? "");
  const { share, sheet } = useShare(spec);
  const hint = `share:${kind}:${id}`;
  const settings = settingsOf(me);
  const visible = Boolean(me) && !settings.sharePromptsOff && !(settings.seenHints ?? []).includes(hint);
  const counted = useRef(false);
  const { track } = store;
  useEffect(() => {
    if (!visible || counted.current) return;
    counted.current = true;
    track("share_prompt_shown", { card: kind, ...(spec.houseId && { houseId: spec.houseId }) });
  }, [visible, track, kind, spec.houseId]);
  return (
    <>
      {visible && (
        <div data-share-prompt={kind} className={cn("flex flex-col gap-3 rounded-(--card-radius) bg-(--group-bg) p-4 md:flex-row md:items-center md:justify-between", className)}>
          <p className="text-body text-ink">{t(kind)}</p>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                share();
                store.markHintSeen(hint);
              }}
              className={cn(buttonStyles("primary", "sm"), "gap-2")}
            >
              <Share aria-hidden className="size-4" />
              {t("share")}
            </button>
            <button type="button" onClick={() => store.markHintSeen(hint)} className={buttonStyles("tertiary", "sm")}>
              {t("notNow")}
            </button>
            <button type="button" onClick={() => store.setSharePromptsOff(true)} className="text-small text-muted underline-offset-4 hover:underline">
              {t("off")}
            </button>
          </div>
        </div>
      )}
      {sheet}
    </>
  );
}
