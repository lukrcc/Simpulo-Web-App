// Admin › Vision › Intent-Engine (?topic=intent, CLAUDE.md "Vision › Intent-Engine"): display only. Two layers, three questions, what an
// intent is, what the engine suggests, the weighting, the way from intent to House, the rules and the concierge start – calm, cards and
// arrows, the page colour only on the network layer and the flow. Words from config/admin/intentEngine.ts.
import { ArrowDown, ArrowRight } from "lucide-react";
import { intentEngine as ie } from "@/config/admin/intentEngine";

const H = "mb-3 text-small font-semibold uppercase tracking-wide text-(--adm-label)";
const CARD = "rounded-xl border border-ink/10 px-3 py-2.5";
const ACCENT = "rounded-xl border border-(--adm-page-color)/40 bg-(--adm-page-color)/8 px-3 py-2.5";

export function IntentEngineView() {
  return (
    <div data-intent-engine className="flex max-w-[1100px] flex-col gap-(--adm-section)">
      <p className="text-adm-motto text-ink">{ie.leitfrage}</p>

      <div className="grid gap-(--adm-section) split:grid-cols-2">
        {/* 1) Two layers: the network over the marketplace. */}
        <section aria-label="Zwei Schichten">
          <h3 className={H}>Zwei Schichten</h3>
          <div className="flex flex-col items-stretch gap-1">
            {ie.schichten.map((s, i) => (
              <div key={s.name} className="flex flex-col items-center gap-1">
                <div className={`${i === 0 ? ACCENT : CARD} flex w-full flex-col gap-1.5`}>
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="text-body font-semibold text-ink">
                      {s.name} <span className="font-normal text-muted">· {s.verb}</span>
                    </span>
                    <span className="text-small font-semibold text-ink">{s.preis}</span>
                  </span>
                  <span className="flex flex-wrap gap-1.5">
                    {s.teile.map((t) => (
                      <span key={t} className="rounded-full bg-ink/6 px-2.5 py-0.5 text-small text-ink">
                        {t}
                      </span>
                    ))}
                  </span>
                </div>
                {i < ie.schichten.length - 1 && <ArrowDown aria-hidden className="size-4 text-muted" />}
              </div>
            ))}
          </div>
        </section>

        {/* 2) Three questions. */}
        <section aria-label="Drei Fragen">
          <h3 className={H}>Drei Fragen</h3>
          <ul className="flex flex-col border-t border-ink/8">
            {ie.fragen.map((f) => (
              <li key={f.frage} className="flex flex-wrap items-center justify-between gap-2 border-b border-ink/8 py-2.5">
                <span className="text-body text-ink">{f.frage}</span>
                <span className="flex flex-wrap gap-1.5">
                  {f.antworten.map((a, i) => (
                    <span key={a} className="flex items-center gap-1.5">
                      {i > 0 && <span className="text-small text-muted">/</span>}
                      <span className="rounded-full bg-ink/6 px-2.5 py-0.5 text-small font-semibold text-ink">{a}</span>
                    </span>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* 3) The intent – five fields; the search is the intent. */}
      <section aria-label="Intent">
        <h3 className={H}>Intent</h3>
        <ul className="grid grid-cols-2 gap-2 md:grid-cols-5">
          {ie.intent.map((f) => (
            <li key={f.feld} className={`${CARD} flex flex-col gap-0.5`}>
              <span className="text-body font-semibold text-ink">{f.feld}</span>
              <span className="text-small text-muted">{f.wert}</span>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-small text-muted">{ie.intentHinweis}</p>
      </section>

      <div className="grid gap-(--adm-section) split:grid-cols-2">
        {/* 4) Suggestions. */}
        <section aria-label="Vorschläge">
          <h3 className={H}>Engine schlägt vor</h3>
          <ul className="grid grid-cols-3 gap-2">
            {ie.vorschlaege.map((v) => (
              <li key={v.was} className={`${CARD} flex flex-col gap-1`}>
                <span className="text-body font-semibold text-ink">{v.was}</span>
                <span className="text-small text-muted">→ {v.aktion}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* 5) Weighting: strongest first, as shrinking bars. */}
        <section aria-label="Gewichtung">
          <h3 className={H}>Gewichtung</h3>
          <ol className="flex flex-col gap-1.5">
            {ie.gewichtung.map((g, i) => (
              <li key={g} className="grid grid-cols-[minmax(0,12rem)_minmax(0,1fr)] items-center gap-3">
                <span className="text-small text-ink">
                  <span className="mr-1.5 tabular-nums text-muted">{i + 1}</span>
                  {g}
                </span>
                <span className="h-2 rounded-full bg-(--adm-page-color)" style={{ width: `${100 - i * 18}%` }} />
              </li>
            ))}
          </ol>
        </section>
      </div>

      {/* 6) From intent to House. */}
      <section aria-label="Ablauf">
        <h3 className={H}>Ablauf</h3>
        <ol className="flex flex-wrap items-center gap-2">
          {ie.ablauf.map((s, i) => (
            <li key={s} className="flex items-center gap-2">
              <span className={`${ACCENT} text-body text-ink`}>{s}</span>
              {i < ie.ablauf.length - 1 && <ArrowRight aria-hidden className="size-4 text-muted" />}
            </li>
          ))}
        </ol>
      </section>

      <div className="grid gap-(--adm-section) split:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        {/* 7) Rules. */}
        <section aria-label="Regeln">
          <h3 className={H}>Regeln</h3>
          <dl className="grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)] gap-x-6 border-t border-ink/8">
            {ie.regeln.map((r) => (
              <div key={r.titel} className="col-span-2 grid grid-cols-subgrid border-b border-ink/8 py-2.5">
                <dt className="text-body text-muted">{r.titel}</dt>
                <dd className="text-body text-ink">{r.text}</dd>
              </div>
            ))}
          </dl>
        </section>
        {/* 8) The concierge start. */}
        <section aria-label={ie.start.titel}>
          <h3 className={H}>Start</h3>
          <div className={`${CARD} flex flex-col gap-1`}>
            <span className="text-body font-semibold text-ink">{ie.start.titel}</span>
            <span className="text-small text-muted">{ie.start.text}</span>
          </div>
        </section>
      </div>
    </div>
  );
}
