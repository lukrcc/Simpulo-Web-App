"use client";

// Dev-only switches that aren't feature flags (Dev menu › Scenario / Data & look), kept in this browser (localStorage, try/catch). Outside
// APP_MODE "dev" every reader gets the defaults – nothing here ever changes what users see.
import { useSyncExternalStore } from "react";
import { APP_MODE } from "./appMode";

/** "House role": Auto = the real role (lib/useHouseRole.ts); otherwise /h/[id] shows that role's view. */
export type HouseRoleOverride = "auto" | "visitor" | "member" | "host";
export const HOUSE_ROLE_OVERRIDES: readonly HouseRoleOverride[] = ["auto", "visitor", "member", "host"];

export interface DevSettings {
  houseRole: HouseRoleOverride;
  /** "Simulate installed app": is-standalone on <html>, safe areas 47px / 34px, no install hints (lib/install.ts) */
  installedApp: boolean;
  /** "Admin role": off = the admin (Lukas) is treated as a user – /admin is a 404 (lib/admin/access.ts) */
  adminRole: boolean;
  /** "House day" (time travel, lib/arc.ts useArcNow): the day of every House the arc pretends it is (1 = its first day); null = today */
  arcDay: number | null;
  /** "Clock" (time travel for deadlines, lib/clock.ts): hours added to now – requests, payments, reminders, countdowns; 0 = real time */
  clockHours: number;
  /** "Simulate offline": the app behaves as without a connection (lib/useOnline.ts – the banner, the error pages) */
  simOffline: boolean;
  /** "Agreements" (lib/consent.ts): simulate a new version of the Terms or of the community guidelines – everyone has to agree again */
  consentBump: "terms" | "code" | null;
  /** "View as" (lib/privacy.ts canSee): someone else's profile seen from this context; null = the real one */
  viewAs: "anonymous" | "signedIn" | "host" | "crew" | "friend" | null;
  /** "Now tile" (Manage, CLAUDE.md "Manage – Now-Zustände"): force a) now · b) next · c) none; "auto" = the real one */
  nowTile: "auto" | "now" | "next" | "none";
  /** "Find people result" (CLAUDE.md "Find my people – Ablauf und Ergebnis"): force A Houses · B people · C nobody; "auto" = the real one */
  findResult: "auto" | "a" | "b" | "c";
  /** "Find people: found" (CLAUDE.md "Find my people – Suche und Gefunden"): play the "found" moment before the result (for later, testable now) */
  findFound: boolean;
  /** "Daten" (CLAUDE.md "Daten: Test / Launch", replaces the platform phase's switch): Test = the full mock (Houses, hosts, crews, chats,
   *  money, network); Launch = the release day as a newly registered person sees it – no invented people, no Houses, nothing of their own. */
  dataMode: "test" | "launch";
  /** "Manage: empty state" (CLAUDE.md "Manage überarbeitet"): show Manage as for someone with no Houses, plans or tasks */
  /** The search capsule's wordmark (CLAUDE.md "Logo-Varianten"): A "simpulo" + the orange dot · B the last "o" orange, no dot */
  /** The label after it: none · "search" in the app's type · "search" in script (Caveat) */
  searchLabel: "none" | "sans" | "script";
  /** The floating bars' material (CLAUDE.md "Material der schwebenden Leisten"): solid (default) · glass – top bar and tab bar alike */
  barMaterial: "solid" | "glass";
  /** The top navigation (CLAUDE.md "Top-Navigation als hängende Leiste – Experiment"): the capsules, or one hanging bar with a notch –
   *  for now "notch" by default (light or dark by the theme; also outside dev, where the defaults always apply) */
  navStyle: "capsules" | "notch";
  /** The nav style was picked by hand in the menu – only then a stored navStyle counts (an older default "capsules" was saved along with
   *  every other setting and would hide the new default) */
  navStylePicked: boolean;
  /** Light mode only (CLAUDE.md "Light-Mode-Varianten testen"): current (white notch with outline, page #EFECE8) · swap (white page, warm
   *  light-grey notch, no outline) · island (white page, a near-black notch with light words) */
  lightTheme: "current" | "swap" | "island";
}

const DEFAULTS: DevSettings = { houseRole: "auto", installedApp: false, adminRole: true, arcDay: null, clockHours: 0, simOffline: false, consentBump: null, viewAs: null, nowTile: "auto", findResult: "auto", findFound: false, dataMode: "test", searchLabel: "sans", barMaterial: "solid", navStyle: "notch", navStylePicked: false, lightTheme: "current" };
export const DEV_SETTINGS_KEY = "simpulo:dev";
const DEV = APP_MODE === "dev";

const listeners = new Set<() => void>();
let current: DevSettings | null = null;

function read(): DevSettings {
  if (current) return current;
  try {
    const stored = JSON.parse(localStorage.getItem(DEV_SETTINGS_KEY) ?? "{}") as Partial<DevSettings>;
    // A navStyle saved before it was picked by hand (the old default "capsules", saved with every other setting) is ignored once.
    if (stored.navStylePicked !== true) delete stored.navStyle;
    // The theme picks light or dark now (one "notch"): an older "notch-light" / "notch-dark" is "notch".
    if (typeof stored.navStyle === "string" && stored.navStyle.startsWith("notch")) stored.navStyle = "notch";
    current = { ...DEFAULTS, ...stored };
  } catch {
    current = DEFAULTS;
  }
  return current;
}

export function subscribeDevSettings(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The installed-app simulation on <html>: is-standalone (like a real install) and sim-standalone (the simulated safe areas). */
function applyInstalledApp(on: boolean) {
  const html = document.documentElement;
  html.classList.toggle("sim-standalone", on);
  if (on) html.classList.add("is-standalone");
  else if (!window.matchMedia("(display-mode: standalone)").matches && (navigator as Navigator & { standalone?: boolean }).standalone !== true) html.classList.remove("is-standalone");
}

export function setDevSetting<K extends keyof DevSettings>(key: K, value: DevSettings[K]) {
  current = { ...read(), [key]: value, ...(key === "navStyle" && { navStylePicked: true }) };
  try {
    localStorage.setItem(DEV_SETTINGS_KEY, JSON.stringify(current));
  } catch {
    // not saved – still switched for this visit
  }
  if (key === "installedApp") applyInstalledApp(value as boolean);
  for (const listener of listeners) listener();
}

/** Outside React: the setting right now (defaults outside dev and on the server). */
export function readDevSetting<K extends keyof DevSettings>(key: K): DevSettings[K] {
  return !DEV || typeof window === "undefined" ? DEFAULTS[key] : read()[key];
}

export function useDevSetting<K extends keyof DevSettings>(key: K): DevSettings[K] {
  return useSyncExternalStore(subscribeDevSettings, () => readDevSetting(key), () => DEFAULTS[key]);
}

/** The simulated House day (lib/arc.ts) – for useSyncExternalStore; always null outside dev. */
export function readArcDay(): number | null {
  return DEV && typeof window !== "undefined" ? read().arcDay : null;
}
