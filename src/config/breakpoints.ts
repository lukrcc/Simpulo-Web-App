/*
 * The screen classes – ONE place for JS (CLAUDE.md "Mobile"). globals.css carries the same values in its @theme (--breakpoint-*), its
 * @custom-variant and its @media rules; change both together.
 *
 *   Phone    < 744px          Tailwind: max-md:            JS: MEDIA.phone
 *   Tablet   744 – 1099px     Tailwind: md:  max-split:    JS: MEDIA.tabletUp && !MEDIA.desktop
 *   Desktop  ≥ 1100px         Tailwind: split:             JS: MEDIA.desktop, useIsDesktop()
 *
 * The other named widths (kept, documented here):
 *   md        744px  = start of Tablet (not Tailwind’s 768: the iPad mini upright, 744px, is a tablet; written out in globals.css)
 *   nav-text  1024px = header tabs as words from here, icons below (= Tailwind lg)
 *   split     1100px = start of Desktop: two-column layouts, the stage side by side, master–detail
 *   nav       1200px = the header's wider spacing
 *   xl        1280px = the desktop top bar's areas with words from here, icons only below (Tailwind xl)
 *   wide      1440px = the Explore grid's 4th column; the top bar's actions with their words from here
 *   full      1600px = the top bar's areas with their words from here (the page grid's widest)
 *   fit       ≥ 1100px wide AND ≥ 760px high (@custom-variant fit): layouts that need the whole window
 */
export const BREAKPOINTS = {
  /** Phone ends below this; Tablet starts here (Tailwind md) */
  tablet: 744,
  /** = Tailwind lg / nav-text */
  lg: 1024,
  /** Desktop starts here (split) */
  desktop: 1100,
  nav: 1200,
  /** = Tailwind xl: the top bar's areas with words */
  xl: 1280,
  wide: 1440,
  full: 1600,
  /** fit: the least window height (with desktop's width) for layouts that need the whole window – the same as @custom-variant fit */
  fitHeight: 760,
} as const;

/** Media queries built from the values above – for matchMedia, useMediaQuery and <img sizes>. */
export const MEDIA = {
  phone: `(max-width: ${BREAKPOINTS.tablet - 0.02}px)`,
  tabletUp: `(min-width: ${BREAKPOINTS.tablet}px)`,
  belowLg: `(max-width: ${BREAKPOINTS.lg - 0.02}px)`,
  desktop: `(min-width: ${BREAKPOINTS.desktop}px)`,
  wide: `(min-width: ${BREAKPOINTS.wide}px)`,
  fit: `(min-width: ${BREAKPOINTS.desktop}px) and (min-height: ${BREAKPOINTS.fitHeight}px)`,
} as const;
