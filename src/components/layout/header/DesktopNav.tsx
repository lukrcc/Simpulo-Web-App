"use client";

// The desktop's one top bar (CLAUDE.md "Top-Bar: Suche · Nav · Aktionen", from 1024px): the areas exactly in the window's middle, no capsule –
// signed in Explore · Network · Messages · Manage, as a guest Explore · How it works · For owners. The active area bold with one gliding stroke
// under it; in the flows none.
// Right of ♡ the theme button (☾/☀) and the account: signed in the avatar (its menu), as a guest "Log in" and "Join" (the one filled capsule). Phones and tablets
// below 1024px: nothing of this – they keep the tab bar.
import { Building2, CalendarDays, Inbox, KeyRound, MessageCircle, Moon, Sun, SunMedium, UserRound, Wallet } from "lucide-react";
import { useRouter } from "next/navigation";
import { useOwnerLive, useSwitchView, useViewMode } from "@/lib/viewMode";
import { useThemeToggle } from "@/components/settings/ThemeSwitch";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { useRequireAuth } from "@/components/auth/AuthProvider";
import { CompassTab, HousePlusAccent, PeopleAccent } from "@/components/ui/AccentIcons";
import { useOpenHouseEntry } from "@/components/platform/useOpenHouseEntry";
import { Img } from "@/components/ui/Img";
import { CountBadge } from "@/components/ui/CountBadge";
import { getCurrentUser, useStore } from "@/lib/store";
import { useNavBadges } from "@/lib/useNavBadges";
import { cn } from "@/lib/utils";

// The capsule's four entries (CLAUDE.md "Nav-Kapsel: alle Einträge gleiches Verhalten"): ONE NavItem – Explore · Network │ Find my people ·
// Open a House. Plain links: regular in the secondary grey, hover only the words a little darker (150ms), active (its page or its flow)
// semibold in the primary colour; in every state transparent – no background, border, shadow or outline, no tap highlight, no press; a focus
// ring only on :focus-visible. Each word keeps the room of its bold version (an invisible copy in 600, height 0). The only difference: the two
// actions' icons in the accent.
const NAV_ITEM =
  "relative flex h-full shrink-0 items-center gap-2 whitespace-nowrap rounded-full border-0 bg-transparent px-3 text-nav font-normal text-ink shadow-none outline-none transition-colors duration-150 [-webkit-tap-highlight-color:transparent] hover:bg-transparent hover:text-ink active:bg-transparent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--focus-ring) data-on:font-semibold data-on:text-ink data-on:hover:text-ink [&_svg]:size-[18px]";
/** The word, with an invisible bold copy under it that holds the width (height 0). */
const WORD = "inline-flex flex-col after:invisible after:block after:h-0 after:overflow-hidden after:font-semibold after:content-[attr(data-text)]";

/** The icon box with its count (CLAUDE.md "Messages-Badge = Kopie des Houses-Badge"): ONE piece of JSX for Houses (the key) and Messages
 *  (the bubble) – 24 × 24, relative, the badge at −6 / −6. Never inside a zoomed or scaled element. */
export function BadgeIcon({ icon, count, className }: { icon: ReactNode; count: number; className?: string }) {
  return (
    <span data-badge-box className={cn("relative grid size-6 shrink-0 place-items-center", className)}>
      {icon}
      <CountBadge count={count} />
    </span>
  );
}

export function NavItem({ href, label, icon, active, accent = false, badge = 0, locked }: { href: string; label: string; icon: ReactNode; active: boolean; /** Find my people / Open a House: the icon in the accent */ accent?: boolean; /** A count on the icon (You: the open tasks) */ badge?: number; /** Greyed with this note (owner view in review: Requests, Payouts) */ locked?: string }) {
  void accent; // Find people / Start a House: no orange icon any more (CLAUDE.md "Notch – Texte und Icons in der Textfarbe").
  return (
    <Link href={href} aria-label={locked ? `${label} – ${locked}` : label} data-tooltip={locked} aria-current={active ? "page" : undefined} data-on={active || undefined} data-nav-item className={cn(NAV_ITEM, locked && "opacity-45")}>
      <BadgeIcon icon={icon} count={badge} />
      <span data-nav-word data-text={label} className={WORD}>
        {label}
      </span>
    </Link>
  );
}

/** Houses: one link to the Houses tab – the badge too (CLAUDE.md "Houses-Badge = neue Needs-you-Einträge": no dropdown). The badge counts
 *  Needs-you entries new since the tab was last opened (lib/useNavBadges.ts). */
function HousesNavItem({ label, active, badge }: { label: string; active: boolean; badge: number }) {
  return (
    <span data-houses-nav className="relative flex h-full shrink-0">
      <NavItem href="/you" label={label} icon={<KeyRound aria-hidden strokeWidth={1.75} />} active={active} badge={badge} />
    </span>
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
  // The owner view (CLAUDE.md "Eigentümer-Bereich – Grundgerüst"): the same notch, other entries.
  const owner = useOwnerNav(pathname);
  if (owner) return <OwnerNav pathname={pathname} />;
  return (
    <nav data-desktop-nav aria-label={t("label")} className="flex h-full shrink-0 items-center gap-1 max-lg:hidden">
      <NavItem href="/" label={t("explore")} icon={<CompassTab aria-hidden active={false} strokeWidth={1.75} />} active={EXPLORE_RE.test(pathname)} />
      {/* You (CLAUDE.md "You-Tab"): Manage and Network in one; its badge the open tasks (the round Manage button is gone). */}
      <HousesNavItem label={t("you")} active={on("/you") || on("/manage") || /^\/houses\/[^/]+/.test(pathname)} badge={signedIn ? badges.manage : 0} />
      <NavItem href="/go" label={tc("findPeople")} icon={<PeopleAccent aria-hidden />} active={on("/go")} accent />
      <NavItem href={openEntry.href} label={tc("openHouse")} icon={<HousePlusAccent aria-hidden />} active={on("/create")} accent />
    </nav>
  );
}

/** In the owner view: signed in, and the view is "owner" or the page is under /owner. */
function useOwnerNav(pathname: string): boolean {
  const viewMode = useViewMode();
  const signedIn = Boolean(useStore().currentUserId);
  return signedIn && (viewMode === "owner" || pathname.startsWith("/owner"));
}

/** The owner's notch entries: Today · Calendar · Places · Requests · Payouts · Messages. */
function OwnerNav({ pathname }: { pathname: string }) {
  const t = useTranslations("nav.owner");
  const tt = useTranslations("owner.today");
  // In review (CLAUDE.md "Eigentümer-Onboarding vereinfacht"): Requests and Payouts greyed until a place is live.
  const live = useOwnerLive();
  const on = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const entries = [
    { href: "/owner/today", key: "today", icon: SunMedium },
    { href: "/owner/calendar", key: "calendar", icon: CalendarDays },
    { href: "/owner/places", key: "places", icon: Building2 },
    { href: "/owner/requests", key: "requests", icon: Inbox },
    { href: "/owner/payouts", key: "payouts", icon: Wallet },
    { href: "/owner/messages", key: "messages", icon: MessageCircle },
  ] as const;
  return (
    <nav data-desktop-nav aria-label={t("label")} className="flex h-full shrink-0 items-center gap-1 max-lg:hidden">
      {entries.map(({ href, key, icon: Icon }) => (
        <NavItem key={href} href={href} label={t(key)} icon={<Icon aria-hidden strokeWidth={1.75} />} active={on(href) || (key === "places" && pathname.startsWith("/places/"))} locked={!live && (key === "requests" || key === "payouts") ? tt("locked") : undefined} />
      ))}
    </nav>
  );
}

/** Right in the owner view: "Back to Simpulo" (short, same style) instead of Messages (Messages is in the notch then). */
function OwnerSwitchRound() {
  const t = useTranslations("nav.owner");
  const router = useRouter();
  const switchView = useSwitchView(router.push);
  return (
    <div data-round-zone className="pointer-events-auto flex shrink-0 items-center gap-2 max-lg:hidden">
      <button type="button" data-account-capsule onClick={() => switchView("travel")} className="material float-press flex h-(--float-height) items-center gap-2 rounded-full px-4 text-nav font-medium text-ink">
        {t("toTravel")}
      </button>
    </div>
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
  const owner = useOwnerNav(pathname);
  if (!me) return null;
  if (owner) return <OwnerSwitchRound />;
  const active = pathname === "/messages" || pathname.startsWith("/messages/");
  // Messages (CLAUDE.md "Messages-Badge = Kopie des Houses-Badge"): a plain link like the capsule's entries – no .material, no
  // [data-account-capsule] (that one is zoomed 1.1 in the top bar) – and the very same BadgeIcon as Houses, only the count is Messages'.
  return (
    <div data-round-zone className="pointer-events-auto flex shrink-0 items-center gap-2 max-lg:hidden">
      <Link
        href="/messages"
        aria-label={t("messages")}
        data-tooltip={t("messages")}
        aria-current={active ? "page" : undefined}
        data-round-on={active || undefined}
        className={cn("relative grid size-(--float-height) shrink-0 place-items-center rounded-full outline-none [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--focus-ring) [&_svg]:size-[18px]", "text-ink")}
      >
        <BadgeIcon icon={<MessageCircle aria-hidden strokeWidth={1.75} />} count={badges.messages} />
      </Link>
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

/**
 * The avatar (CLAUDE.md "Profil → Einstellungen im macOS-Stil"): no menu any more – a click opens Settings (Profile & sign-in, Log out and the
 * legal links live there). Active while you're in Settings: a 2px ring INSIDE the circle (globals.css `[data-avatar-button][data-active]::after`) – the avatar keeps its size. Under SiteHeader's Suspense (usePathname).
 */
function AvatarMenu() {
  const t = useTranslations("nav.desktop");
  const me = getCurrentUser(useStore());
  const pathname = usePathname();
  if (!me) return null;
  const active = pathname === "/settings" || pathname.startsWith("/settings/");
  return (
    <Link
      href="/settings"
      data-account-capsule
      data-avatar-button
      aria-label={t("settings")}
      data-tooltip={t("settings")}
      aria-current={active ? "page" : undefined}
      data-active={active || undefined}
      className={cn("pointer-events-auto float-press grid size-(--float-height) shrink-0 place-items-center overflow-hidden rounded-full bg-(--fill) shadow-(--float-shadow)")}
    >
      {/* The photo fills the circle (object-cover); no photo: a neutral circle with the person's silhouette. */}
      {me.photos[0] ? <Img src={me.photos[0]} alt="" width={40} height={40} className="size-full object-cover" /> : <UserRound aria-hidden className="size-[18px] text-muted" strokeWidth={1.75} />}
    </Link>
  );
}
