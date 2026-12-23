// The House's extras (CLAUDE.md "House-Seite: linksbündig, Fakten-Panel, Extras"): what the place has, from ONE fixed list – each with its
// icon and a hue (an existing token, never orange: orange is only the brand's "join" signal). At most HOUSE_EXTRAS_MAX per House. The words
// are in en.ts (house.extras.<key>). Stored as Stay.houseExtras (Stay.extras is the host's paid offers – a different thing).
import { Bike, Building2, CookingPot, Dumbbell, Flame, Flower2, Laptop, Sprout, Sun, Waves, WavesLadder, WashingMachine, Wifi, type LucideIcon } from "lucide-react";

export const HOUSE_EXTRA_KEYS = ["gym", "pool", "coworking", "fastWifi", "surfNearby", "yoga", "garden", "kitchen", "washer", "bikes", "sauna", "rooftop", "beach"] as const;
export type HouseExtraKey = (typeof HOUSE_EXTRA_KEYS)[number];

/** At most this many extras per House (the flow stops adding, the page shows them all). */
export const HOUSE_EXTRAS_MAX = 6;

type Hue = "green" | "blue" | "teal" | "pink" | "indigo";

export const HOUSE_EXTRAS: Record<HouseExtraKey, { icon: LucideIcon; hue: Hue }> = {
  gym: { icon: Dumbbell, hue: "pink" },
  pool: { icon: WavesLadder, hue: "blue" },
  coworking: { icon: Laptop, hue: "indigo" },
  fastWifi: { icon: Wifi, hue: "indigo" },
  surfNearby: { icon: Waves, hue: "teal" },
  yoga: { icon: Flower2, hue: "pink" },
  garden: { icon: Sprout, hue: "green" },
  kitchen: { icon: CookingPot, hue: "teal" },
  washer: { icon: WashingMachine, hue: "blue" },
  bikes: { icon: Bike, hue: "green" },
  sauna: { icon: Flame, hue: "pink" },
  rooftop: { icon: Building2, hue: "indigo" },
  beach: { icon: Sun, hue: "teal" },
};

/** The hue's token (globals.css --card-icon-*) – readable on light and dark. */
export function extraHue(key: HouseExtraKey): string {
  return `var(--card-icon-${HOUSE_EXTRAS[key].hue})`;
}

export function isHouseExtra(k: string): k is HouseExtraKey {
  return (HOUSE_EXTRA_KEYS as readonly string[]).includes(k);
}
