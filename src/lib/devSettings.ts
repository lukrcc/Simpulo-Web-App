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
  /** "View as" (lib/privacy.ts canSee): someone else's profile seen from this context; null = the real one */
  viewAs: "anonymous" | "signedIn" | "host" | "crew" | "friend" | null;
  /** "Now tile" (Manage, CLAUDE.md "Manage – Now-Zustände"): force a) now · b) next · c) none; "auto" = the real one */
  nowTile: "auto" | "now" | "next" | "none";
  /** "Has places" (CLAUDE.md "Settings: List a place / Your places"): the mock's seeded places of the signed-in person count – off (default): they don't,
   *  so "List a place" shows; places one creates in the session always count. */
  hasPlaces: boolean;
  /** "Find people result" (CLAUDE.md "Find my people – Ablauf und Ergebnis"): force A Houses · B people · C nobody; "auto" = the real one */
  findResult: "auto" | "a" | "b" | "c";
  /** "Daten" (CLAUDE.md "Daten: Test / Launch", replaces the platform phase's switch): Test = the full mock (Houses, hosts, crews, chats,
   *  money, network); Launch = the release day as a newly registered person sees it – no invented people, no Houses, nothing of their own. */
  dataMode: "test" | "launch";
  /** "Notch" (CLAUDE.md "Notch – Kapseln entfernt"): light mode's notch surface flat (default) or a soft vertical gradient – to compare */
  notchSurface: "flat" | "gradient";
  /** The label after it: none · "search" in the app's type · "search" in script (Caveat) */
  searchLabel: "none" | "sans" | "script";
  /** "Has app" (CLAUDE.md "Settings › Get the app entfernt"): the person has the app – every get-the-app hint hides, the push column works */
  hasApp: boolean;
  /** "Wallet" (CLAUDE.md "Bezahl-Sheet: Wallets dynamisch"): auto = from the user agent (lib/payments/wallet.ts), else force one or none */
  wallet: "auto" | "apple_pay" | "google_pay" | "none";
}

const DEFAULTS: DevSettings = { houseRole: "auto", installedApp: false, adminRole: true, arcDay: null, clockHours: 0, viewAs: null, nowTile: "auto", hasPlaces: false, findResult: "auto", dataMode: "test", notchSurface: "flat", searchLabel: "sans", hasApp: false, wallet: "auto" };
export const DEV_SETTINGS_KEY = "simpulo:dev";
const DEV = APP_MODE === "dev";

const listeners = new Set<() => void>();
let current: DevSettings | null = null;

function read(): DevSettings {
  if (current) return current;
  try {
    const stored = JSON.parse(localStorage.getItem(DEV_SETTINGS_KEY) ?? "{}") as Partial<DevSettings>;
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
  current = { ...read(), [key]: value };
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
