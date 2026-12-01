"use client";

// Admin › Vision › Pyramide (CLAUDE.md "Vision › Pyramide"): an interactive graphic – six stacked blocks, centred, narrower towards the top
// (100 / 82 / 68 / 56 / 44 / 32 %), the foundation filled in the page's colour, the others neutral; a click chooses a level (the foundation by
// default, or ?focus=). Beside it (below on narrow screens) the card "Definition" of the chosen level – Was · Wer · Dauer · Host · Rolle ·
// Status · Kennzahl (with today's value) · Beispiele · Anteil Houses (a small bar); "Bearbeiten" opens a side sheet with every field.
import { useState } from "react";
import { LIFESTYLE_OF_THEME, PYRAMID, PYRAMID_FIELDS, PYRAMID_LABELS as L, PYRAMID_STATUSES, PYRAMID_WIDTHS, type PyramidField, type PyramidLevel, type PyramidLevelId } from "@/config/admin/pyramid";
import { useAdminActions } from "@/lib/admin/actions";
import { calculatorRealValues, pyramidShares, type AdminInputs } from "@/lib/admin/metrics";
import { dec, num, share } from "@/lib/i18n/adminFormat";
import { onlineHouses } from "@/lib/launchCockpit";
import type { Stay } from "@/lib/types";
import { inputStyles } from "@/components/ui/Input";
import { Sheet } from "@/components/ui/Sheet";
import { cn } from "@/lib/utils";
import { AdminButton } from "../AdminButton";

type Inputs = Pick<AdminInputs, "stays" | "admin" | "history" | "today" | "payments">;
export type PyramidState = PyramidLevel & { share: number | null; value: string };

const fill = (text: string, values: Record<string, string>) => text.replace(/\{(\w+)\}/g, (_, k: string) => values[k] ?? "");
const nights = (s: Stay) => Math.round((Date.parse(s.endDate) - Date.parse(s.startDate)) / 86_400_000);
const isFull = (s: Stay) => s.spotsTotal > 0 && s.spotsFilled >= s.spotsTotal;
const isReal = (s: Stay) => !s.isExample && (s.status === "published" || s.status === "booked" || s.status === "completed");

/** Each level's measure with today's value (words), from the data. */
function valueOf(id: PyramidLevelId, inputs: Inputs, shares: Record<PyramidLevelId, number | null>): string {
  const real = inputs.stays.filter(isReal);
  switch (id) {
    case "foundation": {
      const r = calculatorRealValues(inputs);
      return fill(L.values.foundation, { full: r.fullLastMonth === null ? L.none : num(r.fullLastMonth), fill: share(r.fillRate) });
    }
    case "lifestyles": {
      const by = new Map<string, Stay[]>();
      for (const s of real) {
        const l = LIFESTYLE_OF_THEME[s.vibe];
        if (l) by.set(l, [...(by.get(l) ?? []), s]);
      }
      const rates = [...by].map(([l, list]) => ({ l, rate: list.filter(isFull).length / list.length }));
      if (!rates.length) return L.none;
      const all = [...by.values()].flat();
      const best = rates.toSorted((a, b) => b.rate - a.rate)[0];
      return fill(L.values.lifestyles, { avg: share(all.filter(isFull).length / all.length), best: `${best.l} ${share(best.rate)}` });
    }
    case "hosted": {
      const hosted = real.filter((s) => (s.hostFeePerPerson ?? 0) > 0);
      return hosted.length ? fill(L.values.hosted, { guests: dec(Math.round((hosted.reduce((n, s) => n + Math.max(0, s.spotsFilled - 1), 0) / hosted.length) * 10) / 10) }) : L.none;
    }
    case "formats": {
      // Short Trips: at most 5 nights (the length filter), per hub (its city).
      const short = onlineHouses(inputs.stays, inputs.today).filter((s) => nights(s) <= 5);
      return fill(L.values.formats, { count: num(short.length), hubs: num(new Set(short.map((s) => s.city)).size) });
    }
    case "groups":
      return fill(L.values.groups, { share: shares.foundation === null ? L.none : share(1 - shares.foundation) });
    case "places":
      return L.values.places;
  }
}

/** The levels with their edits (AdminData.pyramid), their share of Houses and their measure's value. */
export function pyramidOf(inputs: Inputs): PyramidState[] {
  const shares = pyramidShares(inputs.stays, LIFESTYLE_OF_THEME);
  return PYRAMID.map((l) => ({ ...l, ...inputs.admin.pyramid?.[l.id], share: shares[l.id], value: valueOf(l.id, inputs, shares) }));
}

export function PyramidView({ inputs, focus }: { inputs: Inputs; focus?: string | null }) {
  const levels = pyramidOf(inputs);
  const [chosen, setChosen] = useState<PyramidLevelId>(PYRAMID.some((l) => l.id === focus) ? (focus as PyramidLevelId) : "foundation");
  const [editing, setEditing] = useState(false);
  const level = levels.find((l) => l.id === chosen) ?? levels[0];
  return (
    <section data-vision-pyramid aria-label={L.title} className="flex flex-col gap-4">
      <div className="grid items-start gap-(--adm-section) split:grid-cols-[minmax(0,1fr)_26rem]">
        <div className="flex flex-col gap-4">
          <ol className="flex flex-col-reverse gap-1.5" aria-label={L.title}>
            {levels.map((l, i) => {
              const on = l.id === chosen;
              const base = l.id === "foundation";
              return (
                <li key={l.id} className="flex justify-center">
                  <button
                    type="button"
                    data-level={l.id}
                    aria-pressed={on}
                    onClick={() => setChosen(l.id)}
                    style={{ width: `${PYRAMID_WIDTHS[i]}%` }}
                    className={cn(
                      "adm-press flex min-h-14 flex-col items-center justify-center rounded-lg border-2 px-3 py-2 text-center transition-colors",
                      base ? "bg-(--adm-page-fill) text-(--adm-on-page-fill) hover:brightness-95" : "bg-(--adm-block) text-ink hover:bg-(--adm-block-hover)",
                      on ? "border-(--adm-page-color)" : "border-transparent",
                    )}
                  >
                    <span className="truncate text-body font-semibold">
                      {l.no} · {l.name}
                    </span>
                    <span className={cn("truncate text-small", base ? "" : "text-muted")}>{l.subtitle}</span>
                  </button>
                </li>
              );
            })}
          </ol>
          <div className="flex flex-col gap-1">
            <p className="text-body text-muted">{L.hint}</p>
            <p className="text-body text-muted">{L.hint2}</p>
          </div>
        </div>
        <Definition level={level} onEdit={() => setEditing(true)} />
      </div>
      <Sheet variant="panel" open={editing} onClose={() => setEditing(false)} title={`${level.no} · ${level.name}`}>
        {editing && <LevelSheet key={level.id} level={level} />}
      </Sheet>
    </section>
  );
}

function Definition({ level, onEdit }: { level: PyramidState; onEdit: () => void }) {
  const row = (label: string, value: React.ReactNode) => (
    <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-3 border-t border-ink/8 py-2 first:border-t-0">
      <dt className="text-small text-(--adm-label)">{label}</dt>
      <dd className="text-body text-ink">{value}</dd>
    </div>
  );
  return (
    <section data-pyramid-definition aria-label={L.definition} className="flex flex-col gap-3 rounded-xl bg-(--adm-block) p-5">
      <div className="flex items-baseline justify-between gap-3">
        <div className="min-w-0">
          <p className="text-small text-(--adm-label)">{L.definition}</p>
          <p className="text-h3 text-ink">
            {level.no} · {level.name} <span className="text-muted">({level.subtitle})</span>
          </p>
        </div>
        <AdminButton onClick={onEdit}>{L.edit}</AdminButton>
      </div>
      <dl>
        {row(L.rows.what, level.what)}
        {row(L.rows.who, level.who)}
        {row(L.rows.duration, level.duration)}
        {row(L.rows.host, level.host)}
        {row(L.rows.role, level.role)}
        {row(L.rows.status, `${L.status[level.status]}${level.statusNote ? ` · ${level.statusNote}` : ""}`)}
        {row(
          L.rows.metric,
          <>
            {level.metric}
            <span className="block text-small text-muted">{level.value}</span>
          </>,
        )}
        {row(L.rows.examples, level.examples)}
        {row(
          L.rows.share,
          <span className="flex items-center gap-3">
            <span aria-hidden className="relative block h-2.5 flex-1 rounded-[4px] bg-adm-chart-track">
              <span className="absolute inset-y-0 left-0 rounded-[4px] border-[1.5px] border-adm-chart-primary bg-(--adm-chart-fill)" style={{ width: `${(level.share ?? 0) * 100}%` }} />
            </span>
            <span className="text-small tabular-nums">{share(level.share)}</span>
          </span>,
        )}
      </dl>
    </section>
  );
}

function LevelSheet({ level }: { level: PyramidState }) {
  const actions = useAdminActions();
  const [draft, setDraft] = useState<Record<PyramidField, string>>(Object.fromEntries(PYRAMID_FIELDS.map((f) => [f, level[f]])) as Record<PyramidField, string>);
  const label = "mb-1.5 block text-small text-(--adm-label)";
  const save = (key: PyramidField) => {
    const v = draft[key].trim();
    if (v !== level[key] && (v || key === "statusNote")) actions.patchPyramid(level.id, level.name, { [key]: v });
  };
  const long: readonly PyramidField[] = ["what", "role", "examples"];
  return (
    <div data-pyramid-sheet className="admin-scope flex flex-col gap-5 bg-transparent px-6 pb-6">
      {PYRAMID_FIELDS.filter((f) => f !== "statusNote").map((f) => (
        <label key={f}>
          <span className={label}>{L.fields[f]}</span>
          {long.includes(f) ? (
            <textarea rows={2} value={draft[f]} onChange={(e) => setDraft({ ...draft, [f]: e.target.value })} onBlur={() => save(f)} className={cn(inputStyles, "h-auto py-2")} />
          ) : (
            <input value={draft[f]} onChange={(e) => setDraft({ ...draft, [f]: e.target.value })} onBlur={() => save(f)} className={inputStyles} />
          )}
        </label>
      ))}
      <div>
        <span className={label}>{L.fields.status}</span>
        <div className="flex flex-wrap gap-1.5">
          {PYRAMID_STATUSES.map((st) => (
            <button key={st} type="button" aria-pressed={level.status === st} data-on={level.status === st ? "" : undefined} onClick={() => actions.patchPyramid(level.id, level.name, { status: st })} className="adm-cap adm-press">
              {L.status[st]}
            </button>
          ))}
        </div>
      </div>
      <label>
        <span className={label}>{L.fields.statusNote}</span>
        <input value={draft.statusNote} onChange={(e) => setDraft({ ...draft, statusNote: e.target.value })} onBlur={() => save("statusNote")} className={inputStyles} />
      </label>
    </div>
  );
}
