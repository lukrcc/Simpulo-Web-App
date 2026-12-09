"use client";

// The header's middle on Explore (CLAUDE.md "Explore: Navigation und Werkzeuge getrennt"): navigation only – Houses · Short Trips · Themes ·
// Places as plain words, no capsule at rest, no hover menu, no tools (search and filters live in each view, under its heading). The active
// view in the primary colour and a little stronger, the others secondary; hover: a soft capsule ground only. The view is in the URL (?view=,
// Houses = none). The same row stands on the page below 1100px (ExploreViewsRow, scrolls sideways when narrow).
import Link from "next/link";
import { useTranslations } from "next-intl";
import { usePlacesVisible } from "@/components/places/usePlacesVisible";
import { ScrollRow } from "@/components/ui/ScrollRow";
import { cn } from "@/lib/utils";
import { hdrViewsRow } from "./headerItem";

export const EXPLORE_VIEWS = ["houses", "short", "themes", "places"] as const;
export type ExploreView = (typeof EXPLORE_VIEWS)[number];

/** Each view's link: Houses is Explore without a view; Short Trips carries its length filter. */
export const VIEW_HREF: Record<ExploreView, string> = {
  houses: "/explore",
  short: "/explore?view=short&len=weekend",
  themes: "/explore?view=themes",
  places: "/explore?view=places",
};

/** A view entry: words only; hover a soft capsule ground; active primary + medium. */
const VIEW_ITEM =
  "inline-flex h-9 shrink-0 items-center whitespace-nowrap rounded-full px-3.5 text-nav font-normal text-(--hdr-item) transition-colors duration-150 hover:bg-(--chip-bg) hover:text-(--hdr-item-on) data-on:font-semibold data-on:text-(--hdr-item-on) focus-visible:outline-2 focus-visible:outline-(--focus-ring)";

function useViews() {
  const placesVisible = usePlacesVisible();
  return EXPLORE_VIEWS.filter((v) => v !== "places" || placesVisible);
}

/** The bar's middle (from 1100px): the views. `active` null on pages that aren't Explore. */
export function HeaderCenter({ active }: { active: ExploreView | null }) {
  const t = useTranslations("explore.views");
  const views = useViews();
  return (
    <nav aria-label={t("label")} data-header-center className={hdrViewsRow}>
      {views.map((v) => (
        <Link key={v} href={VIEW_HREF[v]} aria-current={active === v ? "page" : undefined} data-on={active === v ? "" : undefined} className={VIEW_ITEM}>
          {t(v)}
        </Link>
      ))}
    </nav>
  );
}

/** Every other page's bar: the same views, none active – each leads to Explore. */
export function HeaderCenterNav({ active = null }: { active?: ExploreView | null } = {}) {
  return <HeaderCenter active={active} />;
}

/** Below 1100px (no middle in the bar): the views at the top of the page, a row that scrolls sideways when narrow. */
export function ExploreViewsRow({ active, className }: { active: ExploreView; className?: string }) {
  const t = useTranslations("explore.views");
  const views = useViews();
  return (
    <nav aria-label={t("label")} className={cn("split:hidden", className)}>
      <ScrollRow>
        {views.map((v) => (
          <Link key={v} href={VIEW_HREF[v]} aria-current={active === v ? "page" : undefined} data-on={active === v ? "" : undefined} className={cn(VIEW_ITEM, "text-(--text-secondary) hover:text-(--text) data-on:text-(--text)")}>
            {t(v)}
          </Link>
        ))}
      </ScrollRow>
    </nav>
  );
}
