"use client";

// A Place's photos as one horizontal row (CLAUDE.md "Places für Nutzer" › Place-Seite) – the mechanics of Explore's card carousels: all
// photos the same size (3:2, at most ~60 % of the window's height), rounded, the card gap between them, the next one peeking in on the right;
// swipe / trackpad with snapping on each photo; on desktop round arrows on hover and the arrow keys; phones swipe, one photo full width.
// "1 / 5" quietly under the row. No click, no separate gallery. The badge ("Curated", "Example") only on the first; from the second on lazy.
// One component for the users' and the owner's view.
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { PHOTO_ARROW } from "@/components/HouseCard";
import { IconButton } from "@/components/ui/IconButton";
import { cn } from "@/lib/utils";
import { PlacePhoto } from "./PlacePhoto";

export function PlacePhotoRow({
  photos,
  name,
  badge,
}: {
  photos: readonly string[];
  name: string;
  /** On the first photo only */ badge?: ReactNode;
}) {
  const t = useTranslations("simpuloPlaces.page");
  const tc = useTranslations("simpuloPlaces.card");
  const row = useRef<HTMLUListElement>(null);
  const [active, setActive] = useState(0);

  // The photo nearest the row's left edge is "the one" (the counter, the arrows).
  useEffect(() => {
    const el = row.current;
    if (!el) return;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const items = [...el.children] as HTMLElement[];
        const left = el.getBoundingClientRect().left;
        let best = 0;
        items.forEach((item, i) => {
          if (
            Math.abs(item.getBoundingClientRect().left - left) <
            Math.abs(items[best].getBoundingClientRect().left - left)
          )
            best = i;
        });
        setActive(best);
      });
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      el.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);

  const go = (i: number) => {
    const el = row.current;
    const item = el?.children[Math.max(0, Math.min(photos.length - 1, i))] as
      HTMLElement | undefined;
    if (!el || !item) return;
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    el.scrollTo({
      left: item.offsetLeft - el.offsetLeft,
      behavior: reduce ? "auto" : "smooth",
    });
  };

  return (
    <div>
      <div className="group relative">
        <ul
          ref={row}
          tabIndex={0}
          aria-label={name}
          onKeyDown={(e) => {
            if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
            e.preventDefault();
            go(active + (e.key === "ArrowRight" ? 1 : -1));
          }}
          className="no-scrollbar flex snap-x snap-mandatory gap-(--card-gap) overflow-x-auto overscroll-x-contain rounded-(--card-radius) outline-none focus-visible:outline-2 focus-visible:outline-(--focus-ring)"
        >
          {photos.map((src, i) => (
            <li
              key={src}
              aria-label={tc("photoAlt", { name, number: i + 1 })}
              // Phones: one photo, full width. From 744px: 3:2, at most ~60 % of the window's height – narrow enough that the next one peeks in.
              className="relative aspect-3/2 w-full shrink-0 snap-start overflow-hidden rounded-(--card-radius) bg-(--raised-plain) md:w-[min(85%,90svh)]"
            >
              <PlacePhoto
                src={src}
                sizes="(min-width: 744px) 70vw, 100vw"
                priority={i === 0}
              />
              {i === 0 && badge}
            </li>
          ))}
        </ul>
        {photos.length > 1 && active > 0 && (
          <IconButton
            variant="onImage"
            size="md"
            onClick={() => go(active - 1)}
            aria-label={tc("prevPhoto")}
            className={cn(PHOTO_ARROW, "left-4")}
          >
            <ChevronLeft className="size-4.5" strokeWidth={2.5} aria-hidden />
          </IconButton>
        )}
        {photos.length > 1 && active < photos.length - 1 && (
          <IconButton
            variant="onImage"
            size="md"
            onClick={() => go(active + 1)}
            aria-label={tc("nextPhoto")}
            className={cn(PHOTO_ARROW, "right-4")}
          >
            <ChevronRight className="size-4.5" strokeWidth={2.5} aria-hidden />
          </IconButton>
        )}
      </div>
      {photos.length > 1 && (
        <p
          aria-live="polite"
          className="mt-3 text-center text-small tabular-nums text-muted"
        >
          {t("counter", { index: active + 1, total: photos.length })}
        </p>
      )}
    </div>
  );
}
