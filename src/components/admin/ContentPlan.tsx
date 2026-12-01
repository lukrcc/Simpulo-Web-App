"use client";

// Admin › Marketing › Content › Content-Plan (CLAUDE.md "Marketing › Content-Plan"): four sub-views (?view=) – Start-Raster (3 × 4 like an
// Instagram profile, row 1 pinned, drag to reorder) · Wochenplan (three posts a week, Mo · Mi · Fr, with the mix per week and the content
// sprints as bands) · Quellen (UGC creators, the b-roll stock, new Houses with photos) · Formate & Kalender (what was there before). One
// side sheet edits a post. Data: AdminData.contentPieces (lib/contentPlan.ts for the numbers and rules).
import { Pin } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { audiencesWith } from "@/config/audiences";
import { CONTENT_ACCOUNTS, CONTENT_FORMATS, CONTENT_PLATFORMS, CONTENT_SOURCES, CONTENT_STAGES, PERMISSION_LIMIT, PRODUCT_CANDIDATE, START_GRID_SIZE, WEEKLY_SLOTS, WEEKLY_TARGET, mixOfWeek, type ContentPlatform, type ContentSource, type ContentStage } from "@/config/content-plan";
import { contentPlanNumbers, isoAdd, mondayOf, planWeekOf, stageAllowed } from "@/lib/contentPlan";
import type { ContentPiece } from "@/lib/data/adapter";
import { periodEnd, periodRanges } from "@/lib/admin/metrics";
import { useAdminPeriod } from "@/lib/admin/period";
import { useAdminData } from "@/lib/admin/store";
import { useAdminActions } from "@/lib/admin/actions";
import { useAdminInputs } from "@/lib/admin/useAdminInputs";
import { setAdminSearch, useAdminSearch } from "@/lib/admin/urlState";
import { day, num } from "@/lib/i18n/adminFormat";
import { copyText } from "@/lib/clipboard";
import { Sheet } from "@/components/ui/Sheet";
import { inputStyles } from "@/components/ui/Input";
import { cn } from "@/lib/utils";
import { AdminButton } from "./AdminButton";
import { AdminSort, AdminSubTabs } from "./AdminLayout";

export type ContentPlanView = "grid" | "week" | "sources" | "calendar";
const VIEWS: readonly ContentPlanView[] = ["grid", "week", "sources", "calendar"];

export function useContentPlanView(): ContentPlanView {
  const raw = useAdminSearch().get("view");
  return VIEWS.includes(raw as ContentPlanView) ? (raw as ContentPlanView) : "grid";
}

/** The sub-views as small capsules under the topics. */
export function ContentPlanTabs() {
  const t = useTranslations("admin.marketing.contentPlan");
  const view = useContentPlanView();
  return <AdminSubTabs<ContentPlanView> label={t("views.label")} value={view} onChange={(v) => setAdminSearch({ view: v === "grid" ? null : v })} tabs={VIEWS.map((value) => ({ value, label: t(`views.${value}`) }))} />;
}

/** Stage dots: idea and script neutral, material and edit amber, scheduled ocean, live sage (small dots only – status colours). */
const STAGE_DOT: Record<ContentStage, string> = {
  idea: "bg-ink/25",
  script: "bg-ink/45",
  material: "bg-adm-warning",
  edit: "bg-adm-warning",
  scheduled: "bg-adm-chart-1",
  live: "bg-adm-good",
};

export function ContentPlan({ legacy }: { /** Formate & Kalender: the content view as before (founder format, moments, calendar, sprints …) */ legacy: ReactNode }) {
  const view = useContentPlanView();
  const pieces = useAdminData().contentPieces ?? [];
  const [openId, setOpenId] = useState<string | null>(null);
  const open = pieces.find((p) => p.id === openId) ?? null;
  const t = useTranslations("admin.marketing.contentPlan");
  return (
    <>
      {view === "grid" && <StartGrid pieces={pieces} onOpen={setOpenId} />}
      {view === "week" && <WeekPlan pieces={pieces} onOpen={setOpenId} />}
      {view === "sources" && <Sources />}
      {view === "calendar" && legacy}
      <Sheet variant="panel" open={open !== null} onClose={() => setOpenId(null)} title={open?.title ?? t("sheet.newTitle")}>
        {open && <PieceSheet key={open.id} piece={open} onDeleted={() => setOpenId(null)} />}
      </Sheet>
    </>
  );
}

export function StageLabel({ stage }: { stage: ContentStage }) {
  const t = useTranslations("admin.marketing.contentPlan");
  return (
    <span className="inline-flex items-center gap-1.5 text-small text-ink">
      <span aria-hidden className={cn("size-2 shrink-0 rounded-full", STAGE_DOT[stage])} />
      {t(`stages.${stage}`)}
    </span>
  );
}

export function SourceTag({ source }: { source: ContentSource }) {
  const t = useTranslations("admin.marketing.contentPlan");
  return <span className="shrink-0 rounded-full bg-ink/6 px-2 py-0.5 text-small text-muted">{t(`sources.${source}`)}</span>;
}

// ── Start-Raster ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────

function StartGrid({ pieces, onOpen }: { pieces: readonly ContentPiece[]; onOpen: (id: string) => void }) {
  const t = useTranslations("admin.marketing.contentPlan");
  const actions = useAdminActions();
  const inGrid = pieces.filter((p) => p.gridPos !== null);
  const at = (pos: number) => inGrid.find((p) => p.gridPos === pos);
  const live = inGrid.filter((p) => p.stage === "live").length;
  // The split: by source, the call-out on its own ("1 × Aufruf").
  const order: string[] = [...CONTENT_SOURCES.map((s) => t(`sources.${s}`)), t("callout")];
  const counts = new Map<string, number>();
  for (const p of inGrid) {
    const key = p.format === "callout" ? t("callout") : t(`sources.${p.source}`);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const split = order.filter((k) => counts.get(k)).map((k) => t("split", { count: num(counts.get(k)!), name: k }));
  const [dragId, setDragId] = useState<string | null>(null);
  // Dropping on a place swaps the two posts (or moves into an empty place).
  const drop = (pos: number) => {
    const moving = inGrid.find((p) => p.id === dragId);
    setDragId(null);
    if (!moving || moving.gridPos === pos) return;
    const there = at(pos);
    actions.setGridOrder({ [moving.id]: pos, ...(there ? { [there.id]: moving.gridPos } : {}) });
  };
  const add = (pos: number) => {
    const added = actions.addContentPiece({ title: t("emptyAdd").replace("+ ", ""), format: "appDemo", source: "app", audience: null, hook: "", stage: "idea", pinned: pos <= 3, gridPos: pos, date: null, platforms: [...CONTENT_PLATFORMS], note: "" });
    onOpen(added.id);
  };
  return (
    <div data-start-grid className="grid gap-(--adm-section) split:grid-cols-[minmax(0,1fr)_minmax(0,40rem)]">
      <div className="flex flex-col gap-3">
        <p className="text-h2 text-ink">{t("liveCount", { live: num(live), total: num(START_GRID_SIZE) })}</p>
        <p className="text-body text-muted">{split.join(" · ")}</p>
        <p className="text-small text-muted">{t("dragHint")}</p>
      </div>
      <ol className="grid grid-cols-3 gap-2">
        {Array.from({ length: START_GRID_SIZE }, (_, i) => i + 1).map((pos) => {
          const p = at(pos);
          return (
            <li key={pos} onDragOver={(e) => e.preventDefault()} onDrop={() => drop(pos)} className="aspect-4/5 min-w-0">
              {p ? (
                <button
                  type="button"
                  draggable
                  onDragStart={() => setDragId(p.id)}
                  onDragEnd={() => setDragId(null)}
                  onClick={() => onOpen(p.id)}
                  data-grid-tile={pos}
                  className={cn("adm-press flex size-full flex-col justify-between gap-2 rounded-xl bg-(--adm-block) p-3 text-left ring-1 ring-ink/6 transition-opacity hover:bg-(--adm-block-hover)", dragId === p.id && "opacity-50")}
                >
                  <span className="flex items-start justify-between gap-2">
                    <span className="text-small font-semibold text-(--adm-page-color)">{t(`formats.${p.format}`)}</span>
                    {p.pinned && (
                      <span role="img" aria-label={t("pinned")} className="text-ink">
                        <Pin className="size-3.5" aria-hidden />
                      </span>
                    )}
                  </span>
                  <span className="line-clamp-3 text-body font-medium text-ink">{p.title}</span>
                  <span className="flex flex-wrap items-center justify-between gap-1.5">
                    <SourceTag source={p.source} />
                    <StageLabel stage={p.stage} />
                  </span>
                </button>
              ) : (
                <button type="button" onClick={() => add(pos)} aria-label={t("empty", { pos })} className="adm-press flex size-full items-center justify-center rounded-xl border border-dashed border-ink/15 text-small text-muted hover:text-ink">
                  {t("emptyAdd")}
                </button>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

// ── Wochenplan ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

function WeekPlan({ pieces, onOpen }: { pieces: readonly ContentPiece[]; onOpen: (id: string) => void }) {
  const t = useTranslations("admin.marketing.contentPlan");
  const { today } = useAdminInputs();
  const sprints = useAdminData().contentSprints ?? [];
  const actions = useAdminActions();
  const [period] = useAdminPeriod();
  // The weeks of the admin's period – at least four from its first week on.
  const from = mondayOf(periodRanges(today, period).current.from);
  const end = periodEnd(periodRanges(today, period).current.from, period);
  const weeks: string[] = [];
  for (let m = from; m <= end || weeks.length < 4; m = isoAdd(m, 7)) weeks.push(m);
  const range = (a: string, b: string) => `${day(a)} – ${day(b)}`;
  const plan = (date: string, mix: readonly ContentSource[]) => {
    const source = mix[0];
    const added = actions.addContentPiece({ title: t("planSlot").replace("+ ", ""), format: source === "ugc" ? "pov" : source === "host" ? "hostIntro" : source === "app" ? "appDemo" : "priceCompare", source, audience: null, hook: "", stage: "idea", pinned: false, gridPos: null, date, platforms: [...CONTENT_PLATFORMS], note: "", ...(source === "host" ? { photoPermission: false } : {}) });
    onOpen(added.id);
  };
  return (
    <div data-week-plan className="flex flex-col gap-(--adm-section)">
      {weeks.map((monday) => {
        const sunday = isoAdd(monday, 6);
        const week = planWeekOf(monday);
        const inWeek = pieces.filter((p) => p.date !== null && p.date >= monday && p.date <= sunday).toSorted((a, b) => a.date!.localeCompare(b.date!));
        const short = inWeek.length < WEEKLY_TARGET;
        const mix = mixOfWeek(Math.max(1, week));
        const slotDays = WEEKLY_SLOTS.map((off) => isoAdd(monday, off));
        const extras = inWeek.filter((p) => !slotDays.includes(p.date!));
        const bands = sprints.filter((s) => s.from <= sunday && s.to >= monday);
        return (
          <section key={monday} aria-label={t("weekLabel", { week, range: range(monday, sunday) })} className="flex flex-col gap-2">
            <header className="flex flex-wrap items-center gap-3">
              <h3 className="text-h3 text-ink">{t("weekLabel", { week, range: range(monday, sunday) })}</h3>
              <span data-tooltip-info={t("weekCountTip", { target: WEEKLY_TARGET })} className={cn("text-body tabular-nums", short ? "font-semibold text-(--adm-page-color)" : "text-muted")}>
                {t("weekCount", { count: inWeek.length, target: WEEKLY_TARGET })}
              </span>
              {/* Content sprints over this week (Content › sprints, as in the calendar). */}
              {bands.map((s) => (
                <span key={s.id} className="rounded-full bg-(--adm-sprint) px-2.5 py-0.5 text-small text-ink">
                  {t("sprint", { label: s.label, range: range(s.from, s.to) })}
                </span>
              ))}
            </header>
            <ul className="grid gap-2 md:grid-cols-3">
              {slotDays.map((date, i) => {
                const here = inWeek.filter((p) => p.date === date);
                return (
                  <li key={date} className="flex min-w-0 flex-col gap-1.5 rounded-xl bg-(--adm-block) p-3">
                    <span className="text-small text-(--adm-label)">
                      {t(`days.${WEEKLY_SLOTS[i]}` as "days.0")} · {day(date)}
                    </span>
                    {here.map((p) => (
                      <PieceRow key={p.id} piece={p} onOpen={onOpen} />
                    ))}
                    {here.length === 0 && (
                      <button type="button" onClick={() => plan(date, mix[i])} className="adm-press flex flex-col items-start gap-0.5 rounded-lg border border-dashed border-ink/15 px-3 py-2 text-left hover:border-ink/30">
                        <span className="text-body font-medium text-ink">{t("planSlot")}</span>
                        <span className="text-small text-muted">{t("slotMix", { mix: mix[i].map((s) => t(`sources.${s}`)).join(t("mixOr")) })}</span>
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
            {extras.length > 0 && (
              <div className="flex flex-col gap-1.5">
                <span className="text-small text-(--adm-label)">{t("other")}</span>
                {extras.map((p) => (
                  <PieceRow key={p.id} piece={p} onOpen={onOpen} withDay />
                ))}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

function PieceRow({ piece, onOpen, withDay = false }: { piece: ContentPiece; onOpen: (id: string) => void; withDay?: boolean }) {
  const t = useTranslations("admin.marketing.contentPlan");
  return (
    <button type="button" onClick={() => onOpen(piece.id)} className="adm-press flex min-w-0 flex-col gap-1 rounded-lg bg-(--adm-row-on) px-3 py-2 text-left hover:bg-(--adm-block-hover)">
      <span className="flex items-center justify-between gap-2">
        <span className="truncate text-small font-semibold text-(--adm-page-color)">
          {withDay && piece.date ? `${day(piece.date)} · ` : ""}
          {t(`formats.${piece.format}`)}
        </span>
        <SourceTag source={piece.source} />
      </span>
      <span className="truncate text-body text-ink">{piece.title}</span>
      <StageLabel stage={piece.stage} />
    </button>
  );
}

// ── Quellen ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

function Sources() {
  const t = useTranslations("admin.marketing.contentPlan");
  const data = useAdminData();
  const inputs = useAdminInputs();
  const creators = data.ugcCreators ?? [];
  const stock = Object.entries(data.brollStock ?? {}).toSorted((a, b) => b[1] - a[1]);
  const top = Math.max(1, ...stock.map(([, n]) => n));
  const since = isoAdd(inputs.today, -PRODUCT_CANDIDATE.days);
  const candidates = inputs.stays.filter((s) => s.status === "published" && !s.isExample && s.createdAt.slice(0, 10) >= since && (s.photos?.length ?? 0) >= PRODUCT_CANDIDATE.minPhotos).length;
  const th = "h-10 pr-4 text-left text-small font-medium text-(--adm-label)";
  return (
    <div data-content-sources className="grid gap-(--adm-section) split:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <section className="min-w-0">
        <h3 className="mb-2 text-h3 text-ink">{t("ugc")}</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-body">
            <thead>
              <tr className="border-b border-ink/8">
                <th className={th}>{t("ugcCols.name")}</th>
                <th className={th}>{t("ugcCols.hub")}</th>
                <th className={th}>{t("ugcCols.tier")}</th>
                <th className={cn(th, "text-right")}>{t("ugcCols.perMonth")}</th>
                <th className={cn(th, "text-right")}>{t("ugcCols.delivered")}</th>
                <th className={cn(th, "pr-0 text-right")}>{t("ugcCols.until")}</th>
              </tr>
            </thead>
            <tbody>
              {creators.map((c) => (
                <tr key={c.id} className="border-b border-ink/8">
                  <td className="h-(--adm-row-h) pr-4 font-semibold text-ink">{c.name}</td>
                  <td className="pr-4 text-ink">{c.hub}</td>
                  <td className="pr-4 text-muted">{t(`tiers.${c.tier}`)}</td>
                  <td className="pr-4 text-right tabular-nums">{num(c.clipsPerMonth)}</td>
                  <td className="pr-4 text-right tabular-nums text-ink">
                    {num(c.deliveredThisMonth)} / {num(c.clipsPerMonth)}
                  </td>
                  <td className="text-right tabular-nums">{day(c.contractUntil)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <div className="flex min-w-0 flex-col gap-(--adm-section)">
        <section>
          <h3 className="mb-2 text-h3 text-ink">{t("broll")}</h3>
          <ul className="flex flex-col gap-1.5">
            {stock.map(([place, n]) => (
              <li key={place} className="grid grid-cols-[6rem_minmax(0,1fr)_5rem] items-center gap-3">
                <span className="truncate text-small text-ink">{place}</span>
                <span aria-hidden className="relative block h-3 rounded-[4px] bg-adm-chart-track">
                  <span className="absolute inset-y-0 left-0 rounded-[4px] border-[1.5px] border-adm-chart-primary bg-(--adm-chart-fill)" style={{ width: `${(n / top) * 100}%` }} />
                </span>
                <span className="text-right text-small tabular-nums text-ink">{t("brollCount", { count: num(n) })}</span>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h3 className="mb-2 text-h3 text-ink">{t("product")}</h3>
          <p className="text-body text-ink">{t("productLine", { count: num(candidates) })}</p>
          <p className="mt-1 text-small text-muted">{t("productHint", { days: PRODUCT_CANDIDATE.days, photos: PRODUCT_CANDIDATE.minPhotos })}</p>
        </section>
      </div>
    </div>
  );
}

// ── Seitenblatt ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────

export function PieceSheet({ piece, onDeleted }: { piece: ContentPiece; onDeleted: () => void }) {
  const t = useTranslations("admin.marketing.contentPlan");
  const ts = useTranslations("admin.marketing.contentPlan.sheet");
  const actions = useAdminActions();
  const audiences = audiencesWith(useAdminData().audiences);
  const [title, setTitle] = useState(piece.title);
  const [hook, setHook] = useState(piece.hook);
  const [note, setNote] = useState(piece.note);
  const [steps, setSteps] = useState((piece.steps ?? []).join("\n"));
  const [material, setMaterial] = useState(piece.material ?? "");
  const [length, setLength] = useState(piece.length ?? "");
  const [credit, setCredit] = useState(piece.creditHandle ?? "");
  const [cost, setCost] = useState(piece.cost === undefined ? "" : String(piece.cost));
  const [tool, setTool] = useState(piece.tool ?? "");
  const [copied, setCopied] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const patch = (p: Partial<Omit<ContentPiece, "id">>) => actions.updateContentPiece(piece, p, ts("changed"));
  const label = "mb-1.5 block text-small text-(--adm-label)";
  const capsules = <T extends string>(values: readonly T[], value: T | null, onPick: (v: T) => void, text: (v: T) => string, disabled?: (v: T) => boolean) => (
    <div className="flex flex-wrap gap-1.5">
      {values.map((v) => (
        <button key={v} type="button" onClick={() => onPick(v)} disabled={disabled?.(v)} data-on={v === value ? "" : undefined} aria-pressed={v === value} data-tooltip-info={disabled?.(v) ? ts("locked") : undefined} className="adm-cap adm-press disabled:opacity-40">
          {text(v)}
        </button>
      ))}
    </div>
  );
  return (
    <div data-piece-sheet className="admin-scope flex flex-col gap-5 bg-transparent px-6 pb-6">
      <label>
        <span className={label}>{ts("title")}</span>
        <input value={title} onChange={(e) => setTitle(e.target.value)} onBlur={() => title.trim() && title !== piece.title && patch({ title: title.trim() })} className={inputStyles} />
      </label>
      <div>
        <span className={label}>{ts("stage")}</span>
        {capsules(CONTENT_STAGES, piece.stage, (stage) => patch({ stage }), (s) => t(`stages.${s}`), (s) => !stageAllowed(piece, s))}
      </div>
      {piece.source === "host" && (
        <label className="flex items-start gap-3">
          <input
            type="checkbox"
            checked={piece.photoPermission === true}
            onChange={(e) => patch(e.target.checked ? { photoPermission: true } : { photoPermission: false, ...(stageAllowed({ ...piece, photoPermission: false }, piece.stage) ? {} : { stage: PERMISSION_LIMIT }) })}
            className="mt-1 size-4 accent-(--text)"
          />
          <span>
            <span className="block text-body text-ink">{ts("permission")}</span>
            <span className="block text-small text-muted">{ts("permissionHint")}</span>
          </span>
        </label>
      )}
      <div>
        <span className={label}>{ts("format")}</span>
        {capsules(CONTENT_FORMATS, piece.format, (format) => patch({ format }), (f) => t(`formats.${f}`))}
      </div>
      <div>
        <span className={label}>{ts("source")}</span>
        {capsules(CONTENT_SOURCES, piece.source, (source) => patch(source === "host" ? { source } : { source, photoPermission: undefined }), (s) => t(`sources.${s}`))}
      </div>
      <div>
        <span className={label}>{ts("account")}</span>
        {capsules(CONTENT_ACCOUNTS, piece.account ?? "founder", (account) => patch({ account }), (a) => t(`accounts.${a}`))}
      </div>
      {/* A repost: the creator's permission (without it no further than "Material") and whom it's from. */}
      {piece.format === "repost" && (
        <div className="flex flex-col gap-3">
          <label className="flex items-start gap-3">
            <input type="checkbox" checked={piece.repostPermission === true} onChange={(e) => patch(e.target.checked ? { repostPermission: true } : { repostPermission: false, ...(stageAllowed({ ...piece, repostPermission: false }, piece.stage) ? {} : { stage: PERMISSION_LIMIT }) })} className="mt-1 size-4 accent-(--text)" />
            <span>
              <span className="block text-body text-ink">{ts("repostPermission")}</span>
              <span className="block text-small text-muted">{ts("repostHint")}</span>
            </span>
          </label>
          <label>
            <span className={label}>{ts("credit")}</span>
            <input value={credit} onChange={(e) => setCredit(e.target.value)} onBlur={() => credit !== (piece.creditHandle ?? "") && patch({ creditHandle: credit.trim() })} placeholder="@handle" className={inputStyles} />
          </label>
        </div>
      )}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <span className={label}>{ts("audience")}</span>
          <AdminSort label={ts("audience")} options={[{ value: "", label: ts("noAudience") }, ...audiences.map((a) => ({ value: a.id, label: a.name }))]} value={piece.audience ?? ""} onChange={(v) => patch({ audience: v || null })} />
        </div>
        <div>
          <span className={label}>{ts("gridPos")}</span>
          <AdminSort label={ts("gridPos")} options={[{ value: "", label: ts("noGrid") }, ...Array.from({ length: START_GRID_SIZE }, (_, i) => ({ value: String(i + 1), label: String(i + 1) }))]} value={piece.gridPos === null ? "" : String(piece.gridPos)} onChange={(v) => patch({ gridPos: v ? Number(v) : null })} />
        </div>
      </div>
      <label>
        <span className={label}>{ts("hook")}</span>
        <textarea lang="en" rows={2} value={hook} onChange={(e) => setHook(e.target.value)} onBlur={() => hook !== piece.hook && patch({ hook: hook.trim() })} className={cn(inputStyles, "h-auto py-2")} />
      </label>
      {/* Pinned videos: made by me or a freelancer and what it cost; host cards: the tool (Canva). */}
      <div className="grid grid-cols-3 gap-3">
        <div className="col-span-3">
          <span className={label}>{ts("madeBy")}</span>
          {capsules(["self", "freelancer"] as const, piece.madeBy ?? null, (madeBy) => patch({ madeBy }), (m) => ts(`madeByValues.${m}`))}
        </div>
        <label>
          <span className={label}>{ts("cost")}</span>
          <input inputMode="decimal" value={cost} onChange={(e) => setCost(e.target.value)} onBlur={() => { const n = Number(cost.replace(",", ".")); if (cost.trim() === "" ? piece.cost !== undefined : Number.isFinite(n) && n !== piece.cost) patch({ cost: cost.trim() === "" ? undefined : n }); }} className={inputStyles} />
        </label>
        <label className="col-span-2">
          <span className={label}>{ts("tool")}</span>
          <input value={tool} onChange={(e) => setTool(e.target.value)} onBlur={() => tool !== (piece.tool ?? "") && patch({ tool: tool.trim() })} className={inputStyles} />
        </label>
      </div>
      <label>
        <span className={label}>{ts("steps")}</span>
        <textarea lang="en" rows={3} value={steps} onChange={(e) => setSteps(e.target.value)} onBlur={() => patch({ steps: steps.split("\n").map((x) => x.trim()).filter(Boolean) })} className={cn(inputStyles, "h-auto py-2")} />
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label>
          <span className={label}>{ts("material")}</span>
          <input value={material} onChange={(e) => setMaterial(e.target.value)} onBlur={() => material !== (piece.material ?? "") && patch({ material: material.trim() })} className={inputStyles} />
        </label>
        <label>
          <span className={label}>{ts("length")}</span>
          <input value={length} onChange={(e) => setLength(e.target.value)} onBlur={() => length !== (piece.length ?? "") && patch({ length: length.trim() })} className={inputStyles} />
        </label>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label>
          <span className={label}>{ts("date")}</span>
          <input type="date" value={piece.date ?? ""} onChange={(e) => patch({ date: e.target.value || null })} className={inputStyles} />
        </label>
        <label className="flex items-center gap-2 self-end pb-3">
          <input type="checkbox" checked={piece.pinned} onChange={(e) => patch({ pinned: e.target.checked })} className="size-4 accent-(--text)" />
          <span className="text-body text-ink">{ts("pinned")}</span>
        </label>
      </div>
      <div>
        <span className={label}>{ts("platforms")}</span>
        <div className="flex flex-wrap gap-1.5">
          {CONTENT_PLATFORMS.map((pf: ContentPlatform) => {
            const on = piece.platforms.includes(pf);
            return (
              <button key={pf} type="button" aria-pressed={on} data-on={on ? "" : undefined} onClick={() => patch({ platforms: on ? piece.platforms.filter((x) => x !== pf) : [...piece.platforms, pf] })} className="adm-cap adm-press">
                {t(`platforms.${pf}`)}
              </button>
            );
          })}
        </div>
      </div>
      <div>
        <span className={label}>{ts("link")}</span>
        <div className="flex items-center gap-2">
          <input readOnly value={piece.trackingLink} className={cn(inputStyles, "min-w-0 flex-1 text-small")} />
          <AdminButton
            onClick={async () => {
              try {
                await copyText(piece.trackingLink);
                setCopied(true);
                window.setTimeout(() => setCopied(false), 1600);
              } catch {
                setCopied(false);
              }
            }}
          >
            {copied ? ts("copied") : ts("copy")}
          </AdminButton>
        </div>
      </div>
      <label>
        <span className={label}>{ts("note")}</span>
        <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} onBlur={() => note !== piece.note && patch({ note: note.trim() })} className={cn(inputStyles, "h-auto py-2")} />
      </label>
      <div className="flex justify-end">
        {confirmDelete ? (
          <AdminButton
            onClick={() => {
              actions.deleteContentPiece(piece);
              onDeleted();
            }}
          >
            {ts("confirmDelete")}
          </AdminButton>
        ) : (
          <button type="button" onClick={() => setConfirmDelete(true)} className="text-small text-muted hover:text-ink hover:underline">
            {ts("delete")}
          </button>
        )}
      </div>
    </div>
  );
}
