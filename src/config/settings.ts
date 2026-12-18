// Settings like the Mac's System Settings (CLAUDE.md "Settings – aufräumen (bestehende Struktur behalten)"): a fixed sidebar and the chosen area
// beside it. The sidebar's rows as data – a new entry is one line here, no UI change. The account card on top is "Profile & sign-in" (fixed in
// the view). Words in en.ts `settings.ui.*`.

export type SettingsIcon = "bell" | "shield" | "card" | "settings" | "help" | "admin" | "badge" | "phone" | "housePlus" | "houseKey";

export interface SettingsEntry {
  id: string;
  /** Key under settings.ui */
  title: string;
  icon: SettingsIcon;
  href: string;
  /** The sidebar's block (thin lines between them): main · general · more */
  group: "main" | "general" | "more";
  /** Only for admins (the Admin entry; the mock role is Dev menu › "Admin role", lib/devSettings.ts adminRole) */
  adminOnly?: boolean;
  /** Not in the installed app (Get the app) */
  browserOnly?: boolean;
  /** The owners' area (CLAUDE.md "Eigentümer-Bereich – Grundgerüst"), only with PLACES_OWNER: "none" – only without a place of one's own,
   *  "some" – only with one */
  places?: "none" | "some" | "any";
  /** Also switches the view (Your rentals → the owner view) */
  action?: "ownerView";
}

/** Under the account card, in three blocks with thin lines (CLAUDE.md "Settings – aufräumen (bestehende Struktur)"):
 *  Notifications · Privacy & safety · Verification · Payments | General · Get the app · Help & contact | Your rentals (PLACES_OWNER) · Admin. */
export const SETTINGS_ENTRIES: SettingsEntry[] = [
  { id: "notifications", title: "nav.notifications", icon: "bell", href: "/settings/notifications", group: "main" },
  { id: "privacy", title: "nav.privacy", icon: "shield", href: "/settings/privacy", group: "main" },
  { id: "verification", title: "nav.verification", icon: "badge", href: "/settings/verification", group: "main" },
  { id: "payments", title: "nav.payments", icon: "card", href: "/settings/payments", group: "main" },
  { id: "general", title: "nav.general", icon: "settings", href: "/settings/general", group: "general" },
  { id: "help", title: "nav.helpContact", icon: "help", href: "/settings/help", group: "general" },
  // "Your rentals" (CLAUDE.md "Settings › Your rentals"): a normal Settings page – an intro without a place, the places, payouts and the
  // owner dashboard with one. Only behind PLACES_OWNER; never opens the onboarding straight away.
  { id: "yourRentals", title: "nav.yourRentals", icon: "houseKey", href: "/settings/rentals", places: "any", group: "more" },
  { id: "admin", title: "general.admin", icon: "admin", href: "/admin", adminOnly: true, group: "more" },
];

/** The areas behind /settings/<area> and the pages behind one (/settings/<area>/<page>). /settings itself opens "signin". */
export const SETTINGS_SECTIONS = ["signin", "notifications", "privacy", "verification", "payments", "general", "help", "rentals"] as const;
export type SettingsSection = (typeof SETTINGS_SECTIONS)[number];
export const SETTINGS_SUBPAGES = ["payments/currency", "payments/receipts", "general/currency", "general/timezone"] as const;
export type SettingsSubpage = (typeof SETTINGS_SUBPAGES)[number];
/** Old names (and old #hash links) still land in the right place. */
export const SETTINGS_ALIASES: Record<string, SettingsSection> = {
  payouts: "payments",
  preferences: "general",
  appearance: "general",
  language: "general",
  account: "general",
  about: "help",
  rentOut: "rentals",
  owner: "rentals",
  // "Get the app" is no area any more (CLAUDE.md "Settings › Get the app entfernt"): a small card under the sidebar instead.
  app: "notifications",
};
