// Settings' list (CLAUDE.md "Settings wie iOS-Einstellungen"): groups and rows as data – a new entry is one line here, no UI change.
// Group 1 (the account card) and the last group (Log out) are fixed in the view; these are the rows between. Words in en.ts `settings.ui.*`.

export type SettingsIcon = "bell" | "shield" | "languages" | "card" | "settings" | "help" | "admin" | "info" | "badge" | "place";

export interface SettingsEntry {
  id: string;
  /** Key under settings.ui */
  title: string;
  icon: SettingsIcon;
  href: string;
  /** Key under settings.ui – the grey value on the right */
  value?: string;
  /** 2 … 5: the group it sits in (1 is the account card, Log out its own group at the end) */
  group: 2 | 3 | 4 | 5;
  adminOnly?: boolean;
}

export const SETTINGS_ENTRIES: SettingsEntry[] = [
  { id: "notifications", title: "nav.notifications", icon: "bell", href: "/settings/notifications", group: 2 },
  { id: "privacy", title: "nav.privacy", icon: "shield", href: "/settings/privacy", group: 2 },
  { id: "language", title: "nav.language", icon: "languages", href: "/settings/language", value: "general.english", group: 2 },
  { id: "payments", title: "nav.payments", icon: "card", href: "/money#accounts", group: 3 },
  // "Verified" in two steps (CLAUDE.md "Verifizierung in zwei Stufen"): the level, the date, the bank account.
  { id: "verification", title: "nav.verification", icon: "badge", href: "/settings/verification", group: 3 },
  { id: "general", title: "nav.general", icon: "settings", href: "/settings/general", group: 3 },
  // Simpulo Places (CLAUDE.md "Simpulo Places"): owners list a place – booked only as a House.
  { id: "listPlace", title: "nav.listPlace", icon: "place", href: "/list-your-place", group: 3 },
  { id: "help", title: "nav.help", icon: "help", href: "/help", group: 4 },
  // About (CLAUDE.md "Öffentliche House-Seite im Karten-Stil" › Footer): signed in there's no footer – help and the legal pages live here.
  { id: "about", title: "nav.about", icon: "info", href: "/settings/about", group: 4 },
  { id: "admin", title: "general.admin", icon: "admin", href: "/admin", group: 5, adminOnly: true },
];

/** The areas behind /settings/<area> and the pages behind one (/settings/<area>/<page>). Appearance is gone – light and dark live in the tab bar. */
export const SETTINGS_SECTIONS = ["account", "notifications", "privacy", "language", "payments", "verification", "general", "about"] as const;
export type SettingsSection = (typeof SETTINGS_SECTIONS)[number];
export const SETTINGS_SUBPAGES = ["payments/history", "general/currency", "general/language"] as const;
export type SettingsSubpage = (typeof SETTINGS_SUBPAGES)[number];
/** Old names (and old #hash links) still land in the right place; "appearance" goes back to the list. */
export const SETTINGS_ALIASES: Record<string, SettingsSection | ""> = { payouts: "payments", preferences: "general", profile: "account", appearance: "" };
