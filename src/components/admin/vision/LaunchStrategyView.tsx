// Admin › Vision › Launch-Strategie (?topic=launchplan, CLAUDE.md "Vision › Launch-Strategie"): display only. The principle, the eight weeks
// as a timeline with goals, the three growth loops, the wall against going around Simpulo, the Founding Hosts placeholder and the Ist
// numbers (mock) against the last goal – calm, cards and arrows, the page colour only on the timeline and the bars.
// Words from config/admin/launchStrategy.ts.
import { ArrowRight, Repeat } from "lucide-react";
import { launchGoalOf as goalOf, launchStrategy as ls, type LaunchStrategyKey } from "@/config/admin/launchStrategy";
import { num } from "@/lib/i18n/adminFormat";
import { launchStrategyNumbers } from "@/lib/mock-launchStrategy";

const H = "mb-3 text-small font-semibold uppercase tracking-wide text-(--adm-label)";
const CARD = "rounded-xl border border-ink/10 px-3 py-2.5";
const ACCENT = "rounded-xl border border-(--adm-page-color)/40 bg-(--adm-page-color)/8 px-3 py-2.5";

export function LaunchStrategyView() {
  const ist = launchStrategyNumbers();
  return (
    <div data-launch-strategy className="flex max-w-[1100px] flex-col gap-(--adm-section)">
      <p className="text-adm-motto text-ink">{ls.leitfrage}</p>

      {/* 6) Ist numbers (mock) against the goal. */}
      <section aria-label="Ist-Zahlen">
        <h3 className={H}>Stand</h3>
        <ul className="grid grid-cols-2 gap-2 md:grid-cols-4">
          {(Object.keys(ls.ist) as LaunchStrategyKey[]).map((k) => {
            const goal = goalOf(k);
            return (
              <li key={k} className={`${CARD} flex flex-col gap-1.5`}>
                <span className="text-small text-muted">{ls.ist[k]}</span>
                <span className="text-h3 tabular-nums text-ink">
                  {num(ist[k])} <span className="text-small font-normal text-muted">/ {num(goal)}</span>
                </span>
                <span className="h-1.5 overflow-hidden rounded-full bg-(--adm-chart-track)">
                  <span className="block h-full rounded-full bg-(--adm-page-color)" style={{ width: `${goal > 0 ? Math.min(100, (ist[k] / goal) * 100) : 0}%` }} />
                </span>
              </li>
            );
          })}
        </ul>
        <p className="mt-2 text-small text-muted">{ls.istHinweis}</p>
      </section>

      {/* 1) Principle: density through hosts and a time window, not one place. */}
      <section aria-label={ls.prinzip.titel}>
        <h3 className={H}>Prinzip</h3>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-body font-semibold text-ink">{ls.prinzip.titel}:</span>
          <span className={`${CARD} text-body text-muted line-through`}>{ls.prinzip.statt}</span>
          <ArrowRight aria-hidden className="size-4 text-muted" />
          {ls.prinzip.sondern.map((s) => (
            <span key={s} className={`${ACCENT} text-body text-ink`}>
              {s}
            </span>
          ))}
        </div>
        <p className="mt-2 text-small text-muted">{ls.prinzip.basis}</p>
      </section>

      {/* 2) The eight weeks. */}
      <section aria-label="8 Wochen Akquise">
        <h3 className={H}>8 Wochen Akquise</h3>
        <ol className="flex flex-col gap-2 split:flex-row split:items-stretch">
          {ls.wochen.map((w, i) => (
            <li key={w.wochen} className="flex items-center gap-2 split:flex-1">
              <div className={`${ACCENT} flex min-w-0 flex-1 flex-col gap-1.5 split:h-full`}>
                <span className="text-small font-semibold tabular-nums text-(--adm-page-color)">{w.wochen}</span>
                <span className="text-body font-semibold text-ink">{w.titel}</span>
                <span className="text-small text-muted">{w.schritte.join(" · ")}</span>
                <span className="mt-auto flex flex-wrap gap-1.5 pt-1">
                  {w.ziele.map((z) => (
                    <span key={z.key} className="rounded-full bg-ink/6 px-2.5 py-0.5 text-small font-semibold text-ink">
                      → {num(z.wert)} {ls.ist[z.key]}
                    </span>
                  ))}
                </span>
              </div>
              {i < ls.wochen.length - 1 && <ArrowRight aria-hidden className="hidden size-4 shrink-0 text-muted split:block" />}
            </li>
          ))}
        </ol>
      </section>

      {/* 3) Three loops. */}
      <section aria-label="Wachstums-Kreisläufe">
        <h3 className={H}>Drei Wachstums-Kreisläufe</h3>
        <ul className="grid gap-2 split:grid-cols-3">
          {ls.kreislaeufe.map((k) => (
            <li key={k.name} className={`${CARD} flex flex-col gap-1.5`}>
              <span className="flex items-center gap-1.5 text-body font-semibold text-ink">
                <Repeat aria-hidden className="size-4 text-(--adm-page-color)" />
                {k.name}
              </span>
              <span className="text-small text-muted">{k.beispiel}</span>
              <span className="flex flex-wrap items-center gap-1 text-small text-ink">
                {k.schritte.map((s, i) => (
                  <span key={s} className="flex items-center gap-1">
                    {s}
                    <ArrowRight aria-hidden className="size-3 text-muted" />
                  </span>
                ))}
                <span className="text-muted">↺</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <div className="grid gap-(--adm-section) split:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        {/* 4) The wall: five layers stacked, the strongest on top. */}
        <section aria-label="Schutzwall gegen Umgehung">
          <h3 className={H}>Schutzwall gegen Umgehung</h3>
          <ol className="flex flex-col-reverse gap-1">
            {ls.schutzwall.map((s, i) => (
              <li key={s} className={`${CARD} flex items-center gap-2`} style={{ marginInline: `${(ls.schutzwall.length - 1 - i) * 4}%` }}>
                <span className="text-small tabular-nums text-muted">{i + 1}</span>
                <span className="text-body text-ink">{s}</span>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-small text-muted">Signale: {ls.signale.join(" · ")}</p>
        </section>
        {/* 5) Founding Hosts – placeholder. */}
        <section aria-label={ls.founding.titel}>
          <h3 className={H}>{ls.founding.titel}</h3>
          <div className="flex flex-col gap-1 rounded-xl border border-dashed border-ink/20 px-3 py-2.5">
            <span className="text-body font-semibold text-ink">Platzhalter</span>
            <span className="text-small text-muted">{ls.founding.text}</span>
          </div>
        </section>
      </div>
    </div>
  );
}
