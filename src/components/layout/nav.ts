import type { LucideIcon } from "lucide-react";
import { NAV_ICONS } from "@/config/nav";

export interface NavItem {
  href: "/" | "/places" | "/you" | "/messages" | "/profile" | "/saved";
  /** Message key under nav.items */
  labelKey: "explore" | "places" | "host" | "howItWorks" | "houses" | "you" | "messages" | "profile" | "saved";
  icon: LucideIcon;
  /** Who sees the tab: guests only, logged-in members only, or everyone */
  audience: "guest" | "member" | "all";
  /** The desktop header's own label (message key under nav.items), e.g. "Your houses" – the tab bar keeps labelKey */
  headerLabelKey?: "yourHouses";
  /** Phones' tab bar only – on desktop the avatar menu leads there */
  tabBarOnly?: true;
}

export const NAV_ITEMS: readonly NavItem[] = [
  // Houses (/ – the feed) and Places, for everyone (CLAUDE.md "Navigation neu – Houses & Places in der Tab-Leiste").
  { href: "/", labelKey: "explore", icon: NAV_ICONS.explore, audience: "all" },
  { href: "/places", labelKey: "places", icon: NAV_ICONS.places, audience: "all" },
  { href: "/you", labelKey: "you", icon: NAV_ICONS.you, audience: "member" },
  { href: "/messages", labelKey: "messages", icon: NAV_ICONS.messages, audience: "member" },
  { href: "/profile", labelKey: "profile", icon: NAV_ICONS.profile, audience: "member", tabBarOnly: true },
  // Logged out on phones: their saved Houses (the heart on every card).
  { href: "/saved", labelKey: "saved", icon: NAV_ICONS.saved, audience: "guest", tabBarOnly: true },
];

/**
 * Desktop header, logged in or out the same: Your houses · Messages (Profile is in the avatar menu; logged out the two member
 * tabs open the auth sheet instead). Phones' tab bar (BottomTabBar): logged in Explore · Houses · [+] · Messages · Profile; logged out
 * Explore · Saved · [Log in].
 */
export function navItemsFor(loggedIn: boolean, place: "header" | "tabBar" = "tabBar"): readonly NavItem[] {
  // The header has no "Explore" (CLAUDE.md "Kopfleiste – drei Zonen"): the logo and the search lead there.
  if (place === "header") return NAV_ITEMS.filter((item) => item.audience === "member" && !item.tabBarOnly);
  return NAV_ITEMS.filter((item) => item.audience === "all" || item.audience === (loggedIn ? "member" : "guest"));
}

export function isNavActive(href: NavItem["href"], pathname: string | null): boolean {
  if (!pathname) return false;
  // Your houses: /your-houses and everything under it (one House, editing).
  // You (Manage and Network in one): /you and the Manage sub-pages (one House, editing, "See all").
  // Houses (/you): your Houses, money and people (/houses/costs, /houses/people) and one House's page (/houses/[id]).
  if (href === "/you") return pathname === "/you" || pathname.startsWith("/manage/") || /^\/houses\/[^/]+/.test(pathname);
  // Explore covers the feed, House pages and the city landing pages.
  if (href === "/") return pathname === "/" || pathname === "/houses" || /^\/(house|co-living|collections)\//.test(pathname);
  // Places: the list and a place's page – not listing your own (/places/new).
  if (href === "/places") return pathname === "/places" || (pathname.startsWith("/places/") && pathname !== "/places/new");
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Phones (< md), the same in Safari and in the installed app (CLAUDE.md "Mobile"): a slim graphite header (wordmark · search) and the tab bar
 * at the bottom. Focus flows and an open chat have neither tab bar nor (where they bring their own head) the header.
 */
/** Focus flows with their own head: Open a House (FocusHeader), editing a House, Edit profile / onboarding, an open chat. */
function hasOwnHead(pathname: string): boolean {
  // /waitlist: a page of its own, no header, no tab bar (CLAUDE.md "Warteliste-Seite").
  return pathname === "/create" || pathname === "/waitlist" || /^\/(owner\/)?messages\/[^/]+/.test(pathname) || /^\/manage\/[^/]+\/edit$/.test(pathname) || pathname === "/settings/profile";
}

/** The mobile header: everywhere except where a flow brings its own head. */
export function hidesMobileHeader(pathname: string): boolean {
  // No header on Manage, Messages, Profile and Settings (CLAUDE.md "Header final" A): the content starts at the top – phones too.
  return hasOwnHead(pathname) || /^\/(manage|messages|profile|settings)(\/|$)/.test(pathname);
}

/**
 * No tab bar: the focus flows (Open a House, editing, Edit profile / onboarding, the welcome step, the password page), an open chat, the
 * public House page (its action strip is the screen's bottom bar) and /get. Requests, payments and login are sheets over their page – they
 * cover the bar.
 */
export function hidesTabBar(pathname: string, loggedIn = false): boolean {
  // The public House page: signed in the tab bar stays (CLAUDE.md "Öffentliche House-Seite im Karten-Stil"; below 1100px its booking bar
  // still takes the bar's place – html[data-house-bar]); logged out none.
  // An open chat (CLAUDE.md "Messages – Tab-Leiste in der Chatliste"): from 744px the list stands beside it with the compact bar; phones
  // hide the bar there by CSS (the chat's own screen, globals.css) – so the chat routes don't hide it here.
  const chat = /^\/(owner\/)?messages\/[^/]+/.test(pathname);
  // Open a House (CLAUDE.md "Tab-Leiste in den Abläufen"): the bar stays from 744px (the flow saves its draft itself); phones hide it by CSS
  // (globals.css, [data-search-page="create"]) – their focus head and Back/Next bar stay as they were.
  return (hasOwnHead(pathname) && !chat && pathname !== "/create") || (pathname.startsWith("/house/") && !loggedIn) || pathname === "/app" || pathname === "/welcome" || pathname === "/preview" || (pathname === "/list-your-place" && !loggedIn);
}
