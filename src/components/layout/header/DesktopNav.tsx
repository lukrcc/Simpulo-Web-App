"use client";

// The desktop's one top bar (CLAUDE.md "Top-Bar: Suche · Nav · Aktionen", from 1024px): the areas exactly in the window's middle, no capsule –
// signed in Explore · Network · Messages · Manage, as a guest Explore · How it works · For owners. The active area bold with one gliding stroke
// under it; in the flows none.
// Right of ♡ the theme button (☾/☀) and the account: signed in the avatar (its menu), as a guest "Log in" and "Join" (the one filled capsule). Phones and tablets
// below 1024px: nothing of this – they keep the tab bar.
import { ProfileTrigger } from "@/components/profile/ProfileModal";
import { KeyRound, LogOut, MessageCircle, Moon, Settings as SettingsIcon, Smartphone, Sun, UserRound, ArrowLeftRight, CircleHelp } from "lucide-react";
import { openGetApp } from "@/components/GetAppDialog";
import { useIsStandalone } from "@/lib/install";
import { useThemeToggle } from "@/components/settings/ThemeSwitch";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useRequireAuth } from "@/components/auth/AuthProvider";
import { CompassTab, HousePlusAccent, PeopleAccent } from "@/components/ui/AccentIcons";
import { useOpenHouseEntry } from "@/components/platform/useOpenHouseEntry";
import { Img } from "@/components/ui/Img";
import { CountBadge } from "@/components/ui/CountBadge";
import { getCurrentUser, useStore } from "@/lib/store";
import { useNavBadges } from "@/lib/useNavBadges";
import { cn } from "@/lib/utils";
import { useSwitchView } from "@/lib/viewMode";
import { useIsAdmin } from "@/lib/admin/access";

// The capsule's four entries (CLAUDE.md "Nav-Kapsel: alle Einträge gleiches Verhalten"): ONE NavItem – Explore · Network │ Find my people ·
// Open a House. Plain links: regular in the secondary grey, hover only the words a little darker (150ms), active (its page or its flow)
// semibold in the primary colour; in every state transparent – no background, border, shadow or outline, no tap highlight, no press; a focus
// ring only on :focus-visible. Each word keeps the room of its bold version (an invisible copy in 600, height 0). The only difference: the two
// actions' icons in the accent.
const NAV_ITEM =
  "relative flex h-full shrink-0 items-center gap-2 whitespace-nowrap rounded-full border-0 bg-transparent px-3 text-nav font-normal text-muted shadow-none outline-none transition-colors duration-150 [-webkit-tap-highlight-color:transparent] hover:bg-transparent hover:text-ink/80 active:bg-transparent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--focus-ring) data-on:font-semibold data-on:text-ink data-on:hover:text-ink [&_svg]:size-[18px]";
/** The word, with an invisible bold copy under it that holds the width (height 0). */
const WORD = "inline-flex flex-col after:invisible after:block after:h-0 after:overflow-hidden after:font-semibold after:content-[attr(data-text)]";

export function NavItem({ href, label, icon, active, accent = false, badge = 0 }: { href: string; label: string; icon: ReactNode; active: boolean; /** Find my people / Open a House: the icon in the accent */ accent?: boolean; /** A count on the icon (You: the open tasks) */ badge?: number }) {
  return (
    <Link href={href} aria-label={label} aria-current={active ? "page" : undefined} data-on={active || undefined} data-nav-item className={NAV_ITEM}>
      <span className={cn("relative flex", accent && "text-(--accent)")}>
        {icon}
        {/* Top left on the icon, slightly overlapping – like Messages (CLAUDE.md "Notch im Light Mode sichtbar"). */}
        <CountBadge count={badge} side="left" className="-left-2.5 -top-2" />
      </span>
      <span data-nav-word data-text={label} className={WORD}>
        {label}
      </span>
    </Link>
  );
}

const EXPLORE_RE = /^\/(houses|places|collections(\/.*)?|co-living\/.*)?$/;

/** The capsule's entries (TopBar) – the same for everyone. Render inside Suspense (usePathname). */
export function DesktopNav() {
  const t = useTranslations("nav.desktop");
  const tc = useTranslations("explore.capsule");
  const pathname = usePathname() ?? "";
  // Open a House: the existing way in (before the launch "Apply to host"; the first time the host onboarding) – guests run the flow too.
  const openEntry = useOpenHouseEntry();
  const on = (prefix: string) => pathname === prefix || pathname.startsWith(`${prefix}/`);
  const badges = useNavBadges();
  const signedIn = Boolean(useStore().currentUserId);
  return (
    <nav data-desktop-nav aria-label={t("label")} className="flex h-full shrink-0 items-center gap-1 max-lg:hidden">
      <NavItem href="/" label={t("explore")} icon={<CompassTab aria-hidden active={false} strokeWidth={1.75} />} active={EXPLORE_RE.test(pathname)} />
      {/* You (CLAUDE.md "You-Tab"): Manage and Network in one; its badge the open tasks (the round Manage button is gone). */}
      <NavItem href="/you" label={t("you")} icon={<KeyRound aria-hidden strokeWidth={1.75} />} active={on("/you") || on("/manage") || /^\/houses\/[^/]+/.test(pathname)} badge={signedIn ? badges.manage : 0} />
      <NavItem href="/go" label={tc("findPeople")} icon={<PeopleAccent aria-hidden />} active={on("/go")} accent />
      <NavItem href={openEntry.href} label={tc("openHouse")} icon={<HousePlusAccent aria-hidden />} active={on("/create")} accent />
    </nav>
  );
}

/** Right: Messages and Manage as round buttons (signed in) – the icon grey, on their page the primary colour on a slightly darker circle. */
export function DesktopRound() {
  const t = useTranslations("nav.desktop");
  const pathname = usePathname() ?? "";
  const store = useStore();
  // The badges come from one hook (lib/useNavBadges.ts) – never worked out in the icons.
  const badges = useNavBadges();
  const me = store.currentUserId;
  if (!me) return null;
  const round = (key: string, href: string, label: string, icon: ReactNode, active: boolean, badge: ReactNode) => (
    <Link
      key={key}
      href={href}
      aria-label={label}
      data-tooltip={label}
      aria-current={active ? "page" : undefined}
      data-round-on={active || undefined}
      data-account-capsule
      className={cn("material float-press pointer-events-auto relative grid size-(--float-height) shrink-0 place-items-center rounded-full", active ? "text-ink" : "text-muted hover:text-ink")}
    >
      {/* The badge right on the icon (top left, slightly overlapping), not off at the button's edge. */}
      <span className="relative grid place-items-center">
        {icon}
        {badge}
      </span>
    </Link>
  );
  return (
    <div data-round-zone className="pointer-events-auto flex shrink-0 items-center gap-2 max-lg:hidden">
      {round(
        "messages",
        "/messages",
        t("messages"),
        <MessageCircle aria-hidden className="size-[18px]" strokeWidth={1.75} />,
        pathname === "/messages" || pathname.startsWith("/messages/"),
        // The unread badge top LEFT on the button (CLAUDE.md "Top-Navigation als eine Gruppe").
        <CountBadge count={badges.messages} side="left" className="-left-2.5 -top-2" />,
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
      <div data-account-zone className="pointer-events-auto flex shrink-0 items-center gap-2 max-lg:hidden">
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
    <div data-account-zone className="pointer-events-auto flex shrink-0 items-center gap-2 max-lg:hidden">
      {/* The theme always stays its own button in the bar, between Saved and the avatar (CLAUDE.md "Theme-Toggle bleibt"). */}
      <ThemeButton />
      <AvatarMenu />
    </div>
  );
}

/** ☾ / ☀: a round button like the others – the moon in the light mode, the sun in the dark one; a click switches light ↔ dark (the same choice
 *  as Theme in the avatar's menu and Settings – lib/theme). */
function ThemeButton() {
  const t = useTranslations("settings.ui.appearance");
  const { mode, toggle } = useThemeToggle();
  const Icon = mode === "dark" ? Sun : Moon;
  const label = mode === "dark" ? t("toLight") : t("toDark");
  return (
    <button type="button" data-account-capsule data-theme-button onClick={toggle} aria-label={label} data-tooltip={label} className="material float-press grid size-(--float-height) place-items-center rounded-full text-ink">
      <Icon aria-hidden className="size-[18px]" strokeWidth={1.75} />
    </button>
  );
}

/** The avatar's menu (CLAUDE.md "Top-Bar final"): Profile · Theme (Light · Dark · System) · Settings · (Owner view with a place) · Log out. */
function AvatarMenu() {
  const t = useTranslations("nav.desktop");
  const store = useStore();
  const me = getCurrentUser(store);
  const router = useRouter();
  const switchView = useSwitchView(router.push);
  // The owner view only for admins (CLAUDE.md "Avatar-Menü schlank"): null while the sign-in is being looked up – then nothing.
  const isAdmin = useIsAdmin() === true;
  // "Get the app" – not in the installed app.
  const standalone = useIsStandalone();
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
  const row = "flex h-10 w-full items-center gap-3 rounded-xl px-3 text-body text-ink transition-colors duration-150 hover:bg-(--chip-bg) focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-(--focus-ring)";
  const rule = <div role="separator" aria-hidden className="mx-3 my-1.5 h-px bg-(--line)" />;
  const legal = "rounded text-small text-muted underline-offset-4 hover:text-ink hover:underline focus-visible:outline-2 focus-visible:outline-(--focus-ring)";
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
        data-avatar-button
        className="float-press grid size-(--float-height) place-items-center overflow-hidden rounded-full bg-(--fill) shadow-(--float-shadow)"
      >
        {/* The photo fills the circle (object-cover), no ring; no photo: a neutral circle with the person's silhouette. */}
        {me.photos[0] ? (
          <Img src={me.photos[0]} alt="" width={40} height={40} className="size-full object-cover" />
        ) : (
          <UserRound aria-hidden className="size-[18px] text-muted" strokeWidth={1.75} />
        )}
      </button>
      {/* A solid surface (light white 98 %, dark the raised surface 98 %), never glass – readable over the bar's dark scroll state too. */}
      {open && (
        <div id={menuId} role="menu" aria-label={t("account")} data-avatar-menu className="absolute right-0 top-[calc(100%+8px)] w-72 rounded-(--card-radius) bg-(--avatar-menu-bg) p-1.5 text-ink shadow-(--shadow-md)">
          <ProfileTrigger role="menuitem" userId={me.id} onOpen={close} className={cn(row, "h-auto py-2")}>
            <span className="size-10 shrink-0 overflow-hidden rounded-full bg-(--fill)">{me.photos[0] ? <Img src={me.photos[0]} alt="" width={40} height={40} className="size-full object-cover" /> : <UserRound aria-hidden className="m-2.5 size-5 text-muted" strokeWidth={1.75} />}</span>
            <span className="flex min-w-0 flex-col items-start text-left">
              <span className="truncate font-semibold text-ink">{me.name}</span>
              <span className="text-small text-muted">{t("viewProfileCard")}</span>
            </span>
          </ProfileTrigger>
          {rule}
          <Link role="menuitem" href="/settings" onClick={close} className={row}>
            <SettingsIcon aria-hidden className="size-4 text-muted" strokeWidth={1.75} />
            {t("settings")}
          </Link>
          <Link role="menuitem" href="/help" onClick={close} className={row}>
            <CircleHelp aria-hidden className="size-4 text-muted" strokeWidth={1.75} />
            {t("help")}
          </Link>
          {!standalone && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                close();
                openGetApp();
              }}
              className={row}
            >
              <Smartphone aria-hidden className="size-4 text-muted" strokeWidth={1.75} />
              {t("getApp")}
            </button>
          )}
          {isAdmin && (
            <>
              {rule}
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
            </>
          )}
          {rule}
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
          <p className="flex flex-wrap items-center gap-x-1.5 px-3 pb-1.5 pt-2.5 text-small text-muted">
            <Link href="/impressum" onClick={close} className={legal}>
              {t("impressum")}
            </Link>
            <span aria-hidden>·</span>
            <Link href="/privacy" onClick={close} className={legal}>
              {t("privacy")}
            </Link>
            <span aria-hidden>·</span>
            <Link href="/terms" onClick={close} className={legal}>
              {t("terms")}
            </Link>
          </p>
        </div>
      )}
    </div>
  );
}
