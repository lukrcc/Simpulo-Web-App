// The navigation's icons (Lucide): the phones' tab bar and the desktop header (its filled forms: header/FilledNavIcons.tsx).
import { Building2, CalendarCheck, Heart, House, Lightbulb, Megaphone, MessageCircle, User, type LucideIcon } from "lucide-react";

/** Keyed by the nav item's label key (src/components/layout/nav.ts). */
export const NAV_ICONS = {
  /** Houses (the feed – was "Explore") */
  explore: House,
  /** Simpulo Places (CLAUDE.md "Navigation neu – Houses & Places") */
  places: Building2,
  /** "Manage" (was "Your houses"): a calendar with a tick – the sliders are only for filters (CLAUDE.md "Such-Kapsel und Panels") */
  houses: CalendarCheck,
  messages: MessageCircle,
  /** Phones' tab bar only – on desktop Profile is in the avatar menu */
  profile: User,
  // Logged out
  saved: Heart,
  host: Megaphone,
  howItWorks: Lightbulb,
} as const satisfies Record<string, LucideIcon>;
