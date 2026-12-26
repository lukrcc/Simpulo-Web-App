import type { NextConfig } from "next";
import { PHASE_PRODUCTION_BUILD } from "next/constants";
import createNextIntlPlugin from "next-intl/plugin";
import { assertLegal } from "./scripts/check-legal";
import { assertTestRoutes } from "./scripts/check-test-routes";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

import pkg from "./package.json";

const nextConfig: NextConfig = {
  // Settings › Help & contact shows "Simpulo · version …" from package.json.
  env: { NEXT_PUBLIC_APP_VERSION: pkg.version },
  /* config options here */
  cacheComponents: true,
  // The Next.js dev indicator sat on top of the left nav rail / DevSwitcher – hide it (errors still surface).
  devIndicators: false,
  // Dev only: other hosts that may load the dev server's JS/HMR (hostnames only – no scheme, no port; `*` = one
  // label). Phones on the LAN, the iPhone hotspot range and Cloudflare quick tunnels. The Mac by its Bonjour name (http://simpulo.local:3000,
  // works on every device in the network without knowing the IP) – see README "Auf Mac, iPad und iPhone testen".
  allowedDevOrigins: ["*.trycloudflare.com", "192.168.178.*", "172.20.10.*", "192.168.151.196", "10.219.49.*", "simpulo.local"],
  partialPrefetching: true,
  async redirects() {
    return [
      // The password page of the preview gate and the demo is /preview (old demo links keep working, with ?next=).
      { source: "/demo-login", destination: "/preview", permanent: false },
      // Suggested Houses have no page of their own (CLAUDE.md "Suggested Houses haben keine eigene Seite"): the card leads straight into Start a
      // House at its review (/start = /create), "Find people" into Find people (/find = /go) – the query goes along. Old links to a proposal's
      // page land on its review.
      { source: "/start", destination: "/create", permanent: false },
      { source: "/find", destination: "/go", permanent: false },
      { source: "/house/suggested-:num(\\d{3})-:rest", destination: "/start?template=sg-:num&step=review", permanent: true },
      { source: "/house/:id(sg-\\d{3})", destination: "/start?template=:id&step=review", permanent: true },
      // Themes and Short Trips are no pages of their own any more (CLAUDE.md "Explore – Houses | Places"): Explore with the filter set.
      { source: "/themes", destination: "/houses", permanent: true },
      { source: "/themes/:theme", destination: "/houses?vibe=:theme", permanent: true },
      { source: "/collections/short-trips", destination: "/houses?len=week", permanent: true },
      // Houses and Places are tabs now (CLAUDE.md "Navigation neu – Houses & Places in der Tab-Leiste"): the old Explore routes land there; the
      // query goes along.
      { source: "/explore", has: [{ type: "query", key: "view", value: "places" }], destination: "/places", permanent: true },
      { source: "/explore", has: [{ type: "query", key: "view", value: "short" }], destination: "/houses?len=week", permanent: true },
      { source: "/explore", destination: "/houses", permanent: true },
      // Getting the app: /app (CLAUDE.md "Get the app – /app").
      { source: "/install", destination: "/app", permanent: false },
      { source: "/get", destination: "/app", permanent: false },
      // Costs, not Money (CLAUDE.md "Costs statt Money").
      { source: "/houses/money", destination: "/houses/costs", permanent: true },
      // SEO URLs: House pages moved from /stays/… to /house/…, the imprint to /impressum – old links keep working.
      { source: "/stays/:slug", destination: "/house/:slug", permanent: true },
      { source: "/imprint", destination: "/impressum", permanent: true },
      // Where next is gone: there is one object, the House.
      { source: "/where-next", destination: "/", permanent: true },
      { source: "/destinations", destination: "/", permanent: true },
      { source: "/next", destination: "/", permanent: true },
      // Your houses: /your-houses (overview), /your-houses/[id] (one House), /your-houses/[id]/edit. Older paths keep working.
      // Earnings has its own page.
      { source: "/your-houses", has: [{ type: "query", key: "tab", value: "earnings" }], destination: "/money", permanent: true },
      { source: "/your-houses/earnings", destination: "/money", permanent: true },
      // Money in one place (CLAUDE.md "Geld an einem Ort"): Payouts/Earnings and Settings › Payments & payouts are the page /money now.
      { source: "/your-houses/payouts", destination: "/money", permanent: true },
      // /settings/payments is Settings › Payments again (CLAUDE.md "Settings aufräumen").
      { source: "/settings/payments/history", destination: "/money#history", permanent: true },
      // Admin: "Heute" and "Support" became the Posteingang.
      { source: "/admin/today", destination: "/admin/aufgaben", permanent: true },
      { source: "/admin/heute", destination: "/admin/aufgaben", permanent: true },
      { source: "/admin/support", destination: "/admin/aufgaben", permanent: true },
      // The sections are tabs now (one grid).
      // The FAQ became the help center (/help): the old role picks its topic, anchors keep working (the browser keeps the #).
      { source: "/faq", has: [{ type: "query", key: "role", value: "host" }], destination: "/help?cat=hosting", permanent: true },
      { source: "/faq", destination: "/help", permanent: true },
      { source: "/your-houses/hosting", destination: "/manage/all/hosting", permanent: true },
      { source: "/your-houses/joined", destination: "/manage/all/going", permanent: true },
      // Your houses is "Manage" now (CLAUDE.md "Manage statt Your houses"): the old route and everything under it land there.
      { source: "/your-houses", destination: "/manage", permanent: true },
      { source: "/your-houses/:path*", destination: "/manage/:path*", permanent: true },
      // Short links (lib/links.ts): /h/[id] is a page of its own (the House by role); invites and creators are placeholders for now.
      // An invite link from the invite sheet (components/InviteSheet): the code is the invite's token – its page holds the spot for 48h.
      { source: "/i/:code", destination: "/invite/:code", permanent: false },
      // TODO: creator pages.
      { source: "/c/:handle", destination: "/", permanent: false },
      // Hosting is explained in the FAQ (Hosting) – no page of its own.
      // Notifications live in Messages › Updates.
      { source: "/notifications", destination: "/manage", permanent: true },
      // The own profile, short: /me.
      { source: "/me", destination: "/profile", permanent: false },
      // Editing happens on the profile itself (CLAUDE.md "Profil final"): edit mode at /profile?edit=1; Your people is on the profile too.
      { source: "/profile/edit", destination: "/profile?edit=1", permanent: true },
      // The legal pages live at /impressum, /privacy, /terms – /legal/… (links from outside) lands there.
      { source: "/legal/:page(impressum|privacy|terms)", destination: "/:page", permanent: true },
      // The People tab is called Network now (CLAUDE.md "Benennung") – old links keep working (the query, e.g. a trip from /go, goes along).
      // You (CLAUDE.md "You-Tab"): Manage and Network in one page – their old addresses lead there (the query goes along; Manage's sub-pages
      // – one House, editing, "See all" – stay under /manage).
      { source: "/manage", destination: "/you", permanent: true },
      { source: "/network", destination: "/you", permanent: true },
      { source: "/network/:path*", destination: "/you", permanent: true },
      { source: "/people", destination: "/you", permanent: true },
      { source: "/people/:path*", destination: "/you", permanent: true },
      // /people is "Find my people"'s results page now (CLAUDE.md "Houses aufräumen") – Your people stays on the profile (/profile#spotlight).
      // Messages was "Chats · Updates": the updates are Your houses' Activity now.
      { source: "/messages", has: [{ type: "query", key: "tab", value: "updates" }], destination: "/manage", permanent: true },
      // There is no manage page any more (CLAUDE.md "Manage-Seite entfernt"): /houses/[id] forwards to the House page (/house/[slug]).
      { source: "/houses/:id/manage", destination: "/houses/:id", permanent: true },
      { source: "/my-stays", has: [{ type: "query", key: "id", value: "(?<id>.+)" }], destination: "/manage/:id", permanent: true },
      { source: "/my-stays", destination: "/manage", permanent: true },
      { source: "/my-stays/:id/edit", destination: "/manage/:id/edit", permanent: true },
      { source: "/my-stays/:id", destination: "/manage/:id", permanent: true },
      // Messages: /messages and /messages/[threadId].
      // One list for every chat: the old question links go to the chat itself; ?tab= is gone.
      { source: "/messages/q/:threadId", destination: "/messages/:threadId", permanent: true },
      { source: "/inbox", destination: "/messages", permanent: true },
      { source: "/inbox/:threadId", destination: "/messages/:threadId", permanent: true },
    ];
  },
  images: {
    // Keep in sync with OPTIMIZED_HOSTS in src/components/ui/Img.tsx.
    remotePatterns: [
      { protocol: "https", hostname: "picsum.photos" },
      { protocol: "https", hostname: "i.pravatar.cc" },
      // Platform favicons of unknown place links (lib/platforms): the service and where it redirects to. Fetched by the server only.
      { protocol: "https", hostname: "www.google.com", pathname: "/s2/favicons/**" },
      { protocol: "https", hostname: "www.google.com", pathname: "/s2/favicons" },
      { protocol: "https", hostname: "*.gstatic.com", pathname: "/faviconV2/**" },
      { protocol: "https", hostname: "*.gstatic.com", pathname: "/faviconV2" },
    ],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

// Every production build checks the width test's route list (src/config/test-routes.ts) against the pages that exist: a new page that isn't
// listed stops the build with "Neue Seite /xyz nicht im Breiten-Test" (scripts/check-test-routes.ts). And the legal texts: a draft can't
// go live (scripts/check-legal.ts).
export default function config(phase: string) {
  if (phase === PHASE_PRODUCTION_BUILD) {
    assertTestRoutes();
    // Legal texts: complete headers; no draft goes live (scripts/check-legal.ts, CLAUDE.md "Rechtsseiten").
    assertLegal();
  }
  return withNextIntl(nextConfig);
}
