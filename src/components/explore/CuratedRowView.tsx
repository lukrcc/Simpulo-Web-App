"use client";

// A curated row on Explore (CLAUDE.md "Explore-Kuration", Admin › Explore-Kuration): the explore head with the row's title and the cards as
// in every row (one grid column wide, flat – the card itself unchanged). Each card reports seen (once in view) and clicked, with the row and its
// position (lib/exploreEvents.ts).
import { useEffect, useId, useRef } from "react";
import { HouseCard } from "@/components/HouseCard";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { Shelf } from "@/components/ui/Shelf";
import { EXPLORE_SPACING } from "@/config/explore";
import type { CuratedRow } from "@/lib/data/exploreCuration";
import { cardClicked, cardSeen } from "@/lib/exploreEvents";
import { findUser, getCrew, useStore } from "@/lib/store";
import type { Stay } from "@/lib/types";

export function CuratedRowView({ row, stays }: { row: CuratedRow; stays: Stay[] }) {
  const store = useStore();
  const id = useId();
  return (
    <section aria-labelledby={id} data-curated-row={row.id}>
      <SectionHeader variant="explore" id={id} title={row.title} />
      <Shelf variant="flat" top={EXPLORE_SPACING.headContent}>
        {stays.map((stay, i) => (
          <TrackedCard key={stay.id} houseId={stay.id} row={row.id} position={i + 1} className="explore-slide shrink-0">
            <HouseCard variant="shelf" stay={stay} host={findUser(store, stay.hostId)} crew={getCrew(store, stay)} />
          </TrackedCard>
        ))}
      </Shelf>
    </section>
  );
}

/** A card's box that reports "seen" (half in view, once) and "clicked" (any click inside). */
export function TrackedCard({ houseId, row, position, className, children }: { houseId: string; row: string; position: number; className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        cardSeen({ houseId, row, position });
        observer.disconnect();
      },
      { threshold: 0.5 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [houseId, row, position]);
  return (
    <div ref={ref} className={className} onClickCapture={() => cardClicked({ houseId, row, position })}>
      {children}
    </div>
  );
}
