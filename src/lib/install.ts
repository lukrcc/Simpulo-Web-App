"use client";

import { DEV_SETTINGS_KEY, readDevSetting, subscribeDevSettings, useDevSetting } from "./devSettings";
import { useSyncExternalStore } from "react";
import { track } from "./analytics";
import { removeObsoleteStorage } from "./storage";

export type Platform = "ios" | "android" | "desktop" | "unknown";

/** Chrome's install prompt event – not part of the standard DOM typings. */
export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

// iOS has no appinstalled event: installs there aren't counted (that would need a mark on the device – CLAUDE.md "Speicherung und Tracker").
// The event fires once, early, on any page. Catch it at module load (this module is imported from the root
// layout) so /install can still use it after a client-side navigation.
let deferredPrompt: BeforeInstallPromptEvent | null = null;
const promptListeners = new Set<() => void>();
const notifyPrompt = () => promptListeners.forEach((listener) => listener());

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault(); // we show our own button instead of Chrome's mini-infobar
    deferredPrompt = event as BeforeInstallPromptEvent;
    notifyPrompt();
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    notifyPrompt();
    track("app_installed", { via: "appinstalled", platform: detectPlatform(), ref: landingRef() });
  });
}

// ─── Where a visitor came from (?ref=), kept for the session ─────────────────────

// Kept in memory for this page load only – nothing stored (CLAUDE.md "Speicherung und Tracker").
let landing: string | null | undefined;
function rememberLandingRef() {
  if (landing !== undefined) return;
  try {
    const query = new URLSearchParams(window.location.search);
    // ?src= (the printed and profile QR codes: src=qr; invites: src=invite) or ?ref= (where a link was seen – on an invite it's the sharer's id,
    // so src comes first)
    landing = query.get("src") ?? query.get("ref");
  } catch {
    landing = null;
  }
}
/** The ?ref= (or ?src=) this page load started with ("footer", "get", "house-qr", "qr" …), or null. */
export function landingRef(): string | null {
  return landing ?? null;
}

function subscribePrompt(listener: () => void) {
  promptListeners.add(listener);
  return () => promptListeners.delete(listener);
}

export function useInstallPrompt(): BeforeInstallPromptEvent | null {
  return useSyncExternalStore(subscribePrompt, () => deferredPrompt, () => null);
}

/** Forget the prompt once it has been used – Chrome only allows calling prompt() once per event. */
export function clearInstallPrompt() {
  deferredPrompt = null;
  notifyPrompt();
}

/**
 * Where Simpulo is open: iOS Safari, iOS in another browser (Chrome, Firefox, Edge – they can't add to the home screen), Android Chrome,
 * Android in another browser, a computer. "unknown" on the server and during hydration.
 */
export type Browser = "ios-safari" | "ios-other" | "android-chrome" | "android-other" | "desktop" | "unknown";
/** The social apps' own browsers (they can't install anything): open in the real browser instead. */
export type InAppBrowser = "instagram" | "tiktok" | "facebook" | "linkedin" | "snapchat" | null;

function detectInApp(ua: string): InAppBrowser {
  if (/Instagram/i.test(ua)) return "instagram";
  if (/musical_ly|Bytedance|TikTok/i.test(ua)) return "tiktok";
  if (/FBAN|FBAV|FB_IAB/i.test(ua)) return "facebook";
  if (/LinkedInApp/i.test(ua)) return "linkedin";
  if (/Snapchat/i.test(ua)) return "snapchat";
  return null;
}

function detectBrowser(): Browser {
  const ua = navigator.userAgent;
  const platform = detectPlatform();
  if (platform === "ios") return /CriOS|FxiOS|EdgiOS|OPiOS|GSA\//i.test(ua) || detectInApp(ua) ? "ios-other" : "ios-safari";
  if (platform === "android") return /Chrome\//i.test(ua) && !/EdgA|OPR|SamsungBrowser|Firefox/i.test(ua) && !detectInApp(ua) ? "android-chrome" : "android-other";
  return "desktop";
}

export function useBrowser(): Browser {
  return useSyncExternalStore(noSubscribe, detectBrowser, () => "unknown");
}

export function useInAppBrowser(): InAppBrowser {
  return useSyncExternalStore(noSubscribe, () => detectInApp(navigator.userAgent), () => null);
}

/** iPad (iPadOS says "Macintosh") or iPhone – where Safari's Share button sits: top right on the iPad, bottom centre on the iPhone. */
export function useIsIpad(): boolean {
  return useSyncExternalStore(noSubscribe, () => /iPad/i.test(navigator.userAgent) || (/Macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1), () => false);
}

function detectPlatform(): Platform {
  const ua = navigator.userAgent;
  // iPadOS reports itself as a Mac – tell it apart by touch support.
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) return "ios";
  if (/Android/i.test(ua)) return "android";
  return "desktop";
}

const noSubscribe = () => () => {};

/** "unknown" during server rendering and hydration, the real platform afterwards. */
export function usePlatform(): Platform {
  return useSyncExternalStore(noSubscribe, detectPlatform, () => "unknown");
}

const standaloneQuery = "(display-mode: standalone)";

/**
 * True when Simpulo runs as an installed app (home screen), not in a browser tab: display-mode standalone, iOS's navigator.standalone – or the
 * Dev menu's "Simulate installed app". <html> carries the class is-standalone then (STANDALONE_SCRIPT, before the first paint).
 */
export function isStandalone(): boolean {
  const iosStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return iosStandalone || window.matchMedia(standaloneQuery).matches || readDevSetting("installedApp");
}

/** For the inline script in app/layout.tsx: is-standalone (and, simulated in dev, sim-standalone) on <html> before anything paints. */
export const STANDALONE_SCRIPT = `try{var h=document.documentElement,s=matchMedia(${JSON.stringify(standaloneQuery)}).matches||navigator.standalone===true,d=false;if(h.getAttribute("data-app-mode")==="dev"){try{var o=JSON.parse(localStorage.getItem(${JSON.stringify(DEV_SETTINGS_KEY)})||"{}");d=!!o.installedApp;}catch(e){}}if(s||d)h.classList.add("is-standalone");if(d)h.classList.add("sim-standalone")}catch(e){}`;

function subscribeStandalone(onChange: () => void) {
  const media = window.matchMedia(standaloneQuery);
  const sync = () => {
    document.documentElement.classList.toggle("is-standalone", isStandalone());
    onChange();
  };
  media.addEventListener("change", sync);
  const off = subscribeDevSettings(sync);
  return () => {
    media.removeEventListener("change", sync);
    off();
  };
}

/**
 * Has the app (CLAUDE.md "Settings › Get the app entfernt"): installed (standalone) or – in dev – the flag "Has app". When true, every
 * get-the-app hint hides (Settings card, the Notifications line, the Houses banner, Find people's block) and push can be switched.
 */
export function useHasApp(): boolean {
  const standalone = useIsStandalone();
  const flag = useDevSetting("hasApp");
  return standalone || flag;
}

export function useIsStandalone(): boolean {
  return useSyncExternalStore(subscribeStandalone, isStandalone, () => false);
}

// ─── When the install prompt may show ──────────────────────────────────────────────

/** The three good moments: after paying your share, after joining the crew (accepted), when opening the House's group chat. */
/** "requested": right after the first request of an account ("Want to know when {host} replies?" – CLAUDE.md "Onboarding"). */
export type InstallTrigger = "paid" | "joined" | "chat" | "requested";

/** Never on the first visit, at most once a week, and off for good with "Don't show again" (or Settings › General). */
export const INSTALL_PROMPT_RULES = { minDaysBetween: 7 } as const;

/** When the hint last showed and "Don't show again" – no counters, no visit counting (never on a first visit: the moments need an account). */
const PROMPT_KEY = "simpulo:install-prompt:v2";

interface PromptLog {
  lastShownAt: string | null;
  /** "Don't show again" – no install hint any more */
  off: boolean;
}

/** Read and write in try/catch: blocked storage means no prompt at all (better never than every time). Later in the user's profile. */
function readLog(): PromptLog | null {
  try {
    const raw = localStorage.getItem(PROMPT_KEY);
    const saved = raw ? (JSON.parse(raw) as Partial<PromptLog>) : {};
    return { lastShownAt: saved.lastShownAt ?? null, off: saved.off === true };
  } catch {
    return null;
  }
}
const logListeners = new Set<() => void>();
function writeLog(log: PromptLog) {
  try {
    localStorage.setItem(PROMPT_KEY, JSON.stringify(log));
  } catch {
    // blocked
  }
  logListeners.forEach((l) => l());
}

/** Whether the install prompt may show now (the rules above). */
export function mayShowInstallPrompt(now = Date.now()): boolean {
  const log = readLog();
  if (!log || log.off) return false;
  return !log.lastShownAt || now - Date.parse(log.lastShownAt) >= INSTALL_PROMPT_RULES.minDaysBetween * 86_400_000;
}

export function noteInstallPromptShown(trigger: InstallTrigger) {
  const log = readLog();
  if (log) writeLog({ ...log, lastShownAt: new Date().toISOString() });
  track("install_prompt_shown", { trigger, ref: landingRef() });
}

export function noteInstallPromptDismissed(trigger: InstallTrigger) {
  track("install_prompt_dismissed", { trigger, ref: landingRef() });
}

/** Install hints on or off ("Don't show again" in the sheet, the switch in Settings › General). */
export function setInstallHintsOff(off: boolean) {
  const log = readLog();
  if (log) writeLog({ ...log, off });
  if (off) track("install_prompt_turned_off", { ref: landingRef() });
}
function installHintsOff(): boolean {
  return readLog()?.off ?? false;
}
function subscribeLog(listener: () => void) {
  logListeners.add(listener);
  return () => logListeners.delete(listener);
}
/** false on the server and while hydrating. */
export function useInstallHintsOff(): boolean {
  return useSyncExternalStore(subscribeLog, installHintsOff, () => false);
}

// ─── Push, asked only in the installed app ──────────────────────────────────────────

const PUSH_KEY = "simpulo:push-asked";

/**
 * Where push may be offered: the installed app on every device; in a browser tab only on Android and desktop – iOS can only notify an app on
 * the home screen, so a Safari tab gets "Install to get notified" (→ /get) instead.
 */
export function pushAllowedHere(): boolean {
  return "Notification" in window && (isStandalone() || detectPlatform() !== "ios");
}

/** Push is allowed here, nothing decided yet, and our own short sheet wasn't shown in the last 3 days (at most twice). */
export function mayAskForPush(now = Date.now()): boolean {
  try {
    if (!pushAllowedHere() || Notification.permission !== "default") return false;
    const asked = JSON.parse(localStorage.getItem(PUSH_KEY) ?? "null") as { count: number; at: string } | null;
    if (!asked) return true;
    return asked.count < 2 && now - Date.parse(asked.at) >= INSTALL_PROMPT_RULES.minDaysBetween * 86_400_000;
  } catch {
    return false;
  }
}

export function notePushAsked(trigger: InstallTrigger) {
  try {
    const asked = JSON.parse(localStorage.getItem(PUSH_KEY) ?? "null") as { count: number } | null;
    localStorage.setItem(PUSH_KEY, JSON.stringify({ count: (asked?.count ?? 0) + 1, at: new Date().toISOString() }));
  } catch {
    // blocked
  }
  track("push_prompt_shown", { trigger, ref: landingRef() });
}

/** Asks the browser itself – only after the user said yes on our sheet. */
export async function requestPush(trigger: InstallTrigger): Promise<NotificationPermission> {
  const result = await Notification.requestPermission();
  track("push_prompt_answered", { trigger, result });
  return result;
}

// ─── The in-app browser hint, once per session ───────────────────────────────────────

const IN_APP_DISMISSED_KEY = "simpulo:in-app-hint-dismissed";
export function inAppHintDismissed(): boolean {
  try {
    return sessionStorage.getItem(IN_APP_DISMISSED_KEY) === "1";
  } catch {
    return false;
  }
}
export function dismissInAppHint() {
  try {
    sessionStorage.setItem(IN_APP_DISMISSED_KEY, "1");
  } catch {
    // blocked – it just stays hidden until reload
  }
}

// At the end: everything above (keys, queries) exists by now.
if (typeof window !== "undefined") {
  rememberLandingRef();
  // What older builds stored and no longer do (first touch, visit counts …) – removed from this browser once (config/storage.ts).
  removeObsoleteStorage();
}
