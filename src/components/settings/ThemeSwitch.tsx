"use client";

import { useTranslations } from "next-intl";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { applyThemePref, useResolvedTheme, useThemePref, type ResolvedTheme, type ThemePref } from "@/lib/theme";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

/**
 * Light and dark as a direct choice (the top bar's ☾/☀): applies at once, kept on this device (cookie) and, signed in, on the account – it
 * sets Light or Dark, so "System" is left. Settings › Appearance offers System too (`ThemeSwitch`).
 */
export function useSetTheme() {
  const store = useStore();
  return (next: ResolvedTheme) => {
    applyThemePref(next);
    if (store.currentUserId) store.setAppearance(next);
  };
}

/** Light ↔ dark as one action (the tab bar's button). */
export function useThemeToggle() {
  const mode = useResolvedTheme();
  const set = useSetTheme();
  return { mode, toggle: () => set(mode === "dark" ? "light" : "dark") };
}

/** Settings › Appearance (CLAUDE.md "Avatar-Menü schlank, Appearance in Settings"): "Dark · Light · System", default Dark (CLAUDE.md "Dark Mode als
 *  Standard"). The choice as stored (cookie, read after the mount – the first render says "Dark"); the top bar's ☾/☀ sets Light or Dark and leaves System. */
export function ThemeSwitch({ className }: { className?: string }) {
  const t = useTranslations("settings.ui.appearance");
  const store = useStore();
  const pref = useThemePref();
  const set = (next: ThemePref) => {
    applyThemePref(next);
    if (store.currentUserId) store.setAppearance(next);
  };
  return (
    <SegmentedControl
      label={t("label")}
      value={pref}
      onChange={(next) => next !== pref && set(next)}
      options={(["dark", "light", "system"] as const).map((value) => ({ value, label: t(`short.${value}`) }))}
      className={cn("w-60", className)}
    />
  );
}
