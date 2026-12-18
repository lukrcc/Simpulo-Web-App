import { useSyncExternalStore } from "react";
import type { User } from "./types";

/**
 * Settings › Profile & sign-in › Devices (CLAUDE.md "Profile & sign-in neu"). This device is read from the browser after the mount; the others
 * are ⚠ MOCK sessions (the backend lists the real ones) – gone once "Log out of all other devices" ran.
 */
export interface DeviceSession {
  id: string;
  /** Browser or the installed app */
  app: "safari" | "chrome" | "firefox" | "edge" | "app" | "browser";
  device: "mac" | "windows" | "iphone" | "ipad" | "android" | "linux" | "computer";
  /** ISO time; null = now (this device) */
  lastActive: string | null;
  current?: boolean;
}

function detect(): string {
  const ua = navigator.userAgent;
  const standalone = window.matchMedia?.("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const ipad = /iPad/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
  const device = ipad ? "ipad" : /iPhone|iPod/i.test(ua) ? "iphone" : /Android/i.test(ua) ? "android" : /Windows/i.test(ua) ? "windows" : /Macintosh/i.test(ua) ? "mac" : /Linux/i.test(ua) ? "linux" : "computer";
  const app = standalone ? "app" : /Edg\//i.test(ua) ? "edge" : /Firefox|FxiOS/i.test(ua) ? "firefox" : /Chrome|CriOS/i.test(ua) ? "chrome" : /Safari/i.test(ua) ? "safari" : "browser";
  return `${app}|${device}`;
}
const noSubscribe = () => () => {};

/** This device – null during server rendering and hydration. */
export function useThisDevice(): DeviceSession | null {
  const key = useSyncExternalStore(noSubscribe, detect, () => null);
  if (!key) return null;
  const [app, device] = key.split("|") as [DeviceSession["app"], DeviceSession["device"]];
  return { id: "this", app, device, lastActive: null, current: true };
}

/** ⚠ MOCK: two other sessions, a fixed time before "now" (the clock comes from the caller – no Date in render). */
export function otherDevicesOf(user: User, now: number): DeviceSession[] {
  if (user.otherDevicesLoggedOutAt) return [];
  const day = 86_400_000;
  return [
    { id: "app-iphone", app: "app", device: "iphone", lastActive: new Date(now - 2 * day).toISOString() },
    { id: "chrome-windows", app: "chrome", device: "windows", lastActive: new Date(now - 12 * day).toISOString() },
  ];
}
