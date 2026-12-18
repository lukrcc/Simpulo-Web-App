"use client";

// Admin › System › Bilder (CLAUDE.md "Titelbilder aus kuratierten Themen-Pools"): per pool the candidates as a grid – ✓ approve, ✗ reject,
// a click into the picture sets its focal point; the counter "12 / 20 freigegeben". The approved pictures form the pool getHouseCover draws
// from. The mock starts with the first `target` candidates per pool approved, so there are pictures at once.
import { Check, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { AdminTabs } from "@/components/admin/AdminLayout";
import { Img } from "@/components/ui/Img";
import { useAdminActions } from "@/lib/admin/actions";
import { useAdminData } from "@/lib/admin/store";
import { candidatesOf, isApproved, poolProgress } from "@/lib/covers/getHouseCover";
import { COVER_POOLS, SOURCE_NAME, type CoverPoolId } from "@/lib/data/coverPools";
import { cn } from "@/lib/utils";

export function AdminCoverPools() {
  const t = useTranslations("admin.platform.covers");
  const review = useAdminData().coverReview ?? {};
  const actions = useAdminActions();
  const [pool, setPool] = useState<CoverPoolId>("together");
  const progress = poolProgress(review);
  const current = progress.find((p) => p.pool.id === pool)!;
  const list = candidatesOf(pool);
  return (
    <div data-cover-pools className="flex flex-col gap-5">
      <AdminTabs
        level="sub"
        label={t("pools")}
        value={pool}
        onChange={setPool}
        tabs={progress.map((p) => ({ value: p.pool.id, label: t(`names.${p.pool.id}`), count: p.approved, tooltip: t(`kinds.${p.pool.kind}`) }))}
      />
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <p className="text-h3 text-ink">{t("approved", { approved: current.approved, target: current.pool.target })}</p>
        <p className="text-small text-muted">
          {t("candidates", { count: current.total })} · {t("focal")}
        </p>
      </div>
      <p className="text-small text-muted">{t("note")}</p>
      {list.length === 0 ? (
        <p className="text-body text-muted">{t("empty")}</p>
      ) : (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(160px,100%),1fr))] gap-(--adm-grid-gap)">
          {list.map((c) => {
            const on = isApproved(c, pool, review);
            const decided = review[c.id]?.pools?.[pool];
            const focal = review[c.id]?.focal;
            return (
              <li key={c.id} data-cover-candidate={c.id} className={cn("flex flex-col gap-2 rounded-2xl p-1.5", on ? "bg-(--adm-tile-bg) ring-2 ring-(--adm-page-color)" : "opacity-60")}>
                <button
                  type="button"
                  aria-label={t("focal")}
                  onClick={(e) => {
                    const r = e.currentTarget.getBoundingClientRect();
                    actions.setCoverDecision(c.id, pool, { focal: { x: Math.round(((e.clientX - r.left) / r.width) * 100), y: Math.round(((e.clientY - r.top) / r.height) * 100) } });
                  }}
                  className="relative aspect-4/5 w-full cursor-crosshair overflow-hidden rounded-xl bg-(--fill)"
                >
                  <Img src={c.url} alt={c.query} fill sizes="200px" className="object-cover" style={focal ? { objectPosition: `${focal.x}% ${focal.y}%` } : undefined} />
                  {focal && <span aria-hidden className="absolute size-3 -translate-1/2 rounded-full border-2 border-white bg-black/40" style={{ left: `${focal.x}%`, top: `${focal.y}%` }} />}
                </button>
                <div className="flex items-center justify-between gap-1 px-1">
                  <a href={c.sourceUrl} target="_blank" rel="noreferrer" className="min-w-0 truncate text-small text-muted hover:underline">
                    {t("credit", { photographer: c.photographer, source: SOURCE_NAME[c.source] ?? c.source })}
                  </a>
                  <span className="flex shrink-0 gap-1">
                    <button type="button" aria-label={t("approve")} aria-pressed={decided === true || (decided === undefined && on)} onClick={() => actions.setCoverDecision(c.id, pool, { approved: true })} className={cn("grid size-7 place-items-center rounded-full", on ? "bg-(--adm-cap-on-bg) text-(--adm-cap-on-text)" : "border border-ink/20 text-ink")}>
                      <Check className="size-4" />
                    </button>
                    <button type="button" aria-label={t("reject")} aria-pressed={!on} onClick={() => actions.setCoverDecision(c.id, pool, { approved: false })} className={cn("grid size-7 place-items-center rounded-full", !on ? "bg-(--adm-cap-on-bg) text-(--adm-cap-on-text)" : "border border-ink/20 text-ink")}>
                      <X className="size-4" />
                    </button>
                  </span>
                </div>
                <span className="sr-only">{on ? t("statusApproved") : decided === false ? t("statusRejected") : t("statusOpen")}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** The card's numbers (System › Überblick): approved pictures, pools, full pools. */
export function coverNumbers(review: Parameters<typeof poolProgress>[0]) {
  const p = poolProgress(review);
  return { approved: p.reduce((n, x) => n + x.approved, 0), pools: COVER_POOLS.length, full: p.filter((x) => x.approved >= x.pool.target).length };
}
