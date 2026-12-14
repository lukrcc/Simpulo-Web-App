"use client";

// The end of Explore's endless feed (CLAUDE.md "Explore – endloses Scrollen"): the sentinel (the next batch loads ~600px before it, see
// lib/useInfiniteFeed.ts), while a batch loads 4 skeleton cards in the same grid, on an error an inline "Couldn't load more · Retry", at the
// very end "You've seen all N houses" and "Find my people instead". No "Showing X of Y", no "Show N more".
import Link from "next/link";
import { useTranslations } from "next-intl";
import { buttonStyles } from "@/components/ui/ActionButton";
import { EXPLORE_GRID } from "@/config/explore";
import { cn } from "@/lib/utils";

const SKELETONS = 4;

export function FeedEnd({
  sentinelRef,
  loading,
  error,
  hasMore,
  houses,
  onRetry,
  className,
}: {
  sentinelRef: (el: HTMLElement | null) => void;
  loading: boolean;
  error: boolean;
  hasMore: boolean;
  /** How many Houses the feed has in all (the end line) */
  houses: number;
  onRetry: () => void;
  className?: string;
}) {
  const t = useTranslations("explore.feedEnd");
  return (
    <>
      <div ref={sentinelRef} aria-hidden className="h-px" />
      {loading && (
        <div aria-hidden className={cn(EXPLORE_GRID, "mt-(--explore-gap)")}>
          {Array.from({ length: SKELETONS }, (_, i) => (
            <div key={i} className="aspect-4/5 animate-pulse rounded-(--card-radius) bg-(--fill) motion-reduce:animate-none" />
          ))}
        </div>
      )}
      <div aria-live="polite" className={cn("flex flex-col items-center text-center", className)}>
        {loading && <span className="sr-only">{t("loading")}</span>}
        {error && (
          <p className="text-nav text-muted">
            {t("error")} ·{" "}
            <button type="button" onClick={onRetry} className="font-semibold text-ink underline-offset-4 hover:underline">
              {t("retry")}
            </button>
          </p>
        )}
        {!hasMore && !error && houses > 0 && (
          <>
            <p className="text-nav text-muted">{t("allSeen", { count: houses })}</p>
            <Link href="/go" className={cn(buttonStyles("secondary", "md"), "mt-4")}>
              {t("findPeople")}
            </Link>
          </>
        )}
      </div>
    </>
  );
}
