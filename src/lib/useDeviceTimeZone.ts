"use client";

import { useSyncExternalStore } from "react";
import { deviceTimeZone } from "./timeZone";

const noSubscribe = () => () => {};

/** The device's time zone – null during server rendering and hydration (lib/timeZone.ts). */
export function useDeviceTimeZone(): string | null {
  return useSyncExternalStore(noSubscribe, deviceTimeZone, () => null);
}
