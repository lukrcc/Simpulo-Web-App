"use client";

// Admin › Marketing › Marketing-Fundament (CLAUDE.md "Marketing › Marketing-Fundament"): read only. On top the marketing as a house (inline
// HTML component: roof · four pillars · ground, the page colour only in the roof's and ground's tint), the loop sentence, the phases as a table
// (rows = phases, columns = pillars), "Bewusst nicht" and "Kennzahlen". Links to Strategie and Countdown – nothing repeated from them.
import Link from "next/link";
import { MARKETING_FOUNDATION as F } from "@/lib/data/marketingFoundation";

const CARD = "adm-tile flex min-w-0 flex-col gap-3 rounded-2xl p-5";

export function MarketingFoundation() {
  return (
    <div data-marketing-foundation className="flex flex-col gap-(--adm-section)">
      <p className="text-small text-muted">
        Woraus das Marketing besteht – das Wie und Wann der Motoren steht in{" "}
        <Link href="/admin/marketing?topic=strategy" className="text-ink underline-offset-4 hover:underline">
          Strategie →
        </Link>
        , der Plan mit Daten im{" "}
        <Link href="/admin/marketing?topic=countdown" className="text-ink underline-offset-4 hover:underline">
          Countdown →
        </Link>
      </p>

      {/* The house: a roof (triangle via clip-path), four pillars, the ground. */}
      <figure aria-label="Marketing-Fundament als Haus" className="mx-auto flex w-full max-w-[880px] flex-col">
        <div className="flex aspect-[880/150] w-full flex-col items-center justify-end pb-[3%] text-center [clip-path:polygon(50%_0,100%_100%,0_100%)] bg-[color-mix(in_srgb,var(--adm-page-color)_22%,transparent)]">
          <span className="adm-page-title text-h3 font-semibold">{F.roof.title}</span>
          <span className="text-small text-ink">{F.roof.text}</span>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-2 md:grid-cols-4">
          {F.pillars.map((p) => (
            <div key={p.id} data-pillar={p.id} className="adm-tile flex min-h-36 flex-col justify-between gap-2 rounded-xl p-4">
              <div>
                <p className="text-body font-semibold text-ink">{p.title}</p>
                <p className="mt-1 text-small text-ink">{p.text}</p>
              </div>
              <p className="text-small text-muted">{p.role}</p>
            </div>
          ))}
        </div>
        <div className="mt-2 rounded-xl bg-[color-mix(in_srgb,var(--adm-page-color)_22%,transparent)] px-4 py-3 text-center">
          <span className="adm-page-title text-body font-semibold">{F.ground.title}</span>
          <span className="text-body text-ink"> – {F.ground.text}</span>
        </div>
        <figcaption className="mt-3 text-center text-body text-muted">{F.loop}</figcaption>
      </figure>

      <section aria-labelledby="mf-phases" className="flex flex-col gap-(--adm-inner)">
        <h2 id="mf-phases" className="text-eyebrow uppercase text-(--adm-label)">
          Umsetzung nach Phasen
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-left text-small">
            <thead>
              <tr className="border-b border-ink/8 text-muted">
                <th className="py-2 pr-4 font-medium">Phase</th>
                {F.pillars.map((p) => (
                  <th key={p.id} className="py-2 pr-4 font-medium">
                    {p.title}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {F.phases.map((row) => (
                <tr key={row.id} className="border-b border-ink/8 align-top">
                  <th scope="row" className="py-2.5 pr-4 font-semibold text-ink">
                    {row.label}
                  </th>
                  {F.pillars.map((p) => (
                    <td key={p.id} className={row.cells[p.id] === "–" ? "py-2.5 pr-4 text-muted" : "py-2.5 pr-4 text-ink"}>
                      {row.cells[p.id]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid gap-(--adm-grid-gap) md:grid-cols-2">
        <section aria-labelledby="mf-not" className={CARD}>
          <h2 id="mf-not" className="adm-page-title text-body-lg font-semibold">
            Bewusst nicht
          </h2>
          <ul className="flex list-disc flex-col gap-1.5 pl-5 text-body text-ink">
            {F.notDoing.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="mf-numbers" className={CARD}>
          <h2 id="mf-numbers" className="adm-page-title text-body-lg font-semibold">
            Kennzahlen
          </h2>
          <ul className="flex list-disc flex-col gap-1.5 pl-5 text-body text-ink">
            {F.numbers.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
