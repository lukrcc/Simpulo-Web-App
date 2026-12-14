"use client";

// Admin › Explore-Kuration (CLAUDE.md "Explore-Kuration"): what shows where on Explore. The Spotlight – the pinned Houses in their order (drag
// to sort, ✕ to remove, add by search, at most 12) – and the rows – drag to sort; per row title, rule, sort, how many and visible; a preview of
// its first 4 cards. Mock state in this browser (lib/admin/exploreCurationStore.ts), read after the mount; Explore reads the same.
import { GripVertical, Plus, RotateCcw, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Img } from "@/components/ui/Img";
import { Input } from "@/components/ui/Input";
import { Switch } from "@/components/ui/Switch";
import { usePlatformPhase } from "@/config/platform";
import { resetExploreCuration, saveExploreCuration, useExploreCuration } from "@/lib/admin/exploreCurationStore";
import { buildRow, CURATION_THEMES, ROW_RULE_TYPES, ROW_SORTS, SPOTLIGHT_PIN_MAX, type CuratedRow, type ExploreCuration, type RowKind, type RowRule, type RowRuleType } from "@/lib/data/exploreCuration";
import { getVisibleHouses } from "@/lib/data/visibleHouses";
import { useStore } from "@/lib/store";
import type { Stay } from "@/lib/types";
import { housePhotos } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { AdminButton } from "./AdminButton";
import { AdminShell } from "./AdminShell";

const CARD = "adm-tile flex min-w-0 flex-col gap-3 rounded-2xl p-4";
const KINDS: readonly RowKind[] = ["real", "suggested", "mixed"];

/** Move `from` to `to` in a list. */
function moved<T>(list: readonly T[], from: number, to: number): T[] {
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

function Caps<T extends string>({ label, value, options, onChange, multi }: { label: string; value: T | readonly T[]; options: readonly { value: T; label: string }[]; onChange: (v: T) => void; multi?: boolean }) {
  const on = (v: T) => (multi ? (value as readonly T[]).includes(v) : value === v);
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={on(o.value)} onClick={() => onChange(o.value)} className="adm-cap" data-on={on(o.value) || undefined}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Thumb({ stay }: { stay: Stay }) {
  const src = housePhotos(stay)[0];
  return src ? <Img src={src} alt="" width={64} height={80} className="size-full object-cover" /> : <span className="block size-full bg-(--fill)" />;
}

export function AdminExploreCuration() {
  const t = useTranslations("admin.curation");
  const store = useStore();
  const phase = usePlatformPhase();
  const curation = useExploreCuration();
  const stays = useMemo(() => getVisibleHouses(store.stays, phase).filter((s) => s.status === "published" || s.status === "booked"), [store.stays, phase]);
  const byId = useMemo(() => new Map(stays.map((s) => [s.id, s])), [stays]);
  const set = (next: Partial<ExploreCuration>) => saveExploreCuration({ ...curation, ...next });
  const setRow = (id: string, patch: Partial<CuratedRow>) => set({ rows: curation.rows.map((r) => (r.id === id ? { ...r, ...patch } : r)) });
  const [drag, setDrag] = useState<{ list: "spot" | "rows"; index: number } | null>(null);
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const matches = q ? stays.filter((s) => !curation.spotlight.includes(s.id) && `${s.title} ${s.location?.city ?? s.city ?? ""} ${s.id}`.toLowerCase().includes(q)).slice(0, 8) : [];
  const full = curation.spotlight.length >= SPOTLIGHT_PIN_MAX;

  const where = (s: Stay) => [s.location?.city || s.city, s.startDate ? s.startDate.slice(0, 7) : null].filter(Boolean).join(" · ");

  return (
    <AdminShell title={t("title")}>
      <div data-explore-curation className="flex flex-col gap-(--adm-section)">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-small text-muted">
            {t("hint")}{" "}
            <Link href="/admin/marketing?topic=exploreSystem" className="text-ink underline-offset-4 hover:underline">
              {t("systemLink")}
            </Link>
          </p>
          <AdminButton variant="secondary" onClick={resetExploreCuration}>
            <RotateCcw aria-hidden className="size-4" />
            {t("reset")}
          </AdminButton>
        </div>

        {/* Spotlight */}
        <section aria-labelledby="curation-spotlight" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-baseline gap-3">
            <h2 id="curation-spotlight" className="adm-page-title text-body-lg font-semibold">
              {t("spotlight")}
            </h2>
            <span className="text-small text-muted">{t("spotlightCount", { count: curation.spotlight.length, max: SPOTLIGHT_PIN_MAX })}</span>
          </div>
          <ol className="grid gap-(--adm-grid-gap) sm:grid-cols-2 lg:grid-cols-3 split:grid-cols-4">
            {curation.spotlight.map((id, i) => {
              const s = byId.get(id);
              return (
                <li
                  key={id}
                  draggable
                  onDragStart={() => setDrag({ list: "spot", index: i })}
                  onDragOver={(e) => drag?.list === "spot" && e.preventDefault()}
                  onDrop={() => drag?.list === "spot" && (set({ spotlight: moved(curation.spotlight, drag.index, i) }), setDrag(null))}
                  className={cn(CARD, "flex-row items-center gap-3 p-3")}
                >
                  <GripVertical aria-hidden className="size-4 shrink-0 cursor-grab text-muted" />
                  <span className="text-small tabular-nums text-muted">{i + 1}</span>
                  <span className="h-12 w-10 shrink-0 overflow-hidden rounded-md">{s ? <Thumb stay={s} /> : <span className="block size-full bg-(--fill)" />}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-small font-semibold text-ink">{s?.title ?? id}</span>
                    <span className="block truncate text-small text-muted">{s ? `${s.isExample ? t("suggested") : t("real")} · ${where(s)}` : t("notVisible")}</span>
                  </span>
                  <button type="button" aria-label={t("remove")} data-tooltip={t("remove")} onClick={() => set({ spotlight: curation.spotlight.filter((x) => x !== id) })} className="grid size-8 shrink-0 place-items-center rounded-full text-muted hover:text-ink">
                    <X aria-hidden className="size-4" />
                  </button>
                </li>
              );
            })}
          </ol>
          <div className="relative max-w-[480px]">
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={full ? t("spotlightFull") : t("searchPlaceholder")} disabled={full} aria-label={t("searchPlaceholder")} />
            {matches.length > 0 && !full && (
              <ul className="mt-2 flex flex-col gap-1">
                {matches.map((s) => (
                  <li key={s.id}>
                    <button
                      type="button"
                      onClick={() => {
                        set({ spotlight: [...curation.spotlight, s.id].slice(0, SPOTLIGHT_PIN_MAX) });
                        setQuery("");
                      }}
                      className="flex w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left hover:bg-(--fill)"
                    >
                      <Plus aria-hidden className="size-4 shrink-0 text-muted" />
                      <span className="min-w-0 flex-1 truncate text-small text-ink">{s.title}</span>
                      <span className="shrink-0 text-small text-muted">{s.isExample ? t("suggested") : t("real")}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* Rows */}
        <section aria-labelledby="curation-rows" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="curation-rows" className="adm-page-title text-body-lg font-semibold">
              {t("rows")}
            </h2>
            <AdminButton
              onClick={() => set({ rows: [...curation.rows, { id: `row-${Date.now().toString(36)}`, title: t("newRowTitle"), rule: { type: "kind", kind: "mixed" }, visible: false, max: 12, sort: "soonest" }] })}
            >
              <Plus aria-hidden className="size-4" />
              {t("addRow")}
            </AdminButton>
          </div>
          <ol className="flex flex-col gap-(--adm-grid-gap)">
            {curation.rows.map((row, i) => (
              <li
                key={row.id}
                onDragOver={(e) => drag?.list === "rows" && e.preventDefault()}
                onDrop={() => drag?.list === "rows" && (set({ rows: moved(curation.rows, drag.index, i) }), setDrag(null))}
                className={cn(CARD, !row.visible && "opacity-70")}
              >
                <div className="flex flex-wrap items-center gap-3">
                  <span draggable onDragStart={() => setDrag({ list: "rows", index: i })} aria-hidden className="cursor-grab text-muted">
                    <GripVertical className="size-4" />
                  </span>
                  <Input value={row.title} onChange={(e) => setRow(row.id, { title: e.target.value })} aria-label={t("rowTitle")} className="min-w-0 flex-1" />
                  <span className="flex items-center gap-2 text-small text-muted">
                    {t("visible")}
                    <Switch on={row.visible} label={t("visible")} onChange={(on) => setRow(row.id, { visible: on })} />
                  </span>
                  <button type="button" aria-label={t("removeRow")} data-tooltip={t("removeRow")} onClick={() => set({ rows: curation.rows.filter((r) => r.id !== row.id) })} className="grid size-8 place-items-center rounded-full text-muted hover:text-ink">
                    <Trash2 aria-hidden className="size-4" />
                  </button>
                </div>
                <div className="grid gap-3 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
                  <div className="flex flex-col gap-3">
                    <div className="flex flex-col gap-1.5">
                      <span className="text-small text-muted">{t("rule")}</span>
                      <Caps label={t("rule")} value={row.rule.type} options={ROW_RULE_TYPES.map((v) => ({ value: v, label: t(`ruleTypes.${v}`) }))} onChange={(type) => setRow(row.id, { rule: startRule(type) })} />
                      <RuleEditor rule={row.rule} onChange={(rule) => setRow(row.id, { rule })} />
                    </div>
                    <div className="flex flex-wrap items-end gap-4">
                      <div className="flex flex-col gap-1.5">
                        <span className="text-small text-muted">{t("sort")}</span>
                        <Caps label={t("sort")} value={row.sort} options={ROW_SORTS.map((v) => ({ value: v, label: t(`sorts.${v}`) }))} onChange={(sort) => setRow(row.id, { sort })} />
                      </div>
                      <label className="flex flex-col gap-1.5">
                        <span className="text-small text-muted">{t("max")}</span>
                        <Input type="number" inputMode="numeric" min={1} max={24} value={row.max} onChange={(e) => setRow(row.id, { max: Math.min(24, Math.max(1, Math.round(Number(e.target.value) || 1))) })} className="w-24" />
                      </label>
                    </div>
                  </div>
                  <Preview stays={buildRow(row, stays, null).slice(0, 4)} empty={t("previewEmpty")} label={t("preview")} />
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </AdminShell>
  );
}

function startRule(type: RowRuleType): RowRule {
  if (type === "theme") return { type, themes: ["surf"] };
  if (type === "city") return { type, city: "Bangkok" };
  if (type === "month") return { type, month: "2027-03" };
  if (type === "kind") return { type, kind: "mixed" };
  return { type, ids: [] };
}

function RuleEditor({ rule, onChange }: { rule: RowRule; onChange: (r: RowRule) => void }) {
  const t = useTranslations("admin.curation");
  if (rule.type === "theme")
    return (
      <Caps
        multi
        label={t("ruleTypes.theme")}
        value={rule.themes}
        options={CURATION_THEMES.map((v) => ({ value: v, label: t(`themes.${v}`) }))}
        onChange={(v) => {
          const themes = rule.themes.includes(v) ? rule.themes.filter((x) => x !== v) : [...rule.themes, v];
          onChange({ type: "theme", themes: themes.length ? themes : [v] });
        }}
      />
    );
  if (rule.type === "city") return <Input value={rule.city} onChange={(e) => onChange({ type: "city", city: e.target.value })} aria-label={t("ruleTypes.city")} placeholder={t("cityPlaceholder")} className="max-w-[280px]" />;
  if (rule.type === "month") return <Input type="month" value={rule.month} onChange={(e) => onChange({ type: "month", month: e.target.value })} aria-label={t("ruleTypes.month")} className="max-w-[220px]" />;
  if (rule.type === "kind") return <Caps label={t("ruleTypes.kind")} value={rule.kind} options={KINDS.map((v) => ({ value: v, label: t(`kinds.${v}`) }))} onChange={(kind) => onChange({ type: "kind", kind })} />;
  return (
    <Input
      value={rule.ids.join(", ")}
      onChange={(e) => onChange({ type: "manual", ids: e.target.value.split(",").map((x) => x.trim()).filter(Boolean) })}
      aria-label={t("ruleTypes.manual")}
      placeholder={t("idsPlaceholder")}
    />
  );
}

function Preview({ stays, empty, label }: { stays: Stay[]; empty: string; label: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-small text-muted">{label}</span>
      {stays.length === 0 ? (
        <p className="text-small text-muted">{empty}</p>
      ) : (
        <ul className="grid grid-cols-4 gap-2">
          {stays.map((s) => (
            <li key={s.id} className="min-w-0">
              <span className="block aspect-4/5 overflow-hidden rounded-lg">
                <Thumb stay={s} />
              </span>
              <span className="mt-1 block truncate text-small text-ink">{s.title}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
