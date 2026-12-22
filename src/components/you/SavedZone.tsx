"use client";

// "Saved" in the Houses tab (CLAUDE.md "Merken als Beobachten"): the Houses you watch – no heart in the main navigation any more. A House stays
// while it's active; a full one stays greyed until its start, with "See similar" (3 open Houses, lib/requests similarHouses); started or
// closed ones leave the list (lib/houseLifecycle.ts). Ideas without a date stay. Empty: no section (CLAUDE.md "Leere Regale vermeiden").
import { useTranslations } from "next-intl";
import { useState } from "react";
import { HouseCard } from "@/components/HouseCard";
import { Shelf } from "@/components/ui/Shelf";
import { houseLife } from "@/lib/houseLifecycle";
import { similarHouses } from "@/lib/requests";
import { startHref } from "@/lib/startSuggested";
import { findUser, getCrew, getCurrentUser, useStore } from "@/lib/store";
import type { Stay } from "@/lib/types";
import { cn } from "@/lib/utils";

export function SavedZone({ today }: { today: string }) {
  const t = useTranslations("you.saved");
  const store = useStore();
  const me = getCurrentUser(store);
  const [similarOf, setSimilarOf] = useState<string | null>(null);
  const saved = (me?.savedStayIds ?? [])
    .map((id) => store.stays.find((s) => s.id === id))
    .filter((s): s is Stay => Boolean(s))
    .map((stay) => ({ stay, life: houseLife(stay, today) }))
    .filter((x) => x.life !== "ended")
    // Active first (by start), the full ones after them.
    .toSorted((a, b) => Number(a.life === "full") - Number(b.life === "full") || a.stay.startDate.localeCompare(b.stay.startDate));
  if (saved.length === 0) return null;
  const opened = similarOf ? store.stays.find((s) => s.id === similarOf) : undefined;
  const similar = opened ? similarHouses(store.stays, opened, me?.id ?? null, new Set(saved.map((x) => x.stay.id))) : [];
  const card = (stay: Stay) => <HouseCard variant="shelf" stay={stay} host={findUser(store, stay.hostId)} crew={getCrew(store, stay)} href={stay.isExample ? startHref(stay) : undefined} />;
  return (
    <section id="saved" aria-labelledby="saved-title" data-you-saved className="flex scroll-mt-24 flex-col gap-4">
      <div className="page-grid flex items-baseline gap-3">
        <h2 id="saved-title" className="text-row text-ink">
          {t("title")}
        </h2>
        <span className="text-body text-muted tabular-nums">{saved.length}</span>
      </div>
      <Shelf variant="flat" hoverArrows top="mt-0">
        {saved.map(({ stay, life }) => (
          <div key={stay.id} data-saved-life={life} className="explore-slide relative shrink-0">
            <div className={cn(life === "full" && "opacity-60 grayscale")}>{card(stay)}</div>
            {life === "full" && (
              <div className="pointer-events-none absolute inset-x-0 top-3 z-20 flex justify-center">
                <span className="rounded-full bg-(--image-badge) px-2.5 py-1 text-small font-semibold text-on-image backdrop-blur-md">{t("full")}</span>
              </div>
            )}
            {life === "full" && (
              <button type="button" onClick={() => setSimilarOf(similarOf === stay.id ? null : stay.id)} aria-expanded={similarOf === stay.id} className="mt-2 text-small font-semibold text-ink underline-offset-4 hover:underline">
                {t("seeSimilar")}
              </button>
            )}
          </div>
        ))}
      </Shelf>
      {opened && (
        <div data-saved-similar className="flex flex-col gap-3">
          <p className="page-grid text-body text-muted">{similar.length > 0 ? t("similarTo", { title: opened.title }) : t("noSimilar")}</p>
          {similar.length > 0 && (
            <Shelf variant="flat" hoverArrows top="mt-0">
              {similar.map((stay) => (
                <div key={stay.id} className="explore-slide shrink-0">
                  {card(stay)}
                </div>
              ))}
            </Shelf>
          )}
        </div>
      )}
    </section>
  );
}
