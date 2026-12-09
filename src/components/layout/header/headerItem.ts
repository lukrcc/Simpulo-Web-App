// The header's one text entry (CLAUDE.md "Kopfleiste wie apple.com"): Short trips, Search, Themes, Filters – words only, no capsule and no
// surface in any state. At rest the secondary colour (--hdr-item), on hover, while its panel is open and when chosen the primary one
// (--hdr-item-on), the colour changing in 150ms; 14px regular – an active Short trips filter medium (500).
export const hdrItem =
  "hdr-item inline-flex h-(--header-pill-h) min-w-0 shrink-0 items-center whitespace-nowrap px-2.5 text-nav font-normal text-(--hdr-item) transition-colors duration-150 hover:text-(--hdr-item-on) aria-expanded:text-(--hdr-item-on) data-on:font-medium data-on:text-(--hdr-item-on) focus-visible:rounded-md focus-visible:outline-2 focus-visible:outline-(--focus-ring)";

/** The row of a page's views in the bar's middle – the same for Explore (HeaderCenter) and every other tab (HeaderViews). */
export const hdrViewsRow = "flex min-w-0 items-center gap-1";

/** A tool in the bar (CLAUDE.md "Explore: Ansichten und Werkzeuge"): a quiet round icon button, no capsule – Search, Filters. */
export const HEADER_TOOL =
  "relative grid size-9 shrink-0 place-items-center rounded-full text-(--hdr-item) transition-colors duration-150 hover:bg-(--chip-bg) hover:text-(--hdr-item-on) aria-expanded:text-(--hdr-item-on) focus-visible:outline-2 focus-visible:outline-(--focus-ring)";
