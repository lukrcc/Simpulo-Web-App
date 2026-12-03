import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { FullBleedSection } from "./FullBleedSection";

/**
 * A horizontal row as a dark band (Explore's rows, Your houses' "For your next trip"): full width, HARD edges top and bottom (no fade, no
 * shadow), Ember – the pre-rendered ground (.band-dark, tokens.css). 64px of the light page before and after it, 64px inside from its top to
 * the title and from the cards to its foot (no eyebrow) – the cards and their host tabs never touch its edge. Its words turn cream by
 * themselves (subtitle 65 %, "See all"); the shelf's arrows cream 12 % circles.
 *
 * Regel: Max. zwei dunkle Streifen pro Seite: oben Cockpit, unten Empfehlungen.
 */
export function DarkBand({ children, className, pageEnd = false, padding = "py-10 md:py-16", inner = "explore-width" }: { children: ReactNode; /** The inner width: Explore's (default) or "page-grid" (the page grid's columns) */ inner?: string; /** Instead of the 64px before and after it (e.g. "mt-16 mb-0" at a page's end) */ className?: string; /** The page's last section: the footer follows right on it (--footer-gap 0) */ pageEnd?: boolean; /** Its inner room (default 40 / 64px) */ padding?: string }) {
  return (
    // Phones: 24px of light page around it and 40px inside (desktop 64 / 64).
    <FullBleedSection inner={inner} padding={padding} className={cn("band-dark", className ?? "my-6 md:my-16")} lastTone={pageEnd ? "dark" : undefined}>
      {children}
    </FullBleedSection>
  );
}
