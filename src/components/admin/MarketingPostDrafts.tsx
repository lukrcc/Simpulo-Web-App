"use client";

// Admin › Marketing › Post drafts (CLAUDE.md "Marketing-Maschine"): drafts generated from the data (lib/postDrafts.ts) – a new House as one
// post, weekly "Open this week in <place>" as a carousel, a finished House with approved House Memories as "House Story ready". Per draft the
// preview (the one template, lib/postGraphics.ts – dark, photo, white type, orange only in the logo), the caption (editable, saved on leaving
// the field), the status (Entwurf · freigegeben · geplant · gepostet) and the export (PNG per slide + the caption as text, for Buffer / Later).
// Mock: nothing is posted, nothing scheduled anywhere.
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { AdminButton } from "./AdminButton";
import { AdminTabs } from "./AdminLayout";
import { Textarea } from "@/components/ui/Input";
import { Img } from "@/components/ui/Img";
import { downloadBlob } from "@/components/share/storyImage";
import { useAdminActions } from "@/lib/admin/actions";
import { useAdminData } from "@/lib/admin/store";
import { memoriesStats } from "@/lib/memories";
import { POST_DRAFT_STATUSES, postDraftsOf, type PostDraft, type PostDraftStatus, type PostSlide } from "@/lib/postDrafts";
import { renderPostSlide } from "@/lib/postGraphics";
import { useStore } from "@/lib/store";
import { day } from "@/lib/i18n/adminFormat";
import { cn } from "@/lib/utils";

type Filter = "all" | PostDraftStatus;

export function MarketingPostDrafts() {
  const t = useTranslations("admin.postDrafts");
  const store = useStore();
  const admin = useAdminData();
  const [now] = useState(() => Date.now());
  const drafts = useMemo(() => postDraftsOf(store.stays, memoriesStats(store, now).approvedList, now), [store, now]);
  const statusOf = (d: PostDraft): PostDraftStatus => admin.postDrafts?.[d.key]?.status ?? "draft";
  const [filter, setFilter] = useState<Filter>("all");
  const shown = drafts.filter((d) => filter === "all" || statusOf(d) === filter);
  return (
    <div data-post-drafts className="flex flex-col gap-(--adm-section)">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-small text-muted">{t("lead")}</p>
        <AdminTabs
          level="sub"
          label={t("filterLabel")}
          value={filter}
          onChange={setFilter}
          tabs={[{ value: "all" as Filter, label: t("all"), count: drafts.length }, ...POST_DRAFT_STATUSES.map((s) => ({ value: s as Filter, label: t(`status.${s}`), count: drafts.filter((d) => statusOf(d) === s).length }))]}
        />
      </div>
      {shown.length === 0 ? <p className="text-body text-muted">{t("empty")}</p> : shown.map((d) => <DraftCard key={d.key} draft={d} status={statusOf(d)} />)}
    </div>
  );
}

function DraftCard({ draft, status }: { draft: PostDraft; status: PostDraftStatus }) {
  const t = useTranslations("admin.postDrafts");
  const admin = useAdminData();
  const actions = useAdminActions();
  const stored = admin.postDrafts?.[draft.key]?.text;
  const [text, setText] = useState(stored ?? draft.caption);
  const [busy, setBusy] = useState(false);
  async function exportDraft() {
    setBusy(true);
    try {
      const base = draft.key.replace(/[^a-z0-9]+/gi, "-");
      for (const [i, slide] of draft.slides.entries()) downloadBlob(await renderPostSlide(slide), `simpulo-${base}-${i + 1}.png`);
      downloadBlob(new Blob([text], { type: "text/plain;charset=utf-8" }), `simpulo-${base}.txt`);
    } finally {
      setBusy(false);
    }
  }
  return (
    <article data-post-draft={draft.kind} className="adm-tile flex flex-col gap-4 rounded-2xl p-5">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="text-small text-muted">
            {t(`kind.${draft.kind}`)} · {day(draft.at.slice(0, 10))}
            {draft.slides.length > 1 && ` · ${t("slides", { count: draft.slides.length })}`}
          </p>
          <h2 className="adm-page-title text-body-lg font-semibold">{draft.title}</h2>
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("statusLabel")}>
          {POST_DRAFT_STATUSES.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={status === s}
              onClick={() => s !== status && actions.setPostDraft(draft.key, draft.title, { status: s }, t(`status.${s}`))}
              className={cn("adm-cap h-8 rounded-full px-3 text-small", status === s && "font-semibold")}
              data-on={status === s ? "" : undefined}
            >
              {t(`status.${s}`)}
            </button>
          ))}
        </div>
      </header>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {draft.slides.map((s, i) => (
          <SlidePreview key={i} slide={s} />
        ))}
      </div>
      <label className="flex flex-col gap-1.5">
        <span className="text-small text-muted">{t("caption")}</span>
        <Textarea
          value={text}
          rows={5}
          onChange={(e) => setText(e.target.value)}
          onBlur={() => text !== (stored ?? draft.caption) && actions.setPostDraft(draft.key, draft.title, { text }, t("edited"))}
        />
      </label>
      <div className="flex justify-end">
        <AdminButton variant="primary" onClick={() => void exportDraft()} disabled={busy}>
          {busy ? t("exporting") : t("export")}
        </AdminButton>
      </div>
    </article>
  );
}

/** The template in HTML (4:5): dark ground, the photo, a shade, the wordmark (orange only in its dot), the title and line in white. */
function SlidePreview({ slide }: { slide: PostSlide }) {
  return (
    <div className="ground-dark relative aspect-[4/5] w-44 shrink-0 overflow-hidden rounded-xl bg-(--surface-dark)">
      {slide.photo && <Img src={slide.photo} alt="" fill sizes="176px" className="object-cover" />}
      <div aria-hidden className="absolute inset-0 bg-linear-to-b from-black/35 via-black/5 to-black/90" />
      <span className="absolute left-3 top-3 text-small font-bold text-on-image">
        simpulo<span className="text-signal">.</span>
      </span>
      <div className="absolute inset-x-3 bottom-3 flex flex-col gap-1">
        {slide.title && <span className="line-clamp-3 text-small font-bold leading-tight text-on-image">{slide.title}</span>}
        {slide.line && <span className="line-clamp-2 text-caption leading-tight text-on-image/85">{slide.line}</span>}
      </div>
    </div>
  );
}
