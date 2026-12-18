// Settings like the Mac's System Settings (CLAUDE.md "Profil → Einstellungen im macOS-Stil"): a sidebar and the chosen area beside it. The
// sidebar's rows as data – a new entry is one line here, no UI change. The account card on top (Profile & sign-in) and Log out at the bottom
// are fixed in the view. Words in en.ts `settings.ui.*`.

export type SettingsIcon = "bell" | "shield" | "card" | "settings" | "help" | "admin" | "badge" | "phone" | "housePlus" | "houseKey";

export interface SettingsEntry {
  id: string;
  /** Key under settings.ui */
  title: string;
  icon: SettingsIcon;
  href: string;
  /** Only for admins (the Admin entry) */
  adminOnly?: boolean;
  /** Not in the installed app (Get the app) */
  browserOnly?: boolean;
  /** The owners' area (CLAUDE.md "Eigentümer-Bereich – Grundgerüst"), only with PLACES_OWNER: "none" – only without a place of one's own,
   *  "some" – only with one */
  places?: "none" | "some";
  /** Also switches the view (Your places → the owner view) */
  action?: "ownerView";
}

/** The sidebar's list under the account card, in this order. "Rent out a place" / "Your rentals" only behind PLACES_OWNER. */
export const SETTINGS_ENTRIES: SettingsEntry[] = [
  { id: "notifications", title: "nav.notifications", icon: "bell", href: "/settings/notifications" },
  { id: "privacy", title: "nav.privacy", icon: "shield", href: "/settings/privacy" },
  { id: "payments", title: "nav.payments", icon: "card", href: "/settings/payments" },
  // "Verified" in two steps (CLAUDE.md "Verifizierung in zwei Stufen"): the level, the date, the bank account.
  { id: "verification", title: "nav.verification", icon: "badge", href: "/settings/verification" },
  // Appearance (Light · Dark · System) and Language live here.
  { id: "general", title: "nav.general", icon: "settings", href: "/settings/general" },
  { id: "app", title: "nav.getApp", icon: "phone", href: "/settings/app", browserOnly: true },
  // Help, About and Contact Simpulo in one area.
  { id: "help", title: "nav.helpContact", icon: "help", href: "/settings/help" },
  // CLAUDE.md "Eigentümer-Onboarding vereinfacht": without a place "Rent out a place" (the onboarding), with one (a draft counts) "Your rentals".
  { id: "rentOut", title: "nav.rentOut", icon: "housePlus", href: "/places/new", places: "none" },
  { id: "yourRentals", title: "nav.yourRentals", icon: "houseKey", href: "/owner/today", places: "some", action: "ownerView" },
  { id: "admin", title: "general.admin", icon: "admin", href: "/admin", adminOnly: true },
];

/** The areas behind /settings/<area> and the pages behind one (/settings/<area>/<page>). /settings itself opens "account". */
export const SETTINGS_SECTIONS = ["account", "notifications", "privacy", "payments", "verification", "general", "app", "help"] as const;
export type SettingsSection = (typeof SETTINGS_SECTIONS)[number];
export const SETTINGS_SUBPAGES = ["general/currency", "general/language"] as const;
export type SettingsSubpage = (typeof SETTINGS_SUBPAGES)[number];
/** Old names (and old #hash links) still land in the right place. */
export const SETTINGS_ALIASES: Record<string, SettingsSection> = {
  payouts: "payments",
  preferences: "general",
  profile: "account",
  appearance: "general",
  language: "general",
  about: "help",
};
