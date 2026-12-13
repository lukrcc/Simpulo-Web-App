"use client";

// The desktop's one top bar (CLAUDE.md "Desktop-Navigation oben – eine Leiste", from 1024px): the areas as ONE capsule between the search and
// Find my people – signed in Explore · People · Messages · Manage (the tab bar's icons, its accents), as a guest Explore · How it works ·
// For owners. The active area a pill behind it, its icon detail in --accent; in the flows none. Below 1280px icons only (the word as tooltip).
// Right of ♡ the theme button (☾/☀) and the account: signed in the avatar (its menu), as a guest "Log in" and "Join" (the one filled capsule). Phones and tablets
// below 1024px: nothing of this – they keep the tab bar.
import { BookOpen, BuildingComplexPlus, LogOut, MessageCircle, Moon, Sun, Settings as SettingsIcon, UserRound, ArrowLeftRight, Info } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useRequireAuth } from "@/components/auth/AuthProvider";
import { useMessagesUnread } from "@/components/notifications/useNotifications";
import { CompassTab, ManageTab, PeopleTab } from "@/components/ui/AccentIcons";
import { Avatar } from "@/components/ui/Avatar";
import { getCurrentUser, useStore } from "@/lib/store";
import { applyThemePref, useThemePref, type ThemePref } from "@/lib/theme";
import { useThemeToggle } from "@/components/settings/ThemeSwitch";
import { cn } from "@/lib/utils";
import { useHasPlaces, useSwitchView } from "@/lib/viewMode";

const ITEM =
  "float-press relative z-10 flex h-8 min-w-0 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full px-3.5 text-nav font-medium text-ink focus-visible:outline-2 focus-visible:outline-(--focus-ring) data-on:bg-(--view-switch-on) data-on:font-semibold [&_svg]:size-[18px]";

const EXPLORE_RE = /^\/(houses|places|collections(\/.*)?|co-living\/.*)?$/;

/** The areas' capsule (inside the bar's row, ExploreBar). Render inside Suspense (usePathname). */
export function DesktopNav() {
  const t = useTranslations("nav.desktop");
  const pathname = usePathname() ?? "";
  const store = useStore();
  const unread = useMessagesUnread().chats;
  const me = store.currentUserId;
  const item = (key: string, href: string, label: string, icon: (active: boolean) => ReactNode, active: boolean, badge?: number) => (
    <Link key={key} href={href} aria-current={active ? "page" : undefined} data-on={active || undefined} aria-label={label} data-tooltip={label} className={ITEM}>
      <span className="relative flex">
        {icon(active)}
        {badge !== undefined && badge > 0 && (
          <span aria-hidden className="absolute -right-2 -top-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-(--accent) px-1 text-badge font-semibold leading-none tabular-nums text-on-signal">
            {badge > 9 ? "9+" : badge}
          </span>
        )}
      </span>
      <span data-nav-label className="max-xl:hidden">{label}</span>
    </Link>
  );
  const on = (prefix: string) => pathname === prefix || pathname.startsWith(`${prefix}/`);
  return (
    <div data-action-capsule data-desktop-nav role="navigation" aria-label={t("label")} className="material relative flex h-(--float-height) shrink-0 items-center gap-0.5 rounded-full px-1 max-lg:hidden">
      {item("explore", "/", t("explore"), (a) => <CompassTab aria-hidden active={a} strokeWidth={a ? 1.5 : 1.75} />, EXPLORE_RE.test(pathname))}
      {me ? (
        <>
          {item("people", "/people", t("people"), (a) => <PeopleTab aria-hidden active={a} strokeWidth={a ? 1.5 : 1.75} />, on("/people"))}
          {item("messages", "/messages", t("messages"), (a) => <MessageCircle aria-hidden strokeWidth={a ? 2 : 1.75} />, on("/messages"), unread)}
          {item("manage", "/manage", t("manage"), (a) => <ManageTab aria-hidden active={a} strokeWidth={a ? 1.5 : 1.75} />, on("/manage"))}
        </>
      ) : (
        <>
          {item("how", "/how-it-works", t("howItWorks"), () => <Info aria-hidden strokeWidth={1.75} />, on("/how-it-works"))}
          {item("owners", "/owners", t("owners"), () => <BuildingComplexPlus aria-hidden strokeWidth={1.75} />, on("/owners"))}
        </>
      )}
    </div>
  );
}

/** Right of ♡: the avatar and its menu (signed in) or "Log in" · "Join" (guest). From 1024px. Render inside Suspense (usePathname). */
export function DesktopAccount() {
  const t = useTranslations("nav.desktop");
  const store = useStore();
  const me = getCurrentUser(store);
  const requireAuth = useRequireAuth();
  if (!me)
    return (
      <div data-account-zone className="pointer-events-auto flex shrink-0 items-center gap-3 max-lg:hidden">
        <ThemeButton />
        <button type="button" data-account-capsule onClick={() => requireAuth(undefined, { reason: "login" })} className="material float-press flex h-(--float-height) items-center rounded-full px-4 text-nav font-medium text-ink">
          {t("logIn")}
        </button>
        <button type="button" data-account-capsule onClick={() => requireAuth(undefined, { reason: "signup" })} className="float-press flex h-(--float-height) items-center rounded-full bg-ink px-4 text-nav font-semibold text-(--text-inverse) shadow-(--float-shadow)">
          {t("join")}
        </button>
      </div>
    );
  return (
    <div data-account-zone className="pointer-events-auto flex shrink-0 items-center gap-3 max-lg:hidden">
      <ThemeButton />
      <AvatarMenu />
    </div>
  );
}

/** ☾ / ☀ (CLAUDE.md "Desktop-Navigation oben"): a round button like Saved – the moon in the light mode, the sun in the dark one; a click switches
 *  light ↔ dark. The same choice as Appearance in the avatar's menu and Settings (lib/theme – the cookie and the account). */
function ThemeButton() {
  const t = useTranslations("settings.ui.appearance");
  const { mode, toggle } = useThemeToggle();
  const Icon = mode === "dark" ? Sun : Moon;
  const label = mode === "dark" ? t("toLight") : t("toDark");
  return (
    <button type="button" data-account-capsule onClick={toggle} aria-label={label} data-tooltip={label} className="material float-press grid size-(--float-height) place-items-center rounded-full text-(--text)!">
      <Icon aria-hidden className="size-[18px]" strokeWidth={1.75} />
    </button>
  );
}

/** The avatar's menu: Profile · Settings · List your place (or Owner view) · How it works · Appearance (Light · Dark · System) · Log out. */
function AvatarMenu() {
  const t = useTranslations("nav.desktop");
  const store = useStore();
  const me = getCurrentUser(store);
  const pathname = usePathname() ?? "";
  const router = useRouter();
  const hasPlaces = useHasPlaces();
  const switchView = useSwitchView(router.push);
  const pref = useThemePref();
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
  if (!me) return null;
  const ringed = pathname === "/profile" || pathname.startsWith("/profile/") || pathname === "/settings" || pathname.startsWith("/settings/");
  const setTheme = (next: ThemePref) => {
    applyThemePref(next);
    store.setAppearance(next);
  };
  const row = "flex h-10 w-full items-center gap-3 rounded-xl px-3 text-body text-ink transition-colors duration-150 hover:bg-(--float-hover) focus-visible:outline-2 focus-visible:outline-(--focus-ring)";
  const close = () => setOpen(false);
  return (
    <div ref={wrap} className="pointer-events-auto relative shrink-0">
      <button
        type="button"
        data-account-capsule
        aria-label={t("account")}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((v) => !v)}
        className={cn("material float-press grid size-(--float-height) place-items-center overflow-hidden rounded-full", ringed && "ring-2 ring-(--accent) ring-offset-2 ring-offset-(--bg)")}
      >
        <Avatar user={me} size="xs" className="max-w-none" />
      </button>
      {open && (
        <div id={menuId} role="menu" aria-label={t("account")} className="material absolute right-0 top-[calc(100%+8px)] w-64 rounded-2xl p-1.5 shadow-(--float-shadow)">
          <Link role="menuitem" href="/profile" onClick={close} className={row}>
            <UserRound aria-hidden className="size-4 text-muted" strokeWidth={1.75} />
            {t("profile")}
          </Link>
          <Link role="menuitem" href="/settings" onClick={close} className={row}>
            <SettingsIcon aria-hidden className="size-4 text-muted" strokeWidth={1.75} />
            {t("settings")}
          </Link>
          {hasPlaces ? (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                close();
                switchView("owner");
              }}
              className={row}
            >
              <ArrowLeftRight aria-hidden className="size-4 text-muted" strokeWidth={1.75} />
              {t("ownerView")}
            </button>
          ) : (
            <Link role="menuitem" href="/list-your-place" onClick={close} className={row}>
              <BuildingComplexPlus aria-hidden className="size-4 text-muted" strokeWidth={1.75} />
              {t("listPlace")}
            </Link>
          )}
          <Link role="menuitem" href="/how-it-works" onClick={close} className={row}>
            <BookOpen aria-hidden className="size-4 text-muted" strokeWidth={1.75} />
            {t("howItWorks")}
          </Link>
          <div className="px-3 pb-1.5 pt-2">
            <p className="text-small text-muted">{t("appearance")}</p>
            <div role="radiogroup" aria-label={t("appearance")} className="mt-2 grid grid-cols-3 gap-1 rounded-full bg-(--chip-bg) p-0.5">
              {(["light", "dark", "system"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={pref === value}
                  onClick={() => setTheme(value)}
                  className={cn("h-8 rounded-full text-small transition-colors duration-150", pref === value ? "bg-(--chip-on-bg) font-semibold text-(--chip-on-text)" : "text-muted hover:text-ink")}
                >
                  {t(value)}
                </button>
              ))}
            </div>
          </div>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              close();
              store.logout();
              router.push("/");
            }}
            className={row}
          >
            <LogOut aria-hidden className="size-4 text-muted" strokeWidth={1.75} />
            {t("logOut")}
          </button>
        </div>
      )}
    </div>
  );
}
