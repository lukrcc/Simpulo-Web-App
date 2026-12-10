"use client";

// A Place's photos (CLAUDE.md "Ortsseite – Apple-Galerie"): one horizontal row, about 45 % of the window's height (at most 440px), every
// photo the same height (4:3) and the cards' radius; native scrolling with scroll-snap, the first photo flush with the page's gutter, the
// row running to the window's right edge. No badges on the photos. Two round glass arrows (40px) under the row on the right – never on the
// photos; each one photo on, the left one quiet at the start, the right one at the end. ← → while the row has focus.
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { PlacePhoto } from "./PlacePhoto";

/** The row's inner start: the page grid's content edge (.page-grid – --page-gutter, at most 1600px wide, centred). */
const GUTTER = "max(var(--page-gutter), calc((100vw - var(--scrollbar-w, 0px) - 1600px) / 2))";

export function PlacePhotoRow({ photos, name }: { photos: readonly string[]; name: string }) {
  const t = useTranslations("simpuloPlaces.page");
  const rowRef = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ start: true, end: false });
  useEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const update = () => setEdge({ start: row.scrollLeft < 4, end: row.scrollLeft + row.clientWidth >= row.scrollWidth - 4 });
    update();
    row.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(row);
    return () => {
      row.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, []);
  const step = (dir: 1 | -1) => {
    const row = rowRef.current;
    const first = row?.querySelector<HTMLElement>("[data-photo]");
    if (!row || !first) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    row.scrollBy({ left: dir * (first.offsetWidth + 16), behavior: reduce ? "auto" : "smooth" });
  };
  return (
    <div>
      <div
        ref={rowRef}
        role="group"
        aria-label={name}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
          e.preventDefault();
          step(e.key === "ArrowLeft" ? -1 : 1);
        }}
        style={{ paddingInline: GUTTER, scrollPaddingInline: GUTTER }}
        className="flex snap-x snap-mandatory gap-(--card-gap) overflow-x-auto overscroll-x-contain outline-none [scrollbar-width:none] focus-visible:outline-2 focus-visible:outline-(--focus-ring) [&::-webkit-scrollbar]:hidden"
      >
        {photos.map((src, i) => (
          <div key={src} data-photo className="relative aspect-4/3 h-[min(45svh,440px)] shrink-0 snap-start overflow-hidden rounded-(--card-radius) bg-(--raised-plain)">
            <PlacePhoto src={src} sizes="(min-width: 744px) 600px, 90vw" priority={i === 0} eager={i < 3} />
          </div>
        ))}
      </div>
      {photos.length > 1 && (
        <div className="page-grid mt-3 flex justify-end gap-2">
          {([-1, 1] as const).map((dir) => {
            const off = dir === -1 ? edge.start : edge.end;
            const Icon = dir === -1 ? ChevronLeft : ChevronRight;
            return (
              <button
                key={dir}
                type="button"
                onClick={() => step(dir)}
                aria-label={dir === -1 ? t("prevPhoto") : t("nextPhoto")}
                aria-disabled={off}
                className={cn("material grid size-10 place-items-center rounded-full text-ink transition-opacity duration-150", off && "pointer-events-none opacity-35")}
              >
                <Icon aria-hidden className="size-4" />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
