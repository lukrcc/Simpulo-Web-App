"use client";

// /explore/ideas (CLAUDE.md "Explore – Bewährte Ideas"): every idea – the shared formats plus (test data) the mock ideas – as the row's
// cards in Explore's grid. Chips All · Proven · New · by length; sort Most popular (runs) / Newest. The row's end card and "See all" lead here.
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { FormatCard } from "@/components/formats/FormatCard";
import { Container } from "@/components/layout/Container";
import { BackText } from "@/components/ui/BackButton";
import { PanelCapsule } from "@/components/ui/PanelCapsule";
import { useExploreCuration } from "@/lib/admin/exploreCurationStore";
import { USES_MOCK_DATA } from "@/lib/appMode";
import { MOCK_IDEAS } from "@/lib/data/provenIdeas";
import { IDEA_LENGTHS, formatsOf, ideaLengthOf, ideasOf, isProven, type IdeaLength } from "@/lib/formats";
import { useStore } from "@/lib/store";
import { useNow } from "@/lib/useNow";

type Filter = "all" | "proven" | "new" | IdeaLength;
type Sort = "popular" | "newest";

export function IdeasPage() {
  const t = useTranslations("explore.ideasPage");
  const store = useStore();
  const now = useNow();
  const hidden = useExploreCuration().hiddenFormats;
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("popular");
  const all = useMemo(() => {
    if (now === null) return [];
    const today = new Date(now).toISOString().slice(0, 10);
    return ideasOf(formatsOf(store, today, now, hidden ?? []), USES_MOCK_DATA ? MOCK_IDEAS : []);
  }, [store, now, hidden]);
  const shown = useMemo(() => {
    const kept = all.filter((f) => (filter === "all" ? true : filter === "proven" ? isProven(f) : filter === "new" ? !isProven(f) : ideaLengthOf(f.nights) === filter));
    return sort === "newest" ? kept.toSorted((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? "")) : kept;
  }, [all, filter, sort]);
  const filters: Filter[] = ["all", "proven", "new", ...IDEA_LENGTHS];

  return (
    <Container page className="py-(--section-gap)">
      <BackText fallback="/" />
      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-h1 text-ink">{t("title")}</h1>
          <p className="mt-1 text-body text-muted">{t("count", { count: shown.length })}</p>
        </div>
        <div role="group" aria-label={t("sortLabel")} className="flex gap-2">
          {(["popular", "newest"] as const).map((s) => (
            <PanelCapsule key={s} on={sort === s} aria-pressed={sort === s} onClick={() => setSort(s)}>
              {t(`sort.${s}`)}
            </PanelCapsule>
          ))}
        </div>
      </div>
      <div role="group" aria-label={t("filterLabel")} className="mt-6 flex flex-wrap gap-2">
        {filters.map((f) => (
          <PanelCapsule key={f} on={filter === f} aria-pressed={filter === f} onClick={() => setFilter(f)}>
            {t(`filter.${f}`)}
          </PanelCapsule>
        ))}
      </div>
      {now !== null && shown.length === 0 ? (
        <p className="mt-10 text-body text-muted">{t("empty")}</p>
      ) : (
        <ul className="explore-grid mt-6">
          {shown.map((f) => (
            <li key={f.id}>
              <FormatCard format={f} />
            </li>
          ))}
        </ul>
      )}
    </Container>
  );
}
