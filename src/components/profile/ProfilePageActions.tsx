"use client";

// Your own profile's menu (CLAUDE.md "Zahnrad-Menü auf dem Profil"; replaces the capsule "Owner view · List your place · Settings"): mounted
// ONCE in the profile route's layout (src/app/profile/layout.tsx). Logged in, own profile (/profile) only, from 744px. A round gear in the
// style of Saved (material, float-press), bottom right at the tab bar's height; a click opens a small menu above it: Settings · List your
// place (or "Owner view" with a place of one's own – a draft counts) (light/dark lives in the tab bar – CLAUDE.md "People-Tab").
import { ArrowLeftRight, BuildingComplexPlus, Settings as SettingsIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { useStore } from "@/lib/store";
import { useTabBarGeometry } from "@/lib/useTabBarGeometry";
import { useHasPlaces, useSwitchView } from "@/lib/viewMode";

const ROW = "flex h-10 w-full items-center gap-3 rounded-xl px-3 text-body text-ink transition-colors duration-150 hover:bg-(--float-hover) focus-visible:outline-2 focus-visible:outline-(--focus-ring)";

export function ProfilePageActions() {
  const tv = useTranslations("profile.view");
  const to = useTranslations("owner");
  const store = useStore();
  const router = useRouter();
  const pathname = usePathname();
  const hasPlaces = useHasPlaces();
  const switchView = useSwitchView(router.push);
  const geo = useTabBarGeometry();
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const menuId = useId();
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !wrap.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  if (!store.currentUserId || pathname !== "/profile" || !geo) return null;
  return (
    <div
      ref={wrap}
      data-profile-menu
      className="fixed right-4 z-40 max-md:hidden lg:hidden"
      // Bottom right, its middle on the tab bar's middle (the bar is measured, never a fixed number).
      style={{ bottom: geo.bottom - geo.height, height: geo.height }}
    >
      <div className="flex h-full items-center">
        <button
          type="button"
          aria-label={tv("settingsWord")}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-controls={open ? menuId : undefined}
          data-tooltip={tv("settingsWord")}
          onClick={() => setOpen((v) => !v)}
          className="material float-press grid size-(--float-height) place-items-center rounded-full text-(--text)! focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--focus-ring)"
        >
          <SettingsIcon aria-hidden className="size-[18px]" strokeWidth={1.75} />
        </button>
      </div>
      {open && (
        <div id={menuId} role="menu" aria-label={tv("pageActions")} className="material absolute bottom-[calc(100%+8px)] right-0 w-64 rounded-2xl p-1.5 shadow-(--float-shadow)">
          <Link role="menuitem" href="/settings" onClick={() => setOpen(false)} className={ROW}>
            <SettingsIcon aria-hidden className="size-4 text-muted" strokeWidth={1.75} />
            {tv("settingsWord")}
          </Link>
          {hasPlaces ? (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                switchView("owner");
              }}
              className={ROW}
            >
              <ArrowLeftRight aria-hidden className="size-4 text-muted" strokeWidth={1.75} />
              {to("toOwner")}
            </button>
          ) : (
            <Link role="menuitem" href="/list-your-place" onClick={() => setOpen(false)} className={ROW}>
              <BuildingComplexPlus aria-hidden className="size-4 text-muted" strokeWidth={1.75} />
              {tv("listPlace")}
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
