// The navigation's icons (Lucide): the phones' tab bar and the desktop header (its filled forms: header/FilledNavIcons.tsx).
import { CalendarCheck, Heart, KeyRound, House, Lightbulb, MapPin, Megaphone, MessageCircle, User, type LucideIcon } from "lucide-react";

/** Keyed by the nav item's label key (src/components/layout/nav.ts). */
export const NAV_ICONS = {
  /** Houses (the feed – was "Explore") */
  explore: House,
  /** Simpulo Places (CLAUDE.md "Navigation neu – Houses & Places"): the map pin (CLAUDE.md "Akzentfarbe Orange als System") */
  places: MapPin,
  /** "Manage" (was "Your houses"): a calendar with a tick – the sliders are only for filters (CLAUDE.md "Such-Kapsel und Panels") */
  houses: CalendarCheck,
  /** Houses (was "You", CLAUDE.md "You-Tab → Houses"): a key – the Houses you're in, host and search */
  you: KeyRound,
  messages: MessageCircle,
  /** Phones' tab bar only – on desktop Profile is in the avatar menu */
  profile: User,
  // Logged out
  saved: Heart,
  host: Megaphone,
  howItWorks: Lightbulb,
} as const satisfies Record<string, LucideIcon>;
