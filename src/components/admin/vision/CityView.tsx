// Admin › Vision › Simpulo City (?topic=city, CLAUDE.md "Vision › Simpulo City"): display only – the principle, ONE engine with three
// examples, travel vs. City, the money flow (variant B marked as a stopgap), landlords, members, open questions, phases. Calm cards and
// arrows, the page colour only on the engine and the flow. Words from lib/admin/city.ts.
import { ArrowRight } from "lucide-react";
import { city } from "@/lib/admin/city";

const H = "mb-3 text-small font-semibold uppercase tracking-wide text-(--adm-label)";
const CARD = "rounded-xl border border-ink/10 px-3 py-2.5";
const ACCENT = "rounded-xl border border-(--adm-page-color)/40 bg-(--adm-page-color)/8 px-3 py-2.5";

function Flow({ steps, accent = true }: { steps: readonly string[]; accent?: boolean }) {
  return (
    <ol className="flex flex-col gap-2 split:flex-row split:items-stretch">
      {steps.map((s, i) => (
        <li key={s} className="flex items-center gap-2 split:flex-1">
          <span className={`${accent ? ACCENT : CARD} flex min-w-0 flex-1 items-center text-body text-ink split:h-full`}>{s}</span>
          {i < steps.length - 1 && <ArrowRight aria-hidden className="hidden size-4 shrink-0 text-muted split:block" />}
        </li>
      ))}
    </ol>
  );
}

export function CityView() {
  const L = city.labels;
  return (
    <div data-city className="flex max-w-[1100px] flex-col gap-(--adm-section)">
      <p className="text-adm-motto text-ink">{city.leitsatz}</p>

      {/* 1) ONE engine, three examples */}
      <section aria-label={L.engine}>
        <h3 className={H}>{L.engine}</h3>
        <Flow steps={city.engine} />
        <ul className="mt-3 grid gap-2 split:grid-cols-3">
          {city.beispiele.map((b) => (
            <li key={b.ort} className={`${CARD} flex items-baseline justify-between gap-3`}>
              <span className="text-body font-semibold text-ink">{b.ort}</span>
              <span className="text-small text-muted">
                {b.dauer} · {b.art}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* 2) Travel vs. City */}
      <section aria-label={L.vergleich}>
        <h3 className={H}>{L.vergleich}</h3>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-left">
            <thead>
              <tr className="border-b border-ink/8 text-small text-(--adm-label)">
                {city.vergleich.spalten.map((c, i) => (
                  <th key={i} className="py-2 pr-4 font-semibold">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {city.vergleich.zeilen.map(([k, reise, stadt]) => (
                <tr key={k} className="border-b border-ink/8">
                  <td className="py-2.5 pr-4 text-body text-muted">{k}</td>
                  <td className="py-2.5 pr-4 text-body text-ink">{reise}</td>
                  <td className="py-2.5 text-body font-semibold text-ink">{stadt}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 3) Money flow City, variant B as a stopgap */}
      <section aria-label={L.geldfluss}>
        <h3 className={H}>{L.geldfluss}</h3>
        <Flow steps={city.geldfluss} />
        <div className={`${CARD} mt-3 flex flex-wrap items-center gap-3 border-dashed`}>
          <span className="text-body font-semibold text-ink">{city.notloesung.titel}</span>
          <span className="text-body text-muted">{city.notloesung.text}</span>
          <span className="rounded-full bg-ink/8 px-2.5 py-0.5 text-small font-semibold text-muted">{city.notloesung.status}</span>
        </div>
      </section>

      <div className="grid gap-(--adm-section) split:grid-cols-2">
        {/* 4) Landlords */}
        <section aria-label={L.vermieter}>
          <h3 className={H}>{L.vermieter}</h3>
          <ul className="flex flex-col border-t border-ink/8">
            {city.vermieter.vorteile.map((v) => (
              <li key={v} className="border-b border-ink/8 py-2.5 text-body text-ink">
                {v}
              </li>
            ))}
          </ul>
          <p className="mb-2 mt-4 text-small font-semibold text-ink">{L.zielgruppe}</p>
          <div className="flex flex-wrap gap-1.5">
            {city.vermieter.zielgruppe.map((z) => (
              <span key={z} className="rounded-full bg-ink/6 px-2.5 py-0.5 text-small text-ink">
                {z}
              </span>
            ))}
          </div>
        </section>
        {/* 5) Members */}
        <section aria-label={L.mitglieder}>
          <h3 className={H}>{L.mitglieder}</h3>
          <ul className="flex flex-col gap-2">
            {city.mitglieder.map((m) => (
              <li key={m.titel} className={`${CARD} flex flex-col gap-0.5`}>
                <span className="text-body font-semibold text-ink">{m.titel}</span>
                <span className="text-small text-muted">{m.text}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="grid gap-(--adm-section) split:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        {/* 6) Open questions */}
        <section aria-label={L.offen}>
          <h3 className={H}>{L.offen}</h3>
          <ul className="flex flex-col border-t border-ink/8">
            {city.offen.map((q) => (
              <li key={q} className="flex items-baseline justify-between gap-4 border-b border-ink/8 py-2.5">
                <span className="text-body text-ink">{q}</span>
                <span className="shrink-0 rounded-full bg-ink/8 px-2.5 py-0.5 text-small font-semibold text-muted">{city.offenStatus}</span>
              </li>
            ))}
          </ul>
        </section>
        {/* 7) Phases */}
        <section aria-label={L.phasen}>
          <h3 className={H}>{L.phasen}</h3>
          <ol className="flex flex-col gap-2">
            {city.phasen.map((p) => (
              <li key={p.wann} className={`${CARD} flex flex-col gap-0.5`}>
                <span className="text-body font-semibold text-ink">{p.wann}</span>
                <span className="text-small text-muted">{p.text}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}
