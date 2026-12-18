"use client";

// "Ideas to start ✦" as a grid (CLAUDE.md "Kuratierte Ideas mit festem Bild + adaptives Explore"): all active ideas, the same card and size as
// Explore (.explore-grid: 4 a row on desktop, 1 on phones), small category capsules on top, the first IDEAS_GRID_BATCH and then the next –
// by itself shortly before the end, or with "Load more". A card opens the idea's panel.
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import { HouseCard } from "@/components/HouseCard";
import { IdeaPanel } from "@/components/explore/IdeasRows";
import { PanelCapsule } from "@/components/ui/PanelCapsule";
import { IDEAS_GRID_BATCH } from "@/config/explore";
import { PEOPLE, type PeopleKey } from "@/lib/data/taxonomy";
import { mainCategoryOf } from "@/lib/mosaic";
import type { Stay } from "@/lib/types";

export function IdeasGrid({ ideas, title, sub }: { ideas: readonly Stay[]; title: string; sub?: string }) {
  const t = useTranslations("explore.shelves");
  const tTax = useTranslations("taxonomy.people");
  const [category, setCategory] = useState<PeopleKey | "all">("all");
  const [shown, setShown] = useState(IDEAS_GRID_BATCH);
  const [open, setOpen] = useState<Stay | null>(null);
  const sentinel = useRef<HTMLDivElement>(null);
  const categories = useMemo(() => PEOPLE.filter((k) => ideas.some((s) => mainCategoryOf(s) === k)), [ideas]);
  const list = useMemo(() => (category === "all" ? ideas : ideas.filter((s) => mainCategoryOf(s) === category)), [ideas, category]);
  const more = shown < list.length;

  // Endless: the next batch ~600px before the end.
  useEffect(() => {
    const el = sentinel.current;
    if (!el || !more) return;
    const io = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && setShown((n) => n + IDEAS_GRID_BATCH), { rootMargin: "600px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [more, shown]);

  return (
    <section data-ideas-grid aria-labelledby="ideas-grid-title" className="py-6 md:py-7">
      <h2 id="ideas-grid-title" className="text-row text-ink">
        {title}
      </h2>
      {sub && <p className="mt-1 text-body text-muted">{sub}</p>}
      {categories.length > 1 && (
        <div role="group" aria-label={t("ideasCategories")} className="mt-4 flex flex-wrap gap-2">
          <PanelCapsule on={category === "all"} onClick={() => (setCategory("all"), setShown(IDEAS_GRID_BATCH))}>
            {t("ideasAll")}
          </PanelCapsule>
          {categories.map((k) => (
            <PanelCapsule key={k} on={category === k} onClick={() => (setCategory(k), setShown(IDEAS_GRID_BATCH))}>
              {tTax(k)}
            </PanelCapsule>
          ))}
        </div>
      )}
      <div className="explore-grid mt-5">
        {list.slice(0, shown).map((idea) => (
          <div key={idea.id} data-idea-card={idea.id}>
            <HouseCard stay={idea} variant="grid" onOpen={() => setOpen(idea)} />
          </div>
        ))}
      </div>
      {more && (
        <div ref={sentinel} className="mt-8 flex flex-col items-center gap-3">
          <p className="text-small text-muted">{t("ideasCount", { shown: Math.min(shown, list.length), total: list.length })}</p>
          <PanelCapsule onClick={() => setShown((n) => n + IDEAS_GRID_BATCH)}>{t("loadMore")}</PanelCapsule>
        </div>
      )}
      <IdeaPanel idea={open} onClose={() => setOpen(null)} />
    </section>
  );
}
