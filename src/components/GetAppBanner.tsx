"use client";

// The You tab's "Get the app" banner (CLAUDE.md "Get the app – PWA-Installation"): once – dismissed, it never comes back (this browser,
// localStorage, try/catch); never in the installed app; nothing before the mount (server and hydration render nothing).
import { Smartphone, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";
import { openGetApp } from "@/components/GetAppDialog";
import { Button } from "@/components/ui/ActionButton";
import { useIsStandalone } from "@/lib/install";

export const GET_APP_BANNER_KEY = "simpulo:get-app-banner-dismissed";

const listeners = new Set<() => void>();
function dismissed(): boolean {
  try {
    return localStorage.getItem(GET_APP_BANNER_KEY) === "1";
  } catch {
    return false;
  }
}
function dismiss() {
  try {
    localStorage.setItem(GET_APP_BANNER_KEY, "1");
  } catch {
    // private mode – gone for this page
  }
  hiddenNow = true;
  listeners.forEach((l) => l());
}
let hiddenNow = false;

export function GetAppBanner({ className }: { className?: string }) {
  const t = useTranslations("install");
  const standalone = useIsStandalone();
  // Server and hydration: hidden (true) – shown only once the browser says it wasn't dismissed.
  const hidden = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => hiddenNow || dismissed(),
    () => true,
  );
  if (hidden || standalone) return null;
  return (
    <div data-get-app-banner className={className}>
      <div className="flex items-center gap-4 rounded-(--card-radius) bg-(--surface) p-4 shadow-(--shadow-card)">
        <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-(--fill) text-ink">
          <Smartphone className="size-5" strokeWidth={1.75} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-body font-semibold text-ink">{t("bannerTitle")}</span>
          <span className="block text-small text-muted">{t("bannerText")}</span>
        </span>
        <Button size="sm" onClick={openGetApp} className="shrink-0">
          {t("bannerOpen")}
        </Button>
        <button type="button" onClick={dismiss} aria-label={t("bannerDismiss")} className="grid size-9 shrink-0 place-items-center rounded-full text-muted hover:bg-(--fill) hover:text-ink">
          <X aria-hidden className="size-4" />
        </button>
      </div>
    </div>
  );
}
