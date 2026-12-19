"use client";

// Admin › Marketing › Strategie (CLAUDE.md "Marketing › Strategie"): read only – the strategy from lib/data/marketingStrategy.ts. On top a
// plain overview built from cards (Fundament → three motors → "Manuell (Start)" as the base), then the eight cards. The admin's calm card style:
// neutral surfaces, no frames, no lines; colour only with meaning (the page's colour on the overview's motors).
import { ArrowDown } from "lucide-react";
import Link from "next/link";
import { CREATOR_TERMS, STRATEGY_CARDS, STRATEGY_FIGURES, STRATEGY_OVERVIEW, type StrategyCard } from "@/lib/data/marketingStrategy";

const CARD = "adm-tile flex min-w-0 flex-col gap-3 rounded-2xl p-5";

function Overview() {
  const o = STRATEGY_OVERVIEW;
  const box = (title: string, text: string, accent = false) => (
    <div className={`${CARD} items-center text-center`}>
      <span className={accent ? "adm-page-title text-body-lg font-semibold" : "text-body-lg font-semibold text-ink"}>{title}</span>
      <span className="text-small text-muted">{text}</span>
    </div>
  );
  const arrow = (
    <div aria-hidden className="flex justify-center text-muted">
      <ArrowDown className="size-4" />
    </div>
  );
  return (
    <section aria-label="Übersicht" className="mx-auto flex w-full max-w-[760px] flex-col gap-2">
      {box(o.foundation.title, o.foundation.text)}
      {arrow}
      <div className="grid gap-3 sm:grid-cols-3">{o.motors.map((m) => <div key={m.id}>{box(m.title, m.text, true)}</div>)}</div>
      {arrow}
      {box(o.base.title, o.base.text)}
    </section>
  );
}

function Card({ card, children }: { card: StrategyCard; children?: React.ReactNode }) {
  return (
    <section aria-labelledby={`strategy-${card.id}`} className={CARD}>
      <div>
        {card.kicker && <p className="text-small text-muted">{card.kicker}</p>}
        <h2 id={`strategy-${card.id}`} className="adm-page-title text-body-lg font-semibold">
          {card.title}
        </h2>
      </div>
      <dl className="flex flex-col gap-2">
        {card.rows.map((r) => (
          <div key={r.label} className="flex flex-col gap-0.5">
            <dt className="text-small text-muted">{r.label}</dt>
            <dd className="text-body text-ink">{r.text}</dd>
            {r.link && (
              <dd>
                <Link href={r.link.href} className="text-small text-ink underline-offset-4 hover:underline">
                  {r.link.label}
                </Link>
              </dd>
            )}
          </div>
        ))}
      </dl>
      {children}
      {card.note && <p className="text-small text-muted">{card.note}</p>}
    </section>
  );
}

export function MarketingStrategy() {
  return (
    <div className="flex flex-col gap-(--adm-section)">
      <Overview />
      <p className="-mt-4 text-small text-muted">
        Die Bausteine als Haus – House Stories, vier Säulen, Phasen:{" "}
        <Link href="/admin/marketing?topic=foundation" className="text-ink underline-offset-4 hover:underline">
          Marketing-Fundament →
        </Link>
      </p>
      <div className="grid gap-(--adm-grid-gap) md:grid-cols-2 split:grid-cols-3">
        {STRATEGY_CARDS.map((card) => (
          <Card key={card.id} card={card}>
            {card.id === "social" && (
              <table className="w-full text-left text-small">
                <thead>
                  <tr className="text-muted">
                    {CREATOR_TERMS.columns.map((c) => (
                      <th key={c} className="pb-1 pr-3 font-normal">
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {CREATOR_TERMS.rows.map((row, i) => (
                    <tr key={i} className="align-top text-ink">
                      {row.map((cell, j) => (
                        <td key={j} className="py-1 pr-3">
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        ))}
        <section aria-labelledby="strategy-figures" className={CARD}>
          <h2 id="strategy-figures" className="adm-page-title text-body-lg font-semibold">
            Kennzahlen
          </h2>
          <dl className="grid grid-cols-2 gap-3">
            {STRATEGY_FIGURES.map((f) => (
              <div key={f.label} className="flex flex-col gap-0.5">
                <dt className="text-small text-muted">{f.label}</dt>
                <dd className="text-h3 tabular-nums text-ink">{f.value}</dd>
              </div>
            ))}
          </dl>
          <p className="text-small text-muted">Platzhalter, bis echte Daten angebunden sind.</p>
        </section>
      </div>
    </div>
  );
}
