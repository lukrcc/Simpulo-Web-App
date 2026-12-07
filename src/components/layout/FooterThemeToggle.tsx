"use client";

// Light ↔ dark in the footer for visitors without an account (CLAUDE.md "Nicht eingeloggte Besucher": no tab bar, so its moon/sun moves here).
// The same one action as the tab bar's button (useThemeToggle): the icon shows where it goes – the moon in light, the sun in dark.
import { Moon, Sun } from "lucide-react";
import { useTranslations } from "next-intl";
import { useThemeToggle } from "@/components/settings/ThemeSwitch";
import { useHydrated } from "@/lib/useHydrated";
import { cn } from "@/lib/utils";

export function FooterThemeToggle({ className }: { className?: string }) {
  const t = useTranslations("settings.ui.appearance");
  const { mode, toggle } = useThemeToggle();
  const hydrated = useHydrated();
  const dark = hydrated && mode === "dark";
  const label = dark ? t("toLight") : t("toDark");
  return (
    <button type="button" onClick={toggle} aria-label={label} className={cn("inline-flex min-h-11 items-center gap-1.5 text-muted transition-colors hover:text-ink md:min-h-0", className)}>
      {dark ? <Sun aria-hidden className="size-4" strokeWidth={1.75} /> : <Moon aria-hidden className="size-4" strokeWidth={1.75} />}
      <span>{label}</span>
    </button>
  );
}
