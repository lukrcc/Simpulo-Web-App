"use client";

import { Building2, CalendarDays, Inbox, MessageCircle, LogIn, Moon, Plus, Sun, SunMedium, Wallet, type LucideIcon } from "lucide-react";
import { useThemeToggle } from "@/components/settings/ThemeSwitch";
import { useOpenHouseEntry } from "@/components/platform/useOpenHouseEntry";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useHydrated } from "@/lib/useHydrated";
import { useRequireAuth } from "@/components/auth/AuthProvider";
import { useMessagesUnread } from "@/components/notifications/useNotifications";
import { Avatar } from "@/components/ui/Avatar";
import { getCurrentUser, isThreadUnread, simpuloUnreadCount, useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { filledIconOf } from "./header/FilledNavIcons";
import { CompassTab, HouseTab, PlaceTab } from "@/components/ui/AccentIcons";
import { useNavBadges } from "@/lib/useNavBadges";
import { hidesTabBar, isNavActive, NAV_ITEMS, type NavItem } from "./nav";
import { useViewMode } from "@/lib/viewMode";
import { ProfileTrigger } from "@/components/profile/ProfileModal";
import { useNow } from "@/lib/useNow";
import { PLACE_REQUEST_HOURS } from "@/config/policies";

/** Owner view (CLAUDE.md "Eigentümer-Bereich – Grundgerüst"): Today · Calendar · Places · Requests · Payouts · Messages from 744px; phones
 *  Today · Calendar · Requests · Profile (Places, Payouts, Messages stay reachable from Today and the profile). */
const OWNER_TABS: readonly { href: string; key: "today" | "places" | "calendar" | "requests" | "payouts" | "messages"; icon: LucideIcon }[] = [
  { href: "/owner/today", key: "today", icon: SunMedium },
  { href: "/owner/calendar", key: "calendar", icon: CalendarDays },
  { href: "/owner/places", key: "places", icon: Building2 },
  { href: "/owner/requests", key: "requests", icon: Inbox },
  { href: "/owner/payouts", key: "payouts", icon: Wallet },
];
/** The owner's Messages (/owner/messages) – only the owner chats and Simpulo Support (CLAUDE.md "Owner view – Messages"). */
const OWNER_MESSAGES = { href: "/owner/messages", key: "messages" as const, icon: MessageCircle };

const item = (href: NavItem["href"]) => NAV_ITEMS.find((i) => i.href === href)!;
/** The tabs drawn with an accent detail (components/ui/AccentIcons). */
const ACCENT_TABS: Partial<Record<NavItem["href"], typeof HouseTab>> = { "/": HouseTab, "/places": PlaceTab };

/** Phones: one cell, the icon over its word (13px), centred. From 744px: a capsule entry, the icon beside its word. */
export const CELL =
  "press float-press bar-cell flex h-full w-full flex-col items-center justify-center gap-1 text-small transition-colors duration-200 md:h-8 md:w-auto md:flex-row md:gap-2 md:rounded-full md:px-3.5 md:text-nav focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--focus-ring)";
/** The page you're on: the primary text colour with a soft surface (from 744px); the others grey. */
/** The page you're on: only the primary text colour and the filled icon – no surface (CLAUDE.md "Tab-Leiste im iOS-Glas-Stil"). */
const ON = "font-semibold text-ink";
// (From 1100px the words sit on the glass: inactive the secondary grey, the one you're on the primary colour – no surface.)
export const OFF = "font-medium text-muted hover:text-ink";

/**
 * "Your Simpulo" – the personal navigation, ONE component for every width (CLAUDE.md "Persönliche Navigation als schwebende Leiste unten"):
 * Explore · Your houses · Messages (unread chats as a badge) · the avatar "Profile" – straight to your own profile page, the centre for your
 * account (CLAUDE.md "Profil ohne Pop-up"; no menu). Logged out: Explore · Log in · Sign up. The header keeps only the discovery and "Open a House".
 *  · Phones (< 744px): the fixed tab bar at the bottom over the full width, 56px + the safe area, icon over word; it stays put. Here (and on
 *    tablets, whose header has no "Open a House") the "+" sits in the middle.
 *  · From 744px: a floating capsule, centred, 20px above the window's edge (and its safe area), 44px high (compact about 40), 6px inside,
 *    14px medium words, 18px icons, the avatar 22px; from 1100px a lighter glass with a hairline edge and a very soft shadow, icon beside
 *    word. A fixed form (CLAUDE.md "Schwebende Leiste: feste Form"): always there, always the same size, no animation while scrolling. Never
 *    over an open panel, sheet or dialog.
 * Pages end above it (--tabbar-clear, globals.css). Not on focus flows or an open chat (nav.ts hidesTabBar). Render inside Suspense.
 */
/**
 * Unread chats on Messages, like iOS (CLAUDE.md "Messages-Badge wie bei iOS", "Badge kleiner und sauber"): a small capsule at the icon's top
 * right, overlapping it a little, never reaching the word – 14px high, at least 14px wide (one digit: a circle); neutral, no red (CLAUDE.md
 * "Badge minimalistisch und neutral"): graphite with a white number (light), light grey with a dark one (dark) – --badge-bg / --badge-fg; no
 * ring, no shadow; 10px semibold, tabular figures, exactly centred; from 10 "9+". None without unread chats.
 */
function UnreadBadge({ count }: { count: number }) {
  return (
    <span
      aria-hidden
      data-unread-badge
      className={cn(
        // 14px high; one digit a circle, "9+" a capsule with 4px each side; the number exactly centred (flex, line height 1 – text-badge).
        // From 744px the one badge (CLAUDE.md "Akzentfarbe Orange als System"): --accent, a white number, no ring, nudged into the icon.
        "absolute -right-[5px] -top-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-(--badge-bg) text-badge font-semibold text-(--badge-fg) tabular-nums md:-right-1 md:-top-0.5 md:h-4 md:min-w-4 md:bg-(--accent) md:text-on-signal",
        count > 9 && "px-1",
      )}
    >
      {count > 9 ? "9+" : count}
    </span>
  );
}

export function BottomTabBar() {
  const pathname = usePathname();
  const store = useStore();
  const me = getCurrentUser(store);
  // Your own profile: the old /profile (edit mode) or your card's /u/{profile id}.
  const ownProfile = Boolean(me) && (isNavActive("/profile", pathname) || pathname === "/me");
  const requireAuth = useRequireAuth();
  const t = useTranslations("nav");
  const unread = useMessagesUnread().chats;
  // The "+": Open a House – before the launch without an accepted application "Apply to host".
  const openEntry = useOpenHouseEntry();
  const navRef = useRef<HTMLElement>(null);
  // No tab bar for visitors (CLAUDE.md "Besucher-Explore = eingeloggtes Explore"): the header has "Open a House" and "Log in". It follows the
  // store's login, so it appears right after signing in – no reload.
  // Visitors have it too now (CLAUDE.md "Navigation neu – Houses & Places in der Tab-Leiste"): Houses · Places · Log in (+ light/dark).
  const hidden = hidesTabBar(pathname, Boolean(me));
  const hydrated = useHydrated();
  const viewMode = useViewMode();
  const owner = Boolean(me) && (viewMode === "owner" || pathname.startsWith("/owner"));
  // Unread owner chats (the travel badge counts the other chats).
  const ownerUnread = store.threads.filter((th) => th.type === "owner" && Boolean(me) && th.participantIds.includes(me?.id ?? "") && isThreadUnread(store, th)).length;
  const plansUnread = simpuloUnreadCount(store);
  // You's badge: the open tasks (lib/useNavBadges.ts – the same count the top bar's You shows).
  const youBadge = useNavBadges().manage;
  // Open requests whose 48 h haven't run out (expired ones aren't waiting any more).
  const nowMs = useNow();
  const pendingRequests = store.placeRequests.filter((r) => r.status === "pending" && (nowMs === null || Date.parse(r.createdAt) + PLACE_REQUEST_HOURS * 3_600_000 > nowMs) && store.places.some((p) => p.id === r.placeId && p.ownerId === me?.id)).length;
  // What the bar covers (--tabbar-clear, globals.css): it counts by default; a route without the bar says "none".
  useEffect(() => {
    if (!hidden) return;
    document.documentElement.dataset.tabbar = "none";
    return () => {
      delete document.documentElement.dataset.tabbar;
    };
  }, [hidden]);
  // The admin keeps its own navigation (side list, "Bereiche") from 744px – no bar there (phones keep it).
  const admin = pathname.startsWith("/admin");
  useEffect(() => {
    if (!admin) return;
    document.documentElement.dataset.tabbarTablet = "none";
    return () => {
      delete document.documentElement.dataset.tabbarTablet;
    };
  }, [admin]);

  // The bar is fixed (its room is --tabbar-clear in CSS, set from the server on): it draws only after mount, so the first render – server,
  // Suspense fallback and browser – is the same (nothing), whatever the login, the view or the route (CLAUDE.md "Kopfzeile ohne Hydration-Fehler").
  if (hidden || !hydrated) return null;

  const tab = (href: NavItem["href"], label: string, extra?: ReactNode, liClass = "", wide?: string) => {
    const active = isNavActive(href, pathname);
    // Houses, Places and Manage carry ONE accent detail on the page you're on (CLAUDE.md "Akzentfarbe Orange als System": the door, the pin's
    // dot, the tick – from 744px); Messages keeps its filled bubble in the text colour (its accent is the badge); inactive all grey.
    const Accent = ACCENT_TABS[href];
    const Icon = active ? filledIconOf(item(href)) : item(href).icon;
    // Explore from 744px (CLAUDE.md "Obere Leiste final"): the compass, active on the feed, /places and in the flows (phones keep the house).
    const explore = href === "/";
    const wideActive = explore && (active || /^\/(places|go|create)(\/|$)/.test(pathname));
    return (
      <li key={href} className={cn("flex-1 md:flex-none", liClass)}>
        <Link href={href} aria-current={active ? "page" : undefined} aria-label={extra ? t("itemUnreadCount", { label, count: unread }) : undefined} data-tooltip={wide ?? label} className={cn(CELL, active ? ON : OFF, !active && wideActive && "md:font-semibold md:text-ink")}>
          <span className="relative flex">
            {explore && <CompassTab aria-hidden active={wideActive} className="size-[22px] max-md:hidden md:size-[18px]" strokeWidth={wideActive ? 1.5 : 1.75} />}
            {Accent ? (
              <Accent aria-hidden active={active} className={cn("size-[22px] md:size-[18px]", explore && "md:hidden")} strokeWidth={active ? 1.5 : 1.75} />
            ) : (
              <Icon aria-hidden className="size-[22px] md:size-[18px]" strokeWidth={active ? 1.5 : 1.75} />
            )}
            {extra}
          </span>
          {wide ? (
            <span className="bar-label">
              <span className="md:hidden">{label}</span>
              <span className="max-md:hidden">{wide}</span>
            </span>
          ) : (
            <span className="bar-label">{label}</span>
          )}
        </Link>
      </li>
    );
  };
  const ownerTab = ({ href, key, icon: Icon }: (typeof OWNER_TABS)[number], extra?: ReactNode, tabletUp = false) => {
    const active = pathname === href || pathname.startsWith(`${href}/`) || (key === "places" && pathname.startsWith("/places/"));
    return (
      <li key={href} className={cn("flex-1 md:flex-none", tabletUp && "max-md:hidden")}>
        <Link href={href} aria-current={active ? "page" : undefined} data-tooltip={t(`owner.${key}`)} className={cn(CELL, active ? ON : OFF)}>
          <span className="relative flex">
            <Icon aria-hidden className="size-[22px] md:size-[18px]" strokeWidth={active ? 2.25 : 1.75} />
            {extra}
          </span>
          <span className="bar-label">{t(`owner.${key}`)}</span>
        </Link>
      </li>
    );
  };
  // Straight under <body> (a portal once hydrated): no parent with transform, filter or overflow can break its glass.
  const bar = (
      <nav
        ref={navRef}
        aria-label={t("yourSimpulo")}
        data-site-header
        data-tab-bar
        className={cn(
          "header-glass glass-bar tab-bar fixed inset-x-0 bottom-0 z-40 pb-(--safe-bottom)",
          "md:inset-x-auto md:left-0 md:right-0 md:mx-auto md:bottom-[calc(12px+var(--safe-bottom))] md:w-fit md:max-w-[calc(100%-32px)] md:rounded-full md:px-1.5 md:pb-0 md:shadow-(--shadow-float) split:shadow-none",
          admin && "md:hidden",
        )}
      >
        <ul className="flex h-14 items-stretch px-1 md:h-(--bar-h) md:items-center md:gap-0.5 md:px-0">
          {owner ? (
            <>
              {ownerTab(OWNER_TABS[0])}
              {ownerTab(OWNER_TABS[1])}
              {ownerTab(OWNER_TABS[2], undefined, true)}
              {ownerTab(OWNER_TABS[3], pendingRequests > 0 ? <UnreadBadge count={pendingRequests} /> : undefined)}
              {ownerTab(OWNER_TABS[4], undefined, true)}
              {ownerTab(OWNER_MESSAGES, ownerUnread > 0 ? <UnreadBadge count={ownerUnread} /> : undefined, true)}
              {/* Phones: Profile as the fourth tab (CLAUDE.md "Eigentümer-Bereich – Grundgerüst"). */}
              {me && (
                <li className="flex-1 md:hidden">
                  <ProfileTrigger userId={me.id} data-tooltip={t("owner.profile")} className={cn(CELL, OFF)}>
                    <span className="flex size-6 overflow-hidden rounded-full">
                      <Avatar user={me} size="xs" className="max-w-none" />
                    </span>
                    <span className="bar-label">{t("owner.profile")}</span>
                  </ProfileTrigger>
                </li>
              )}
            </>
          ) : (
          <>
          {/* Unread notices about your plans (CLAUDE.md "Benachrichtigungen bei Intent-Treffern"): a badge on Houses and Manage. */}
          {/* From 744px (CLAUDE.md "Navigation umbauen"): Explore · Manage · Messages · Profile – Places lives in the top bar; phones keep "Houses"
              and their Places tab. */}
          {tab("/", t("items.explore"), me && plansUnread > 0 ? <UnreadBadge count={plansUnread} /> : undefined, "md:order-1", t("items.exploreWide"))}
          {me ? (
            <>
              {/* You (CLAUDE.md "You-Tab": Manage and Network in one): Explore · You · Messages · Profile; its badge the open tasks. */}
              {tab("/you", t("items.you"), youBadge > 0 ? <UnreadBadge count={youBadge} /> : undefined, "md:order-2")}
              {/* Open a House: phones and tablets only (their header has none) – in the middle, never orange. */}
              <li className="flex flex-1 items-center justify-center split:hidden md:order-5 md:flex-none">
                <Link href={openEntry.href} aria-label={openEntry.allowed ? t("openHouse") : openEntry.label} className="press flex h-10 w-14 items-center justify-center rounded-full bg-(--header-pill-active) text-ink md:h-8 md:w-11 transition-colors duration-150 active:bg-(--header-pill-hover)">
                  <Plus aria-hidden className="size-6" strokeWidth={2.25} />
                </Link>
              </li>
              {tab(
                "/messages",
                t("items.messages"),
                unread > 0 ? <UnreadBadge count={unread} /> : undefined,
                "md:order-3",
              )}
              {/* Profile: your own card as the pop-up over this page – no navigation (CLAUDE.md "Profil als Pop-up"). */}
              <li className="flex-1 md:order-6 md:flex-none">
                <ProfileTrigger userId={me.id} data-tooltip={t("items.profile")} className={cn(CELL, ownProfile ? ON : OFF)}>
                  <span className={cn("flex size-6 overflow-hidden rounded-full transition-shadow md:size-[22px]", ownProfile && "ring-2 ring-ink/40")}>
                    <Avatar user={me} size="xs" className="max-w-none" />
                  </span>
                  <span className="bar-label">{t("items.profile")}</span>
                </ProfileTrigger>
              </li>
            </>
          ) : (
            <>
              <li className="flex-1 md:flex-none">
                <button type="button" onClick={() => requireAuth(undefined, { reason: "login" })} data-tooltip={t("logIn")} className={cn(CELL, OFF)}>
                  <LogIn aria-hidden className="size-[22px] md:size-[18px]" strokeWidth={1.75} />
                  <span className="bar-label">{t("logIn")}</span>
                </button>
              </li>
            </>
          )}
          </>
          )}
          {/* Light ↔ dark at the end (CLAUDE.md "Hell/Dunkel in der Tab-Leiste wieder da"), after "Profile" and a fine upright line; the icon
              shows where it goes – the moon in the light mode, the sun in the dark one. From 744px; phones have it in Settings (no room).
              The one place for it (the profile's gear menu has no Appearance). md:order keeps it last behind the reordered tabs. */}
          <li aria-hidden className="mx-1 h-5 w-px self-center bg-line max-md:hidden md:order-7" />
          <li className="max-md:hidden md:order-8">
            <ThemeToggleButton />
          </li>
        </ul>
      </nav>
  );
  return (
    <>
      {createPortal(bar, document.body)}
    </>
  );
}

/** The tab bar's light/dark button: the same size and colour as the other icons (18px, the inactive grey, the primary on hover); its words
 *  (aria-label and the tooltip) say where it goes – "Dark mode" / "Light mode". */
function ThemeToggleButton() {
  const t = useTranslations("settings.ui.appearance");
  const { mode, toggle } = useThemeToggle();
  const Icon = mode === "dark" ? Sun : Moon;
  return (
    <button type="button" onClick={toggle} aria-label={mode === "dark" ? t("toLight") : t("toDark")} className={cn(CELL, OFF, "md:px-2.5")}>
      <Icon aria-hidden className="size-[22px] md:size-[18px]" strokeWidth={1.75} />
    </button>
  );
}
