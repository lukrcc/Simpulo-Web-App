import { NoticeToast } from "@/components/notifications/NoticeToast";
import { CoverReviewBridge } from "@/components/CoverReviewBridge";
import { MoveInHost } from "@/components/checkout/MoveInHost";
import { SearchShortcut } from "@/components/explore/SearchShortcut";
import { VerifySheet } from "@/components/verification/VerifySheet";
import { QuickIntroSheet } from "@/components/profile/QuickIntroSheet";
import { HelpFeedbackSheet } from "@/components/help/HelpFeedback";
import { ContactSimpuloSheet } from "@/components/help/ContactSimpulo";
import { InviteFriendsSheet } from "@/components/people/InviteFriendsSheet";
import { IntoPrompt } from "@/components/profile/IntoPrompt";
import { WaitlistSheet } from "@/components/platform/WaitlistSheet";
import { OfflineBanner } from "@/components/states/OfflineBanner";
import { GetAppDialog } from "@/components/GetAppDialog";
import { ResumeCard } from "@/components/onboarding/ResumeCard";
import { Tooltip } from "@/components/ui/Tooltip";
import { Suspense, type ReactNode } from "react";
import { DemoBand } from "@/components/demo/DemoBand";
import { DemoGuard } from "@/components/demo/DemoGuard";
import { APP_MODE } from "@/lib/appMode";
import { BottomTabBar } from "./BottomTabBar";
import { Footer, SlimFooter } from "./Footer";
import { FooterByRoute } from "./FooterByRoute";
import { HouseTransitions } from "./HouseTransitions";
import { HouseOriginTracker } from "@/lib/houseOrigin";
import { OwnerLanding } from "@/components/owner/OwnerLanding";
import { SiteHeader } from "./header/SiteHeader";
import { MobileHeader } from "./MobileHeader";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <>
      {/* No glow patches behind the page any more: nothing fades into the page's ground (hard edges, CLAUDE.md "Farbsystem").
          The 1px mark at the page's top: while it shows, the header's glass is a little more opaque (SiteHeader, IntersectionObserver). */}
      <div aria-hidden data-top-mark className="pointer-events-none absolute left-0 top-0 h-2 w-px" />
      <Tooltip />
      {/* The global search ("search" in the top bar's capsule, the phones' magnifier) – one panel for every page, opened in place. */}
      {/* "Help & feedback": one sheet for the whole app, opened from the footer and Settings (lib/support/feedback.ts). */}
      <CoverReviewBridge />
      <Suspense fallback={null}>
        <HelpFeedbackSheet />
      </Suspense>
      {/* In-app notifications as a toast (CLAUDE.md "In-App-Benachrichtigungen") – reads the path, so its own boundary. */}
      <Suspense fallback={null}>
        <NoticeToast />
      </Suspense>
      {/* ⌘K / "/" → Explore's search, on every page (CLAUDE.md "Logo-Pille überall gleich"). */}
      <Suspense fallback={null}>
        <SearchShortcut />
      </Suspense>
      {/* The page before a House's detail page – its contextual back (lib/houseOrigin.ts). */}
      <Suspense fallback={null}>
        <HouseOriginTracker />
      </Suspense>
      {/* Pure owners land in the owner view right after logging in (CLAUDE.md "Eigentümer-Bereich – Grundgerüst"). */}
      <Suspense fallback={null}>
        <OwnerLanding />
      </Suspense>
      {/* "Contact Simpulo": crews, hosts and owners ask with what it's about (lib/contactSimpulo.ts). */}
      <Suspense fallback={null}>
        <ContactSimpuloSheet />
      </Suspense>
      {/* "Invite friends": one sheet, opened from wherever it stands (lib/inviteFriends.ts). */}
      <Suspense fallback={null}>
        <InviteFriendsSheet />
      </Suspense>
      {/* The move-in sheet from the address (?movein=) – every "Pay" (CLAUDE.md "Move-in-Blatt"). */}
      <Suspense fallback={null}>
        <MoveInHost />
      </Suspense>
      {/* "Verified" step 1 – the ID check, opened by the first request, move-in or House opened (CLAUDE.md "Verifizierung in zwei Stufen"). */}
      <VerifySheet />
      <QuickIntroSheet />
      {/* "What are you into?" – once, after the first request or Find people's result (lib/intoPrompt.ts). */}
      <IntoPrompt />
      <WaitlistSheet />
      <OfflineBanner />
      <GetAppDialog />
      {/* "Finish your profile" / "Ready to host?" – once, on the visit after a half-done onboarding (CLAUDE.md "Onboarding"). */}
      <ResumeCard />
      <Suspense fallback={null}>
        <HouseTransitions />
      </Suspense>
      {/* The installed app's status bar (black-translucent) lies over the page: a graphite strip as tall as its safe area continues the header
          under it and stays there while the page scrolls (0px in a browser tab) – phones too, so nothing scrolls under the clock. */}
      <div aria-hidden data-status-bar className="sticky top-0 z-50 h-(--safe-top) bg-graphite" />
      {APP_MODE === "demo" && (
        <>
          <DemoBand />
          <DemoGuard />
        </>
      )}
      <SiteHeader />
      <MobileHeader />
      {/* From md the header is fixed: the content starts below its bar. Every scrolling page ends with the same room before the footer:
          --footer-gap (64px after a light last section, 0 after a dark one – globals.css); phones 96px for the tab bar. Full-height app pages
          drop that padding and the footer via data-app-pane (globals.css). Phones: never less than the tab bar covers (--tabbar-clear) + 24px. */}
      <main className="relative isolate z-0 flex-1 pb-[max(6rem,calc(var(--tabbar-clear)+1.5rem))] md:pt-(--header-h) md:pb-(--footer-gap)">{children}</main>
      {/* usePathname suspends on dynamic routes during prerender. */}
      {/* No footer while the route is resolved: a private page must never flash the public one. */}
      <Suspense fallback={null}>
        <FooterByRoute large={<Footer />} slim={<SlimFooter />} />
      </Suspense>
      <Suspense fallback={null}>
        <BottomTabBar />
      </Suspense>
    </>
  );
}
