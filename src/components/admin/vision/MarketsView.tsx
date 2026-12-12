// Admin › Vision › Märkte & Gewinnbeitrag (?topic=markets, CLAUDE.md "Vision › Märkte & Gewinnbeitrag"): display only. The segments as a
// table with dot scales and the bypass risk as word + colour, the market view as a matrix who × how long (a strangers | friends band on top, START and "?" marked), the key figures
// from the launch on (mock values). Only bars and tables, the page colour on the bars. Words and numbers from lib/admin/markets.ts.
"use client";

import Link from "next/link";
import { useState } from "react";
import { markets, type MarketRisk } from "@/lib/admin/markets";
import { cn } from "@/lib/utils";

const H = "mb-3 text-small font-semibold uppercase tracking-wide text-(--adm-label)";
const TH = "pb-2 pr-4 text-left text-small font-semibold text-muted";
const TD = "border-t border-ink/8 py-2.5 pr-4 text-body text-ink";
const RISK: Record<MarketRisk, string> = { niedrig: "text-adm-good", mittel: "text-adm-warning", hoch: "text-adm-critical" };
const eur = (n: number) => `${n.toLocaleString("de-DE")} €`;

function Dots({ value, max }: { value: number; max: number }) {
  return (
    <span aria-label={`${value} von ${max}`} className="tracking-[0.15em] text-ink">
      {"●".repeat(value)}
      <span className="text-ink/25">{"○".repeat(max - value)}</span>
    </span>
  );
}

/** Horizontal bars: label · bar · value. */
function Bars({ labels, values, unit = "", marks }: { labels: readonly string[]; values: readonly number[]; unit?: string; marks?: readonly boolean[] }) {
  const top = Math.max(...values, 1);
  return (
    <ul className="flex flex-col gap-2">
      {labels.map((l, i) => (
        <li key={l} className="grid grid-cols-[8rem_minmax(0,1fr)_3.5rem] items-center gap-3">
          <span className="text-body text-ink">{l}</span>
          <span className="h-3 rounded-full bg-adm-chart-track">
            <span className={cn("block h-full rounded-full bg-(--adm-page-color)", marks?.[i] && "opacity-45")} style={{ width: `${(values[i] / top) * 100}%` }} />
          </span>
          <span className="text-right text-small tabular-nums text-muted">
            {values[i]}
            {unit}
            {marks?.[i] && " ?"}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function MarketsView() {
  const K = markets.kennzahlen;
  const top = Math.max(...K.umsatz.werte.flat(), 1);
  return (
    <div data-markets className="flex max-w-[1100px] flex-col gap-(--adm-section)">
      <div className="flex flex-col gap-2">
        <p className="text-adm-motto text-ink">{markets.untertitel}</p>
        <p className="w-fit rounded-full bg-adm-warning/12 px-3 py-1 text-small font-semibold text-adm-warning">{markets.hinweis}</p>
      </div>

      {/* 1) The four segments */}
      <section aria-label={markets.title} className="overflow-x-auto">
        <table className="w-full min-w-[760px]">
          <thead>
            <tr>{markets.spalten.map((c) => <th key={c} className={TH}>{c}</th>)}</tr>
          </thead>
          <tbody>
            {markets.segmente.map((s) => (
              <tr key={s.name} className={cn(s.kern && "bg-(--adm-page-color)/8")}>
                <td className={cn(TD, "pl-2 font-semibold")}>
                  {s.name}
                  {s.kern && <span className="ml-2 rounded-full bg-(--adm-page-color)/16 px-2 py-0.5 text-small font-semibold text-(--adm-page-color)">{markets.kernLabel}</span>}
                </td>
                <td className={TD}><Dots value={s.oft} max={markets.skala} /></td>
                <td className={TD}><Dots value={s.fee} max={markets.skala} /></td>
                <td className={cn(TD, "font-semibold", RISK[s.risiko])}>{s.risiko}</td>
                <td className={TD}><Dots value={s.beitrag} max={markets.skala} /></td>
                <td className={cn(TD, "text-muted")}>{s.ring}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* 2) The market view: who × how long, with the strangers | friends band on top */}
      <Matrix />

      {/* 3) Key figures from the launch on (mock) */}
      <section aria-label={K.titel} className="flex flex-col gap-4 border-t border-ink/8 pt-(--adm-section)">
        <div className="flex flex-wrap items-center gap-3">
          <h3 className="text-h3 text-ink">{K.titel}</h3>
          <span className="rounded-full bg-ink/8 px-2.5 py-0.5 text-small font-semibold text-muted">{K.hinweis}</span>
        </div>
        <div className="grid gap-(--adm-section) split:grid-cols-2">
          <div>
            <h4 className={H}>{K.buchungenPreis.titel}</h4>
            <Bars labels={K.preisklassen} values={K.buchungenPreis.werte} />
          </div>
          <div>
            <h4 className={H}>{K.buchungenDauer.titel}</h4>
            <Bars labels={K.dauern} values={K.buchungenDauer.werte} />
          </div>
          <div className="overflow-x-auto">
            <h4 className={H}>{K.umsatz.titel}</h4>
            <table className="w-full min-w-[420px]">
              <thead>
                <tr>
                  <th className={TH} />
                  {K.dauern.map((d) => <th key={d} className={cn(TH, "text-right")}>{d}</th>)}
                </tr>
              </thead>
              <tbody>
                {K.preisklassen.map((p, r) => (
                  <tr key={p}>
                    <td className={TD}>{p}</td>
                    {K.umsatz.werte[r].map((v, c) => (
                      <td key={c} className={cn(TD, "relative text-right tabular-nums")}>
                        <span aria-hidden className="absolute inset-y-1 right-2 left-0 rounded-md bg-(--adm-page-color)" style={{ opacity: (v / top) * 0.35 }} />
                        <span className="relative">{eur(v)}</span>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div>
            <h4 className={H}>
              {K.notConfirmed.titel} <span className="font-normal normal-case text-muted">· {K.notConfirmed.hinweis}</span>
            </h4>
            <Bars labels={K.dauern} values={K.notConfirmed.werte} unit=" %" />
          </div>
          <div>
            <h4 className={H}>{K.verlaengerungen.titel}</h4>
            <Bars labels={K.verlaengerungen.spalten} values={K.verlaengerungen.werte} unit=" %" />
          </div>
        </div>
      </section>
    </div>
  );
}

type Mode = "fremde" | "freunde";

/** The market view (CLAUDE.md "Vision › Märkte & Gewinnbeitrag"): rows who, columns how long; per cell examples and the estimated size as
 *  squares (■, from the band: with strangers or with friends), START on the core cell, "?" on City. The person view is Vision › Zielgruppen
 *  (linked both ways). */
function Matrix() {
  const M = markets.matrix;
  const [mode, setMode] = useState<Mode>("fremde");
  return (
    <section aria-label={M.titel} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <h3 className={H.replace("mb-3 ", "")}>
          {M.titel} <span className="font-normal normal-case text-muted">· {markets.marktSicht}</span>
        </h3>
        <Link href="/admin/vision?tab=segments" className="text-small font-semibold text-ink underline-offset-4 hover:underline">
          {markets.zielgruppenLink}
        </Link>
      </div>

      {/* The band: with strangers | with friends */}
      <div role="radiogroup" aria-label={M.titel} className="flex w-fit rounded-full bg-ink/6 p-1">
        {(Object.keys(M.modi) as Mode[]).map((m) => (
          <button
            key={m}
            type="button"
            role="radio"
            aria-checked={mode === m}
            onClick={() => setMode(m)}
            className={cn("h-8 rounded-full px-4 text-small font-semibold transition-colors duration-150", mode === m ? "bg-ink text-inverse" : "text-muted hover:text-ink")}
          >
            {M.modi[m]}
          </button>
        ))}
      </div>
      {mode === "freunde" && <p className="text-small text-muted">{M.freundeHinweis}</p>}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] table-fixed border-separate border-spacing-2">
          <thead>
            <tr>
              <th className="w-44" />
              {M.spalten.map((c) => (
                <th key={c.key} className="text-left align-bottom">
                  <span className="block text-body font-semibold text-ink">{c.name}</span>
                  <span className="block text-small font-normal text-muted">{c.detail}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {M.zeilen.map((r) => (
              <tr key={r.key}>
                <th scope="row" className="text-left align-top">
                  <span className="block text-body font-semibold text-ink">{r.name}</span>
                  <span className="block text-small font-normal text-muted">{r.detail}</span>
                </th>
                {M.spalten.map((c) => {
                  const z = M.zellen[r.key as keyof typeof M.zellen][c.key as "trip" | "stay" | "live"];
                  const size = z[mode];
                  const start = z.marke === "START";
                  return (
                    <td key={c.key} className={cn("rounded-xl px-3 py-2.5 align-top", start ? "border-2 border-(--adm-page-color) bg-(--adm-page-color)/10" : "border border-ink/10")}>
                      <div className="flex items-start justify-between gap-2">
                        <span aria-label={`${size} von ${M.skala}`} className="tracking-[0.1em] text-(--adm-page-color)">
                          {"■".repeat(size)}
                          <span className="text-ink/15">{"■".repeat(M.skala - size)}</span>
                        </span>
                        {z.marke && (
                          <span className={cn("rounded-full px-2 py-0.5 text-small font-semibold", start ? "bg-(--adm-page-color)/20 text-(--adm-page-color)" : "bg-adm-warning/16 text-adm-warning")}>{z.marke}</span>
                        )}
                      </div>
                      <p className="mt-1.5 text-small text-ink">{z.beispiele}</p>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="text-body font-semibold text-ink">{M.merksatz}</p>
      <p className="flex flex-wrap items-center gap-2 text-body text-ink">
        <span className="rounded-full bg-adm-warning/16 px-2 py-0.5 text-small font-semibold text-adm-warning">{markets.offeneFrage.status}</span>
        <span className="text-muted">{markets.offeneFrage.ring}:</span> {markets.offeneFrage.frage}
      </p>
    </section>
  );
}
