import { CrewBridge } from "@/components/intents/CrewBridge";
import { STANDALONE_SCRIPT } from "@/lib/install";
import { THEME_COLOR, THEME_SCRIPT } from "@/lib/themeScript";
import { ThemeSync } from "@/components/layout/ThemeSync";
import type { Metadata, Viewport } from "next";
import { Caveat, Inter, Inter_Tight } from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { AuthProvider } from "@/components/auth/AuthProvider";
import { DevSwitcher } from "@/components/auth/DevSwitcher";
import { InstallPromptProvider } from "@/components/InstallPrompt";
import { NotifyBridge } from "@/components/notifications/NotifyBridge";
import { SearchMailBridge } from "@/components/explore/SearchMailBridge";
import { CheckoutBridge } from "@/components/checkout/CheckoutBridge";
import { SavedWatchBridge } from "@/components/notify/SavedWatchBridge";
import { EmailBridge } from "@/components/notifications/EmailBridge";
import { AppBadge } from "@/components/AppBadge";
import { StandaloneWelcome } from "@/components/auth/StandaloneWelcome";
import { CurrencyHint } from "@/components/layout/CurrencyHint";
import { AppShell } from "@/components/layout/AppShell";
import { ProfileModalProvider } from "@/components/profile/ProfileModal";
import { ToastProvider } from "@/components/ui/Toast";
import { SITE_URL } from "@/lib/seo";
import { StoreProvider } from "@/lib/store";
import "./globals.css";
import Script from "next/script";
import { HOUSE_BACK_GATE } from "@/lib/houseBackGate";
import { APP_MODE } from "@/lib/appMode";
import { siteIsGated } from "@/lib/seo";

// Self-hosted at build time by next/font – the browser never requests a Google domain. Tailwind's font-sans reads the
// variable (globals.css).
// With the optical-size axis: the wordmark uses Inter at its display size ("Inter Display", opsz 32).
const inter = Inter({ subsets: ["latin"], display: "swap", variable: "--font-inter", axes: ["opsz"] });
/** Only the large headings: display, h1, h2 (globals.css). */
const interTight = Inter_Tight({ subsets: ["latin"], display: "swap", weight: ["600", "700"], variable: "--font-display" });
// The search capsule's "search" in script (CLAUDE.md "Logo-Varianten"), self-hosted like the others.
const caveat = Caveat({ subsets: ["latin"], display: "swap", weight: ["400"], variable: "--font-script" });

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return {
    // Canonical and Open Graph URLs are absolute: NEXT_PUBLIC_SITE_URL, else https://simpulo.app (src/lib/seo.ts).
    metadataBase: SITE_URL,
    title: { default: t("siteTitle"), template: t("titleTemplate") },
    description: t("siteDescription"),
    // Home-screen web app: draw edge-to-edge under the iOS status bar.
    appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "Simpulo" },
    // The manifest is src/app/manifest.ts – Next links it itself.
    // The orbit (public/). Browser tab: the transparent favicon.svg (it follows a light or dark browser by prefers-color-scheme), PNG
    // fallbacks, the .ico for old browsers. Home screen: the app icon on black, square (iOS rounds it itself). icon-1024.png: a large master copy, not linked (a web app – no app stores).
    icons: {
      icon: [
        { url: "/favicon.svg", type: "image/svg+xml" },
        { url: "/favicon-32.png", sizes: "32x32", type: "image/png" },
        { url: "/favicon-16.png", sizes: "16x16", type: "image/png" },
      ],
      shortcut: "/favicon.ico",
      apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
    },
    // Next emits the standard "mobile-web-app-capable"; older iOS only reads the Apple-prefixed tag.
    other: { "apple-mobile-web-app-capable": "yes" },
    // Preview gate or demo: never indexed. (SITE_PASSWORD is runtime-only on App Hosting, so prerendered pages may
    // miss this tag – src/proxy.ts adds an X-Robots-Tag header to every response for exactly that case.)
    ...(siteIsGated() && { robots: { index: false, follow: false } }),
  };
}

export const viewport: Viewport = {
  // Renders <meta name="theme-color"> once per mode (lib/themeScript.ts THEME_COLOR): the browser's bar and the iPhone's status bar continue
  // the header. A chosen mode (Settings › Appearance) sets both to its colour before the first paint (THEME_SCRIPT) and after (ThemeSync).
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: THEME_COLOR.light },
    { media: "(prefers-color-scheme: dark)", color: THEME_COLOR.dark },
  ],
  // Lets the page draw under the status bar; safe-area insets are handled per component.
  viewportFit: "cover",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const locale = await getLocale();
  return (
    <html lang={locale} data-app-mode={APP_MODE} suppressHydrationWarning className={`${inter.variable} ${interTight.variable} ${caveat.variable} h-full antialiased`}>
      {/* Before anything paints: light or dark (data-theme on <html>) from the cookie, else the system – no flash (lib/themeScript.ts). A plain
          inline script in <head>, parser-blocking: next/script's beforeInteractive is deferred in the App Router (it runs after the body is
          parsed – measured: a flash). The root layout is only ever hydrated, never rendered on the client, so React leaves the script alone.
          React never renders data-theme, so hydration doesn't compare it (<html> carries suppressHydrationWarning for the head scripts). */}
      <head>
        <script id="theme-init" dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      {/* relative + isolate: the frame for the Spotlight glow's z-index −1, no overflow and no fixed height. */}
      <body className="relative isolate flex min-h-full flex-col">
        {/* Before anything paints: is-standalone on <html> in the installed app (and the Dev menu's simulation of it). */}
        <Script id="standalone" strategy="beforeInteractive">
          {STANDALONE_SCRIPT}
        </Script>
        {/* Before the router: the way back from a House page is marked ahead of it (src/lib/houseTransition.ts). */}
        <Script id="house-back-gate" strategy="beforeInteractive">
          {HOUSE_BACK_GATE}
        </Script>
        {/* Messages and formats come from src/i18n/request.ts. */}
        <NextIntlClientProvider>
        <StoreProvider>
          <ToastProvider>
            <AuthProvider>
              <InstallPromptProvider>
                {/* Profiles open only as a pop-up over the current page – no navigation (CLAUDE.md "Profil als Pop-up"). */}
                <ProfileModalProvider>
                  <AppShell>{children}</AppShell>
                </ProfileModalProvider>
              </InstallPromptProvider>
              <DevSwitcher />
              <NotifyBridge />
              <EmailBridge />
              <CheckoutBridge />
              <SavedWatchBridge />
              <CrewBridge />
              <SearchMailBridge />
              <AppBadge />
              <StandaloneWelcome />
              <CurrencyHint />
              <ThemeSync />
            </AuthProvider>
          </ToastProvider>
        </StoreProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
