"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { footerOf } from "@/config/footer";
import { useStore } from "@/lib/store";
import { LegalLine } from "./LegalLine";
import { FooterThemeToggle } from "./FooterThemeToggle";

/**
 * The one footer of the route (config/footer.ts): large · slim · none. Without one the page ends right above the tab bar (globals.css
 * html[data-footer="none"] main: --tabbar-safe) – a one-screen page like the profile then needs no scrolling.
 */
export function FooterByRoute({ large, slim }: { large: ReactNode; slim: ReactNode }) {
  // Signed in, the start page and Explore have none (the store's first render is the server's: logged out, so hydration matches).
  const loggedIn = Boolean(useStore().currentUserId);
  const variant = footerOf(usePathname(), useSearchParams(), loggedIn);
  useEffect(() => {
    document.documentElement.dataset.footer = variant;
    return () => {
      delete document.documentElement.dataset.footer;
    };
  }, [variant]);
  // Logged out, every public page but the start page and Explore: one thin grey line (Impressum · Privacy · Terms) at the very end.
  if (variant === "legal")
    return (
      <footer className="page-grid py-6 pb-[calc(1.5rem+var(--tabbar-safe,0px))]">
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
          <LegalLine align="center" short />
          <FooterThemeToggle className="text-eyebrow font-normal normal-case tracking-normal" />
        </div>
      </footer>
    );
  return variant === "large" ? large : variant === "slim" ? slim : null;
}
