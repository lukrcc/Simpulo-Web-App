"use client";

// A Place's photos as one horizontal row (CLAUDE.md "Places für Nutzer" › Place-Seite) – the users' and the owner's view alike. The one row
// of the app (ui/Shelf, like Explore's shelves): it starts at the page's gutter and runs to the window's right edge; all photos the same,
// tall 4:5 like Explore's cards, the card radius and gap; about 2.65 visible on desktop, 1.75 on tablets, 1.2 on phones – the last cut off;
// snapping at each photo's start; round arrows on hover (the left one only once scrolled), the arrow keys while the row has focus. No counter,
// no dots, no click, no gallery. The badge ("Curated", "Example") only on the first; the first three load at once, the rest lazy.
import type { ReactNode } from "react";
import { Shelf } from "@/components/ui/Shelf";
import { PlacePhoto } from "./PlacePhoto";

/** A photo's width: the room from the gutter to the window's edge over the photos visible; at most 70 % of the window's height tall. */
const SLIDE =
  "relative aspect-4/5 shrink-0 overflow-hidden rounded-(--card-radius) bg-(--raised-plain) " +
  "w-[min(calc((100vw-var(--page-margin)-var(--card-gap))/1.2),56svh)] " +
  "md:w-[min(calc((100vw-var(--page-margin)-var(--card-gap))/1.75),56svh)] " +
  "split:w-[min(calc((100vw-var(--page-margin)-2*var(--card-gap))/2.65),56svh)]";

export function PlacePhotoRow({ photos, name, badge }: { photos: readonly string[]; name: string; /** On the first photo only */ badge?: ReactNode }) {
  return (
    <div
      role="group"
      aria-label={name}
      tabIndex={0}
      // ← → while the row has focus: the same as the arrows (one photo).
      onKeyDown={(e) => {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
        e.preventDefault();
        const arrows = e.currentTarget.querySelectorAll<HTMLButtonElement>("[data-shelf-arrow]");
        arrows[e.key === "ArrowLeft" ? 0 : 1]?.click();
      }}
      className="outline-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-(--focus-ring)"
    >
      <Shelf variant="flat" top="mt-0" step="card" hoverArrows>
        {photos.map((src, i) => (
          <div key={src} data-shelf-media={i === 0 ? "" : undefined} className={SLIDE}>
            <PlacePhoto src={src} sizes="(min-width: 1100px) 40vw, (min-width: 744px) 58vw, 84vw" priority={i === 0} eager={i < 3} />
            {i === 0 && badge}
          </div>
        ))}
      </Shelf>
    </div>
  );
}
