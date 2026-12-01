"use client";

// Admin › Analyse › Zielgruppen (CLAUDE.md "Analyse › Zielgruppen"): our assumptions per target group next to what the data shows. Left the
// bars – per group "Annahme" (the middle of the assumed range, light) and "Echt" (Houses per person per year, strong), both in the page's
// colour, sorted by the real usage; right the table – Gruppe · Rolle · Annahme · Echt · Abweichung · Nutzer · Umsatz, a deviation over 50 % in
// the page's colour; then Kanäle (small grey capsules, three at most, the rest "+n") and Ansprache. A click on a row opens a side sheet with
// every field to edit – only the assumptions, never the real values. Numbers: lib/admin/metrics.ts audienceStats.
import { useTranslations } from "next-intl";
import { useState } from "react";
import { audiencesWith, AUDIENCE_DEVIATION_MARK, type Audience, type AudienceRole } from "@/config/audiences";
import { audienceStats, periodRanges, type AudienceStat } from "@/lib/admin/metrics";
import { useAdminFocus, useAdminPeriod } from "@/lib/admin/period";
import { useAdminData } from "@/lib/admin/store";
import { useAdminActions } from "@/lib/admin/actions";
import { useAdminInputs } from "@/lib/admin/useAdminInputs";
import { dec, num, share } from "@/lib/i18n/adminFormat";
import { Sheet } from "@/components/ui/Sheet";
import { inputStyles } from "@/components/ui/Input";
import { CapsuleGroup } from "@/components/ui/CapsuleGroup";
import { cn } from "@/lib/utils";
import { AdminButton, AdminDialogFooter } from "./AdminButton";

/** The groups with the Admin's edits and their numbers for the chosen period (the year up to its end). */
export function useAudienceStats() {
  const inputs = useAdminInputs();
  const edits = useAdminData().audiences;
  const [period] = useAdminPeriod();
  const focus = useAdminFocus(inputs.today);
  const to = focus ? focus.from : periodRanges(inputs.today, period).current.to;
  return audienceStats(inputs, audiencesWith(edits), { to });
}

const fmt = (n: number | null) => (n === null ? "–" : dec(Math.round(n * 10) / 10));

export function AudiencesView() {
  const t = useTranslations("admin.analysis.audiences");
  const { rows, users } = useAudienceStats();
  const [editing, setEditing] = useState<Audience | null>(null);
  const top = Math.max(1, ...rows.flatMap((r) => [r.assumed, r.real ?? 0]));
  return (
    <div data-audiences className="flex flex-col gap-(--adm-grid-gap)">
      {/* The bars on top, across the width: per group "Annahme" (light) beside "Echt" (strong) – the same colour, the page's. */}
      <section aria-label={t("chart")} className="min-w-0">
        <div className="mb-3 flex items-center gap-4 text-small text-(--adm-label)">
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden className="h-2.5 w-4 rounded-[3px] border-[1.5px] border-adm-chart-primary/40 bg-(--adm-chart-fill)" />
            {t("assumed")}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden className="h-2.5 w-4 rounded-[3px] border-[1.5px] border-adm-chart-primary bg-adm-chart-primary" />
            {t("real")}
          </span>
        </div>
        <ul className="grid grid-flow-col auto-cols-fr gap-2">
          {rows.map((r) => (
            <li key={r.audience.id} className="flex min-w-0 flex-col items-center gap-1.5" data-tooltip-info={t("barTip", { name: r.audience.name, assumed: fmt(r.assumed), real: fmt(r.real) })}>
              <span aria-hidden className="flex h-28 items-end gap-[3px]">
                <span className="block w-3 rounded-t-[4px] border-[1.5px] border-b-0 border-adm-chart-primary/40 bg-(--adm-chart-fill)" style={{ height: `${(r.assumed / top) * 100}%` }} />
                <span className="block w-3 rounded-t-[4px] border-[1.5px] border-b-0 border-adm-chart-primary bg-adm-chart-primary" style={{ height: `${((r.real ?? 0) / top) * 100}%` }} />
              </span>
              <span lang="de" className="line-clamp-2 w-full hyphens-auto text-center text-small text-muted">{r.audience.name}</span>
            </li>
          ))}
        </ul>
      </section>
      <div className="min-w-0 overflow-x-auto">
        <table className="w-full min-w-[1100px] table-fixed text-left text-body">
          <colgroup>
            <col className="w-44" />
            <col className="w-20" />
            <col className="w-20" />
            <col className="w-16" />
            <col className="w-24" />
            <col className="w-18" />
            <col className="w-18" />
            <col className="w-[22rem]" />
            <col />
          </colgroup>
          <thead className="text-small text-(--adm-label)">
            <tr className="h-10 border-b border-ink/8">
              <th className="pr-3 font-medium">{t("col.group")}</th>
              <th className="px-3 font-medium">{t("col.role")}</th>
              <th className="px-3 text-right font-medium">{t("col.assumed")}</th>
              <th className="px-3 text-right font-medium">
                <span data-tooltip-info={t("realTip")}>{t("col.real")}</span>
              </th>
              <th className="px-3 text-right font-medium">{t("col.deviation")}</th>
              <th className="px-3 text-right font-medium">
                <span data-tooltip-info={t("usersTip", { count: num(users) })}>{t("col.users")}</span>
              </th>
              <th className="px-3 text-right font-medium">
                <span data-tooltip-info={t("revenueTip")}>{t("col.revenue")}</span>
              </th>
              <th className="px-3 font-medium">{t("col.channels")}</th>
              <th className="pl-3 font-medium">{t("col.pitch")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <Row key={r.audience.id} row={r} onEdit={() => setEditing(r.audience)} />
            ))}
          </tbody>
        </table>
      </div>
      <Sheet variant="panel" open={editing !== null} onClose={() => setEditing(null)} title={editing ? t("editTitle", { name: editing.name }) : t("edit")}>
        {editing && <EditAudience key={editing.id} audience={editing} onDone={() => setEditing(null)} />}
      </Sheet>
    </div>
  );
}

function Row({ row, onEdit }: { row: AudienceStat; onEdit: () => void }) {
  const t = useTranslations("admin.analysis.audiences");
  const marked = row.deviation !== null && Math.abs(row.deviation) > AUDIENCE_DEVIATION_MARK;
  const cell = "h-(--adm-row-h) whitespace-nowrap px-3 text-right tabular-nums";
  const channels = row.audience.channels;
  const deviation = row.deviation === null ? "–" : `${row.deviation > 0 ? "+" : row.deviation < 0 ? "−" : "±"}${share(Math.abs(row.deviation))}`;
  return (
    // The whole row opens the side sheet (the name is the button for keyboard and screen readers).
    <tr onClick={onEdit} className="adm-press cursor-pointer border-b border-ink/8 transition-colors duration-150 hover:bg-(--adm-block-hover)">
      <td className="h-(--adm-row-h) pr-3">
        <button type="button" onClick={(e) => (e.stopPropagation(), onEdit())} aria-label={`${row.audience.name} – ${t("edit")}`} className="block max-w-full truncate text-left font-semibold text-ink">
          {row.audience.name}
        </button>
      </td>
      <td className="h-(--adm-row-h) whitespace-nowrap px-3 text-muted">{t(`role.${row.audience.role}`)}</td>
      <td className={cell}>{t("range", { min: num(row.audience.usage.min), max: num(row.audience.usage.max) })}</td>
      <td className={cn(cell, "text-ink")}>{fmt(row.real)}</td>
      <td className={cn(cell, marked ? "font-semibold text-(--adm-page-color)" : "text-muted")} data-tooltip-info={t("deviationTip", { assumed: fmt(row.assumed) })}>
        {deviation}
      </td>
      <td className={cell}>{row.users ? share(row.userShare) : t("noUsers")}</td>
      <td className={cell}>{row.users ? share(row.revenueShare) : t("noUsers")}</td>
      {/* Channels: small grey capsules, three at most, the rest "+n" (all of them in the tooltip). */}
      <td className="h-(--adm-row-h) overflow-hidden px-3">
        <span className="flex flex-nowrap items-center gap-1" data-tooltip-info={channels.length > 3 ? channels.join(" · ") : undefined}>
          {channels.slice(0, 3).map((c) => (
            <span key={c} className="min-w-0 max-w-[7rem] truncate rounded-full bg-ink/6 px-2 py-0.5 text-small text-muted">
              {c}
            </span>
          ))}
          {channels.length > 3 && <span className="shrink-0 rounded-full bg-ink/6 px-2 py-0.5 text-small text-muted">{t("more", { count: channels.length - 3 })}</span>}
        </span>
      </td>
      <td className="h-(--adm-row-h) pl-3">
        <span className="block truncate text-small text-muted" data-tooltip-info={row.audience.pitch || undefined}>
          {row.audience.pitch || "–"}
        </span>
      </td>
    </tr>
  );
}

/** The assumptions of one group – never the real values. */
function EditAudience({ audience, onDone }: { audience: Audience; onDone: () => void }) {
  const t = useTranslations("admin.analysis.audiences");
  const actions = useAdminActions();
  const [name, setName] = useState(audience.name);
  const [role, setRole] = useState<AudienceRole>(audience.role);
  const [min, setMin] = useState(String(audience.usage.min));
  const [max, setMax] = useState(String(audience.usage.max));
  const [duration, setDuration] = useState(audience.duration);
  const [value, setValue] = useState<"1" | "2" | "3">(String(audience.value) as "1" | "2" | "3");
  const [note, setNote] = useState(audience.note);
  const [channels, setChannels] = useState(audience.channels.join("\n"));
  const [pitch, setPitch] = useState(audience.pitch);
  const lo = Number(min.replace(",", "."));
  const hi = Number(max.replace(",", "."));
  const valid = name.trim() !== "" && Number.isFinite(lo) && Number.isFinite(hi) && lo >= 0 && hi >= lo;
  const label = "mb-1.5 block text-small text-(--adm-label)";
  return (
    <div className="admin-scope flex flex-col gap-4 bg-transparent px-6 pb-6">
      <label>
        <span className={label}>{t("name")}</span>
        <input value={name} onChange={(e) => setName(e.target.value)} className={inputStyles} />
      </label>
      <div>
        <span className={label}>{t("roleLabel")}</span>
        <CapsuleGroup<AudienceRole> size="sm" label={t("roleLabel")} value={role} onChange={setRole} options={(["guest", "host", "both"] as const).map((v) => ({ value: v, content: t(`role.${v}`) }))} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label>
          <span className={label}>{t("usageMin")}</span>
          <input inputMode="decimal" value={min} onChange={(e) => setMin(e.target.value)} className={inputStyles} />
        </label>
        <label>
          <span className={label}>{t("usageMax")}</span>
          <input inputMode="decimal" value={max} onChange={(e) => setMax(e.target.value)} className={inputStyles} />
        </label>
      </div>
      <label>
        <span className={label}>{t("duration")}</span>
        <input value={duration} onChange={(e) => setDuration(e.target.value)} className={inputStyles} />
      </label>
      <div>
        <span className={label}>{t("value")}</span>
        <CapsuleGroup<"1" | "2" | "3"> size="sm" label={t("value")} value={value} onChange={setValue} options={(["1", "2", "3"] as const).map((v) => ({ value: v, content: v }))} />
      </div>
      <label>
        <span className={label}>{t("channelsLabel")}</span>
        <textarea rows={4} value={channels} onChange={(e) => setChannels(e.target.value)} className={cn(inputStyles, "h-auto py-2")} />
        <span className="mt-1 block text-small text-muted">{t("channelsHint")}</span>
      </label>
      <label>
        <span className={label}>{t("pitchLabel")}</span>
        <textarea rows={2} lang="en" value={pitch} onChange={(e) => setPitch(e.target.value)} className={cn(inputStyles, "h-auto py-2")} />
        <span className="mt-1 block text-small text-muted">{t("pitchHint")}</span>
      </label>
      <label>
        <span className={label}>{t("note")}</span>
        <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} className={cn(inputStyles, "h-auto py-2")} />
      </label>
      <p className="text-small text-muted">{t("realHint")}</p>
      <AdminDialogFooter onCancel={onDone}>
        <AdminButton
          variant="primary"
          disabled={!valid}
          onClick={() => {
            actions.setAudience(audience.id, name.trim(), { name: name.trim(), role, usage: { min: lo, max: hi }, duration: duration.trim(), value: Number(value) as 1 | 2 | 3, note: note.trim(), channels: channels.split("\n").map((c) => c.trim()).filter(Boolean), pitch: pitch.trim() });
            onDone();
          }}
        >
          {t("save")}
        </AdminButton>
      </AdminDialogFooter>
    </div>
  );
}
