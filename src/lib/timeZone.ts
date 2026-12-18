import type { User } from "./types";

/**
 * The person's time zone (Settings › General › Region): their own pick (`User.timeZone`), else the device's – detected after the mount.
 * Quiet hours read it (lib/notify). Null while rendering on the server.
 */
export const deviceTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

export function timeZoneOf(user: Pick<User, "timeZone"> | undefined, device: string | null): string | null {
  return user?.timeZone ?? device;
}

/** "HH:MM" now in a time zone (unknown zone or none: the device's clock). */
export function hhmmIn(timeZone: string | undefined, at = new Date()): string {
  try {
    return new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone }).format(at);
  } catch {
    return `${String(at.getHours()).padStart(2, "0")}:${String(at.getMinutes()).padStart(2, "0")}`;
  }
}

/** Every IANA zone the browser knows (fallback: a short list). */
export function allTimeZones(): string[] {
  const intl = Intl as typeof Intl & { supportedValuesOf?: (key: "timeZone") => string[] };
  return intl.supportedValuesOf?.("timeZone") ?? ["UTC", "Europe/Berlin", "Europe/London", "Europe/Lisbon", "America/New_York", "America/Mexico_City", "Asia/Bangkok", "Asia/Makassar", "Australia/Sydney"];
}
