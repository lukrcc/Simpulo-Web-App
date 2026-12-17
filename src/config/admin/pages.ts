// "Eine Farbe = eine Seite" (CLAUDE.md, Apple-Art): every admin page has ONE fixed colour and ONE symbol. The colour marks only three places –
// the small square behind a card's symbol, the card titles, and the page's charts and active topic capsule; the symbol is the same in the
// side list and on the page's card in Übersicht. The colours are tokens (styles/admin-tokens.css --adm-c-<colour>, -fill; Hell and Dunkel).
// Structure only, no words.
import type { AdminIconName } from "@/components/admin/adminIcons";
import type { TopicPage } from "../admin-topics";

/** Apple's system colours (admin-tokens.css --adm-c-*). */
export const ADMIN_COLORS = ["green", "blue", "purple", "orange", "pink", "yellow", "teal", "red", "indigo", "mint", "brown", "cyan", "gray"] as const;
export type AdminColor = (typeof ADMIN_COLORS)[number];

/** The side list's pages (AdminShell keys) with their colour and symbol. */
export const ADMIN_PAGE_STYLE = {
  launch: { color: "red", icon: "Rocket" },
  // Pre-Launch shares Launch's red – the same road to the launch day (all thirteen colours are taken).
  prelaunch: { color: "red", icon: "Flag" },
  // Owner shares Houses' orange – places become Houses (all thirteen colours are taken).
  owners: { color: "orange", icon: "Building2" },
  cockpit: { color: "gray", icon: "Gauge" },
  inbox: { color: "cyan", icon: "Inbox" },
  // Anfragen shares Aufgaben's cyan – both are the team's inboxes (all thirteen colours are taken).
  inquiries: { color: "cyan", icon: "MessagesSquare" },
  zeitplan: { color: "red", icon: "CalendarRange" },
  money: { color: "green", icon: "Wallet" },
  // Gebühren shares Geld's green – the fee rules belong to the money (all thirteen colours are taken).
  fees: { color: "green", icon: "Percent" },
  growth: { color: "blue", icon: "TrendingUp" },
  // Intents shares Wachstum's blue – demand before a House exists (all thirteen colours are taken).
  intents: { color: "blue", icon: "Target" },
  topics: { color: "purple", icon: "Tags" },
  houses: { color: "orange", icon: "Home" },
  // Explore-Kuration shares Houses' orange – what of the Houses shows where (all thirteen colours are taken).
  curation: { color: "orange", icon: "LayoutGrid" },
  hosts: { color: "pink", icon: "Users" },
  marketing: { color: "yellow", icon: "Megaphone" },
  // E-Mails shares Marketing's yellow (all thirteen colours are taken).
  emails: { color: "yellow", icon: "Mail" },
  // Kontakte shares Marketing's yellow – the people marketing talks to (all thirteen colours are taken).
  contacts: { color: "yellow", icon: "Contact" },
  data: { color: "indigo", icon: "Network" },
  labs: { color: "mint", icon: "FlaskConical" },
  vision: { color: "brown", icon: "Compass" },
  // Markt shares Vision's brown – the market behind the vision (all thirteen colours are taken).
  market: { color: "brown", icon: "PieChart" },
  funding: { color: "teal", icon: "Landmark" },
  platform: { color: "gray", icon: "SlidersHorizontal" },
  // Treppe: a topic of Marketing with its own side-list entry – Marketing's yellow.
  stairs: { color: "yellow", icon: "ListOrdered" },
} as const satisfies Record<string, { color: AdminColor; icon: AdminIconName }>;
export type AdminPageKey = keyof typeof ADMIN_PAGE_STYLE;

/** The pages' hrefs (the side list's) – a card leading to another page takes that page's colour and symbol. */
export const ADMIN_PAGE_HREF: Readonly<Record<AdminPageKey, string>> = {
  launch: "/admin/launch",
  prelaunch: "/admin/prelaunch",
  owners: "/admin/owners",
  cockpit: "/admin",
  inbox: "/admin/aufgaben",
  inquiries: "/admin/anfragen",
  zeitplan: "/admin/zeitplan",
  money: "/admin/money",
  fees: "/admin/fees",
  growth: "/admin/growth",
  intents: "/admin/intents",
  topics: "/admin/topics",
  houses: "/admin/houses",
  curation: "/admin/explore",
  hosts: "/admin/hosts",
  marketing: "/admin/marketing",
  emails: "/admin/emails",
  contacts: "/admin/contacts",
  data: "/admin/data",
  labs: "/admin/labore",
  vision: "/admin/vision",
  market: "/admin/market",
  funding: "/admin/funding",
  platform: "/admin/platform",
  stairs: "/admin/marketing?topic=stairs",
};

/** The card pages (config/admin/cards) by their side-list page. */
export const TOPIC_PAGE_NAV: Readonly<Record<TopicPage, AdminPageKey>> = {
  overview: "cockpit",
  money: "money",
  growth: "growth",
  analysis: "topics",
  houses: "houses",
  hosts: "hosts",
  marketing: "marketing",
  data: "data",
  funding: "funding",
  vision: "vision",
  system: "platform",
  labs: "labs",
  launch: "launch",
  prelaunch: "prelaunch",
  owners: "owners",
};

/** The page an admin href belongs to (the longest matching page href). */
export function pageOfHref(href: string): AdminPageKey | null {
  const path = href.split("?")[0];
  const hit = (Object.entries(ADMIN_PAGE_HREF) as [AdminPageKey, string][])
    .filter(([, h]) => path === h || (h !== "/admin" && path.startsWith(`${h}/`)))
    .sort((a, b) => b[1].length - a[1].length)[0];
  return hit ? hit[0] : null;
}

/** CSS custom properties for a page's colour: --adm-page (words, charts) and --adm-page-fill (the symbol's square). */
/** CSS custom properties for a page's colour: --c-text / --adm-page-color (words, charts), --c-fill / --adm-page-fill (the symbol's square),
 *  --adm-page-on (the symbol on it: white, on yellow and mint in Hell dark). */
export const pageColorVars = (color: AdminColor) => ({
  "--adm-page-color": `var(--adm-c-${color})`,
  "--adm-page-fill": `var(--adm-c-${color}-fill)`,
  "--adm-page-on": `var(--adm-c-${color}-on, var(--adm-icon-on))`,
  "--c-text": `var(--adm-c-${color})`,
  "--c-fill": `var(--adm-c-${color}-fill)`,
});
